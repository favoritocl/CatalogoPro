import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import * as XLSX from "xlsx";
import { GoogleGenAI } from "@google/genai";
import nodemailer from "nodemailer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("database.sqlite");
console.log("Database connected successfully");
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key";

// Multer Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  }
});
const upload = multer({ storage });

// Email Transporter
const getTransporter = () => {
  if (!process.env.SMTP_HOST) return null;
  
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false // Often needed for private mail servers
    }
  });
};

const translations: any = {
  es: {
    new_order: "Nuevo Pedido",
    order_modified: "Pedido Modificado",
    order_deleted: "Pedido Eliminado",
    client: "Cliente",
    user: "Usuario",
    date: "Fecha",
    order_detail: "Detalle del Pedido",
    product: "Producto",
    quantity: "Cant.",
    price: "Precio",
    total: "Total",
    total_net: "Total Neto",
    order_notes: "Notas del Pedido",
    powered_by: "Powered by",
    status_change: "Cambio de estado de: {old} a: {new}",
    guide_updated: "Número de guía actualizado: {guide}",
    notes_updated: "Notas actualizadas.",
    qty_change: "Cambio de cantidad en item {product}: de: {old} a: {new}",
    item_added: "Item agregado: {product} a la solicitud #{id}",
    item_deleted: "Item eliminado de la solicitud #{id}",
    updated_detail: "Detalle actualizado del pedido:"
  },
  en: {
    new_order: "New Order",
    order_modified: "Order Modified",
    order_deleted: "Order Deleted",
    client: "Client",
    user: "User",
    date: "Date",
    order_detail: "Order Detail",
    product: "Product",
    quantity: "Qty.",
    price: "Price",
    total: "Total",
    total_net: "Total Net",
    order_notes: "Order Notes",
    powered_by: "Powered by",
    status_change: "Status changed from: {old} to: {new}",
    guide_updated: "Guide number updated: {guide}",
    notes_updated: "Notes updated.",
    qty_change: "Quantity change in item {product}: from: {old} to: {new}",
    item_added: "Item added: {product} to order #{id}",
    item_deleted: "Item deleted from order #{id}",
    updated_detail: "Updated order detail:"
  }
};

const statusLabels: any = {
  es: {
    pending: 'Pendiente',
    in_preparation: 'En Preparación',
    shipped: 'Enviado',
    delivered: 'Entregado',
    cancelled: 'Cancelado'
  },
  en: {
    pending: 'Pending',
    in_preparation: 'In Preparation',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled'
  }
};

async function sendOrderEmail(orderId: number) {
  const transporter = getTransporter();
  if (!transporter) return;

  try {
    const order: any = db.prepare(`
      SELECT o.*, c.name as client_name, c.email as client_email, u.name as user_name, u.email as user_email, o.company_id
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      WHERE o.id = ?
    `).get(orderId);

    const settings: any = db.prepare("SELECT * FROM settings WHERE company_id = ? OR id = 1 ORDER BY company_id DESC LIMIT 1").get(order.company_id);
    const platformSettings: any = db.prepare("SELECT * FROM settings WHERE id = 1").get();
    
    const lang = settings?.site_language || 'es';
    const t = translations[lang] || translations.es;

    const siteName = settings?.site_name || 'B2B Portal';
    const siteLogo = settings?.site_logo;
    const platformName = platformSettings?.site_name || 'Catálogo & Pedidos Pro';
    const platformLogo = platformSettings?.site_logo;
    const appUrl = process.env.APP_URL || '';

    // Fix logo URL for email - ensure it's absolute and not a data URL if possible
    const getAbsoluteUrl = (url: string | null) => {
      if (!url) return null;
      if (url.startsWith('http')) return url;
      if (url.startsWith('data:')) return url; // Data URLs might be blocked but we don't have much choice if it's uploaded as such
      return `${appUrl.replace(/\/$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    const absoluteLogo = getAbsoluteUrl(siteLogo);
    const absolutePlatformLogo = getAbsoluteUrl(platformLogo);

    const attachments: any[] = [];
    let logoCid = null;
    let platformLogoCid = null;

    if (siteLogo && siteLogo.startsWith('data:')) {
      logoCid = `logo-${Date.now()}`;
      attachments.push({
        filename: 'logo.png',
        content: siteLogo.split('base64,')[1],
        encoding: 'base64',
        cid: logoCid
      });
    }

    if (platformLogo && platformLogo.startsWith('data:')) {
      platformLogoCid = `platform-logo-${Date.now()}`;
      attachments.push({
        filename: 'platform-logo.png',
        content: platformLogo.split('base64,')[1],
        encoding: 'base64',
        cid: platformLogoCid
      });
    }

    const items: any[] = db.prepare(`
      SELECT oi.*, p.name as product_name, p.image_url
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `).all(orderId);

    const admins: any[] = db.prepare("SELECT email FROM users WHERE (role = 'super_admin' OR (role = 'company_admin' AND company_id = ?))").all(order.company_id);
    const adminEmails = admins.map(a => a.email).filter(Boolean);

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1f2937;">
        ${logoCid ? `<div style="text-align: center; margin-bottom: 20px;"><img src="cid:${logoCid}" alt="${siteName}" style="max-height: 80px; width: auto; border-radius: 8px;"></div>` : (absoluteLogo ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${absoluteLogo}" alt="${siteName}" style="max-height: 80px; width: auto; border-radius: 8px;"></div>` : '')}
        <h2 style="color: #10b981; text-align: center; margin-bottom: 30px; font-weight: 800; font-size: 24px;">${siteName} - ${t.new_order} #${orderId}</h2>
        
        <div style="background: #f3f4f6; padding: 24px; border-radius: 16px; margin-bottom: 24px;">
          <p style="margin: 0; font-size: 14px;"><strong>${t.client}:</strong> ${order.client_name}</p>
          <p style="margin: 8px 0 0 0; font-size: 14px;"><strong>${t.user}:</strong> ${order.user_name}</p>
          <p style="margin: 8px 0 0 0; font-size: 14px;"><strong>${t.date}:</strong> ${new Date(order.created_at).toLocaleString(lang === 'es' ? 'es-CL' : 'en-US')}</p>
        </div>
        
        <div style="margin: 24px 0;">
          <h3 style="font-size: 16px; font-weight: 700; margin-bottom: 16px; color: #374151; text-transform: uppercase; tracking: 0.05em;">${t.order_detail}</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f9fafb; font-size: 11px; border-bottom: 2px solid #e5e7eb; color: #6b7280; text-transform: uppercase;">
                <th style="padding: 12px 8px; text-align: left;">${t.product}</th>
                <th style="padding: 12px 8px; text-align: center;">${t.quantity}</th>
                <th style="padding: 12px 8px; text-align: right;">${t.price}</th>
                <th style="padding: 12px 8px; text-align: right;">${t.total}</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr style="font-size: 14px; border-bottom: 1px solid #f3f4f6;">
                  <td style="padding: 16px 8px;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                      ${item.image_url ? `<img src="${getAbsoluteUrl(item.image_url)}" alt="${item.product_name}" style="width: 48px; height: 48px; object-fit: cover; border-radius: 8px; background: #f9fafb;">` : '<div style="width: 48px; height: 48px; background: #f3f4f6; border-radius: 8px;"></div>'}
                      <span style="font-weight: 600;">${item.product_name}</span>
                    </div>
                  </td>
                  <td style="padding: 16px 8px; text-align: center;">${item.quantity}</td>
                  <td style="padding: 16px 8px; text-align: right;">$${item.price.toLocaleString(lang === 'es' ? 'es-CL' : 'en-US')}</td>
                  <td style="padding: 16px 8px; text-align: right; font-weight: 700;">$${(item.price * item.quantity).toLocaleString(lang === 'es' ? 'es-CL' : 'en-US')}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="padding: 24px 8px; text-align: right; font-weight: 700; font-size: 16px; color: #374151;">${t.total_net}:</td>
                <td style="padding: 24px 8px; text-align: right; font-weight: 800; font-size: 20px; color: #10b981;">$${order.total_net.toLocaleString(lang === 'es' ? 'es-CL' : 'en-US')}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        ${order.notes ? `
          <div style="margin: 24px 0; padding: 20px; border-radius: 16px; background: #ecfdf5; border: 1px solid #d1fae5;">
            <p style="margin: 0; font-size: 14px; color: #065f46;"><strong>${t.order_notes}:</strong></p>
            <p style="margin: 8px 0 0 0; font-size: 14px; color: #065f46; line-height: 1.5;">${order.notes}</p>
          </div>
        ` : ''}
        
        <div style="margin-top: 48px; padding-top: 32px; border-top: 1px solid #e5e7eb; text-align: center;">
          <p style="font-size: 12px; color: #9ca3af; margin-bottom: 16px;">Este es un correo automático enviado por el portal de pedidos de <strong>${siteName}</strong>.</p>
          <div style="display: inline-flex; align-items: center; gap: 12px; padding: 12px 24px; background: #f9fafb; border-radius: 99px;">
            ${platformLogoCid ? `<img src="cid:${platformLogoCid}" alt="${platformName}" style="height: 20px; width: auto; vertical-align: middle;">` : (absolutePlatformLogo ? `<img src="${absolutePlatformLogo}" alt="${platformName}" style="height: 20px; width: auto; vertical-align: middle;">` : '')}
            <span style="font-size: 11px; color: #6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">${t.powered_by} ${platformName}</span>
          </div>
        </div>
      </div>
    `;

    const recipients = [order.client_email, ...adminEmails].filter(Boolean);
    
    if (recipients.length > 0) {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Catalogo Pro" <noreply@noreply.com>',
        to: recipients.join(', '),
        subject: `${t.new_order} #${orderId} - ${order.client_name}`,
        html: emailHtml,
        attachments: attachments
      });
      console.log(`Order Email sent for #${orderId} to ${recipients.join(', ')}`);
    }
  } catch (error) {
    console.error('Error sending order email:', error);
  }
}

async function sendOrderUpdateEmail(orderId: number, type: 'modified' | 'deleted', details?: string) {
  const transporter = getTransporter();
  if (!transporter) return;

  try {
    const order: any = db.prepare(`
      SELECT o.*, c.name as client_name, c.email as client_email, u.name as user_name, u.email as user_email, o.company_id
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      WHERE o.id = ?
    `).get(orderId);

    const settings: any = db.prepare("SELECT * FROM settings WHERE company_id = ? OR id = 1 ORDER BY company_id DESC LIMIT 1").get(order.company_id);
    const platformSettings: any = db.prepare("SELECT * FROM settings WHERE id = 1").get();
    
    const lang = settings?.site_language || 'es';
    const t = translations[lang] || translations.es;

    const siteName = settings?.site_name || 'B2B Portal';
    const siteLogo = settings?.site_logo;
    const platformName = platformSettings?.site_name || 'Catálogo & Pedidos Pro';
    const platformLogo = platformSettings?.site_logo;
    const appUrl = process.env.APP_URL || '';

    const getAbsoluteUrl = (url: string | null) => {
      if (!url) return null;
      if (url.startsWith('http')) return url;
      if (url.startsWith('data:')) return url;
      return `${appUrl.replace(/\/$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
    };

    const absoluteLogo = getAbsoluteUrl(siteLogo);
    const absolutePlatformLogo = getAbsoluteUrl(platformLogo);

    const attachments: any[] = [];
    let logoCid = null;
    let platformLogoCid = null;

    if (siteLogo && siteLogo.startsWith('data:')) {
      logoCid = `logo-${Date.now()}`;
      attachments.push({
        filename: 'logo.png',
        content: siteLogo.split('base64,')[1],
        encoding: 'base64',
        cid: logoCid
      });
    }

    if (platformLogo && platformLogo.startsWith('data:')) {
      platformLogoCid = `platform-logo-${Date.now()}`;
      attachments.push({
        filename: 'platform-logo.png',
        content: platformLogo.split('base64,')[1],
        encoding: 'base64',
        cid: platformLogoCid
      });
    }

    const admins: any[] = db.prepare("SELECT email FROM users WHERE (role = 'super_admin' OR (role = 'company_admin' AND company_id = ?))").all(order.company_id);
    const adminEmails = admins.map(a => a.email).filter(Boolean);

    const actionText = type === 'modified' ? t.order_modified : t.order_deleted;
    const actionColor = type === 'modified' ? '#059669' : '#dc2626';

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        ${logoCid ? `<div style="text-align: center; margin-bottom: 20px;"><img src="cid:${logoCid}" alt="${siteName}" style="max-height: 80px; width: auto; border-radius: 8px;"></div>` : (absoluteLogo ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${absoluteLogo}" alt="${siteName}" style="max-height: 80px; width: auto; border-radius: 8px;"></div>` : '')}
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="color: ${actionColor}; margin: 0; font-size: 24px; font-weight: 800;">${actionText}</h2>
          <p style="color: #6b7280; margin: 8px 0 0 0;">Pedido #${orderId} - ${order.client_name}</p>
        </div>
        
        <div style="background: #f3f4f6; padding: 24px; border-radius: 16px; margin-bottom: 24px;">
          <p style="margin: 0; font-size: 14px; color: #4b5563; line-height: 1.6;">${details}</p>
        </div>

        <div style="text-align: center; margin-top: 40px; border-top: 1px solid #e5e7eb; padding-top: 30px;">
          <div style="display: inline-flex; align-items: center; gap: 12px; padding: 12px 24px; background: #f9fafb; border-radius: 99px;">
            ${platformLogoCid ? `<img src="cid:${platformLogoCid}" alt="${platformName}" style="height: 20px; width: auto; vertical-align: middle;">` : (absolutePlatformLogo ? `<img src="${absolutePlatformLogo}" alt="${platformName}" style="height: 20px; width: auto; vertical-align: middle;">` : '')}
            <span style="font-size: 11px; color: #6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">Powered by ${platformName}</span>
          </div>
        </div>
      </div>
    `;

    const recipients = [order.client_email, ...adminEmails].filter(Boolean);
    
    if (recipients.length > 0) {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Catalogo Pro" <noreply@noreply.com>',
        to: recipients.join(', '),
        subject: `${actionText} #${orderId} - ${siteName}`,
        html: emailHtml,
        attachments: attachments
      });
    }
  } catch (error) {
    console.error('Error sending order update email:', error);
  }
}

function initDB() {
  console.log("Initializing database...");
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      logo TEXT,
      is_deleted INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password TEXT,
      name TEXT,
      role TEXT DEFAULT 'client', -- 'super_admin', 'company_admin', 'client'
      company_id INTEGER,
      client_id INTEGER,
      FOREIGN KEY(company_id) REFERENCES companies(id),
      FOREIGN KEY(client_id) REFERENCES clients(id)
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      name TEXT,
      email TEXT,
      address TEXT,
      phone TEXT,
      logo TEXT,
      is_deleted INTEGER DEFAULT 0,
      FOREIGN KEY(company_id) REFERENCES companies(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      site_name TEXT DEFAULT 'B2B Portal',
      site_logo TEXT,
      site_theme TEXT DEFAULT 'emerald',
      pdf_design TEXT DEFAULT 'modern',
      site_language TEXT DEFAULT 'es',
      FOREIGN KEY(company_id) REFERENCES companies(id)
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      name TEXT,
      description TEXT,
      price REAL,
      image_url TEXT,
      category TEXT,
      is_deleted INTEGER DEFAULT 0,
      FOREIGN KEY(company_id) REFERENCES companies(id)
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      image_url TEXT,
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS client_products (
      client_id INTEGER,
      product_id INTEGER,
      custom_price REAL,
      PRIMARY KEY(client_id, product_id),
      FOREIGN KEY(client_id) REFERENCES clients(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      user_id INTEGER,
      status TEXT DEFAULT 'pending', -- 'pending', 'in_preparation', 'shipped', 'delivered', 'cancelled'
      total_net REAL,
      notes TEXT,
      guide_number TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      approved_at DATETIME,
      FOREIGN KEY(client_id) REFERENCES clients(id),
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      product_id INTEGER,
      quantity INTEGER,
      price REAL,
      delivery_date DATE,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      sender_id INTEGER,
      receiver_id INTEGER,
      content TEXT,
      type TEXT DEFAULT 'text', -- text, image, audio, document, call_request
      file_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_read INTEGER DEFAULT 0,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(sender_id) REFERENCES users(id),
      FOREIGN KEY(receiver_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT,
      content TEXT,
      type TEXT, -- order_update, message, etc.
      related_id INTEGER,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      file_name TEXT,
      file_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    );
  `);

  // Ensure columns exist for existing databases
  try { db.prepare("ALTER TABLE users ADD COLUMN company_id INTEGER").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE clients ADD COLUMN company_id INTEGER").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE products ADD COLUMN company_id INTEGER").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE orders ADD COLUMN company_id INTEGER").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE settings ADD COLUMN company_id INTEGER").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE settings ADD COLUMN site_language TEXT DEFAULT 'es'").run(); } catch (e) {}
  
  // Ensure is_deleted column exists
  try { db.prepare("ALTER TABLE users ADD COLUMN is_deleted INTEGER DEFAULT 0").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE clients ADD COLUMN is_deleted INTEGER DEFAULT 0").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE products ADD COLUMN is_deleted INTEGER DEFAULT 0").run(); } catch (e) {}
  try { db.prepare("ALTER TABLE companies ADD COLUMN is_deleted INTEGER DEFAULT 0").run(); } catch (e) {}

  // Ensure at least one company exists
  const companyExists: any = db.prepare("SELECT * FROM companies LIMIT 1").get();
  let defaultCompanyId;
  if (!companyExists) {
    const result = db.prepare("INSERT INTO companies (name) VALUES (?)").run("Empresa Principal");
    defaultCompanyId = result.lastInsertRowid;
    db.prepare("INSERT INTO settings (company_id, site_name) VALUES (?, ?)").run(defaultCompanyId, "Empresa Principal");
  } else {
    defaultCompanyId = companyExists.id;
  }

  // Update users/clients/products/orders/settings that have NULL company_id
  db.prepare("UPDATE users SET company_id = ? WHERE company_id IS NULL").run(defaultCompanyId);
  db.prepare("UPDATE clients SET company_id = ? WHERE company_id IS NULL").run(defaultCompanyId);
  db.prepare("UPDATE products SET company_id = ? WHERE company_id IS NULL").run(defaultCompanyId);
  db.prepare("UPDATE orders SET company_id = ? WHERE company_id IS NULL").run(defaultCompanyId);
  db.prepare("UPDATE settings SET company_id = ? WHERE company_id IS NULL").run(defaultCompanyId);

  // Initialize is_deleted to 0 if it's NULL
  db.prepare("UPDATE users SET is_deleted = 0 WHERE is_deleted IS NULL").run();
  db.prepare("UPDATE clients SET is_deleted = 0 WHERE is_deleted IS NULL").run();
  db.prepare("UPDATE products SET is_deleted = 0 WHERE is_deleted IS NULL").run();
  db.prepare("UPDATE companies SET is_deleted = 0 WHERE is_deleted IS NULL").run();

  // Seed Super Admin if not exists
  const superAdminExists = db.prepare("SELECT * FROM users WHERE role = 'super_admin'").get();
  if (!superAdminExists) {
    console.log("Seeding super admin...");
    const hashedPassword = bcrypt.hashSync("admin123", 10);
    db.prepare("INSERT INTO users (email, password, name, role, company_id) VALUES (?, ?, ?, ?, ?)").run(
      "admin@example.com",
      hashedPassword,
      "Super Administrador",
      "super_admin",
      defaultCompanyId
    );
  }

  // Seed Data if empty
  const companyCount: any = db.prepare("SELECT COUNT(*) as count FROM companies").get();
  if (companyCount.count <= 1) {
    console.log("Seeding additional data...");
    
    const additionalCompanies = [
      "Ferretería Industrial del Norte",
      "Suministros de Construcción Santiago",
      "Equipos de Seguridad Pro",
      "Herramientas y Maquinaria Chile",
      "Distribuidora El Constructor"
    ];

    const companyIds: number[] = [];
    additionalCompanies.forEach(name => {
      const res = db.prepare("INSERT INTO companies (name) VALUES (?)").run(name);
      const cid = res.lastInsertRowid as number;
      companyIds.push(cid);
      db.prepare("INSERT INTO settings (company_id, site_name, site_theme) VALUES (?, ?, ?)").run(cid, name, 'emerald');
    });

    // Seed Clients for each company
    const clientNames = [
      "Constructora Horizonte", "Ingeniería Civil Ltda", "Obras Civiles del Sur", 
      "Arquitectura y Diseño", "Proyectos Mineros S.A.", "Mantenimiento Industrial",
      "Desarrollos Inmobiliarios", "Contratistas Unidos", "Servicios de Redes", "Infraestructura Vial"
    ];

    companyIds.forEach((cid, index) => {
      // 2 clients per company
      for (let i = 0; i < 2; i++) {
        const clientName = clientNames[(index * 2 + i) % clientNames.length];
        const res = db.prepare("INSERT INTO clients (company_id, name, email, address, phone) VALUES (?, ?, ?, ?, ?)").run(
          cid,
          clientName,
          `contacto@${clientName.toLowerCase().replace(/ /g, '')}.cl`,
          `Calle Falsa ${100 + i}, Ciudad ${index + 1}`,
          `+56 9 ${Math.floor(10000000 + Math.random() * 90000000)}`
        );
        const clientId = res.lastInsertRowid;

        // Create a user for each client
        const hashedPassword = bcrypt.hashSync("cliente123", 10);
        db.prepare("INSERT INTO users (email, password, name, role, client_id, company_id) VALUES (?, ?, ?, ?, ?, ?)").run(
          `user${clientId}@example.com`,
          hashedPassword,
          `Admin ${clientName}`,
          'client',
          clientId,
          cid
        );
      }

      // Seed 6 products per company (Total 30 additional)
      const categories = ["Herramientas", "Seguridad", "Materiales", "Eléctrico", "Plomería"];
      const productTemplates = [
        { name: "Martillo Galponero", desc: "Martillo de acero forjado con mango ergonómico.", price: 12500 },
        { name: "Sierra Circular 7-1/4", desc: "Sierra potente para cortes precisos en madera.", price: 95000 },
        { name: "Guantes de Nitrilo (Par)", desc: "Protección química y mecánica superior.", price: 2500 },
        { name: "Lentes de Seguridad", desc: "Anti-empañante con protección UV.", price: 4500 },
        { name: "Cinta Métrica 8m", desc: "Cinta de alta resistencia con freno automático.", price: 8900 },
        { name: "Taladro Percutor 600W", desc: "Ideal para perforaciones en concreto y metal.", price: 45000 },
        { name: "Juego de Llaves Alen", desc: "9 piezas de acero cromo vanadio.", price: 7500 },
        { name: "Nivel de Burbuja 60cm", desc: "Estructura de aluminio con 3 burbujas.", price: 14900 },
        { name: "Botas de Seguridad", desc: "Punta de acero y suela antideslizante.", price: 32000 },
        { name: "Chaleco Reflectante", desc: "Alta visibilidad con bandas certificadas.", price: 3900 }
      ];

      for (let i = 0; i < 6; i++) {
        const template = productTemplates[(index * 6 + i) % productTemplates.length];
        db.prepare("INSERT INTO products (company_id, name, description, price, image_url, category) VALUES (?, ?, ?, ?, ?, ?)")
          .run(
            cid, 
            `${template.name} - Mod ${index + 1}${i + 1}`, 
            template.desc, 
            template.price + (index * 1000), 
            `https://picsum.photos/seed/prod${cid}${i}/800/800`, 
            categories[i % categories.length]
          );
      }
    });
  }
  console.log("Database initialized.");
}

const app = express();
app.use(express.json({ limit: '50mb' }));

// Auth Middleware
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.split(' ')[1]) || req.query.token;
  if (!token) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

const isSuperAdmin = (req: any, res: any, next: any) => {
  if (req.user.role !== 'super_admin') return res.sendStatus(403);
  next();
};

const isAdmin = (req: any, res: any, next: any) => {
  if (req.user.role !== 'super_admin' && req.user.role !== 'company_admin') return res.sendStatus(403);
  next();
};

// --- AUTH ROUTES ---
app.post("/api/auth/recover-password", async (req, res) => {
  const { email } = req.body;
  const user: any = db.prepare("SELECT * FROM users WHERE email = ? AND is_deleted = 0").get(email);

  if (!user) {
    // For security, we don't reveal if the user exists, but in B2B it's often better to be helpful
    return res.status(404).json({ error: "No se encontró una cuenta con ese correo electrónico" });
  }

  let adminEmail;
  if (user.role === 'super_admin') {
    const otherSuperAdmin = db.prepare("SELECT email FROM users WHERE role = 'super_admin' AND email != ? AND is_deleted = 0").get(email);
    adminEmail = otherSuperAdmin?.email || process.env.SMTP_USER || 'soporte@sistema.com';
  } else if (user.role === 'company_admin') {
    const superAdmin = db.prepare("SELECT email FROM users WHERE role = 'super_admin' AND is_deleted = 0 LIMIT 1").get();
    adminEmail = superAdmin?.email;
  } else {
    const companyAdmin = db.prepare("SELECT email FROM users WHERE role = 'company_admin' AND company_id = ? AND is_deleted = 0 LIMIT 1").get(user.company_id);
    adminEmail = companyAdmin?.email || db.prepare("SELECT email FROM users WHERE role = 'super_admin' AND is_deleted = 0 LIMIT 1").get()?.email;
  }

  const transporter = getTransporter();
  
  // If SMTP is not configured, we simulate success in dev or return a helpful error in prod
  if (!transporter) {
    console.log(`[RECOVERY REQUEST] User: ${user.email} (${user.name}). Admin to notify: ${adminEmail}`);
    
    if (process.env.NODE_ENV === "production") {
      return res.status(500).json({ 
        error: "El servicio de correo no está configurado. Por favor, contacta directamente a tu administrador." 
      });
    } else {
      // In dev/preview, we simulate success so the user can see the flow
      return res.json({ 
        message: "Solicitud procesada (Modo Desarrollo). En producción, se enviará un correo al administrador.",
        admin: adminEmail 
      });
    }
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Catalogo Pro" <noreply@example.com>',
      to: adminEmail,
      subject: `Solicitud de recuperación de contraseña - ${user.name}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1f2937;">
          <h2 style="color: #10b981; font-weight: 800;">Solicitud de Recuperación</h2>
          <p>El usuario <strong>${user.name}</strong> (${user.email}) ha solicitado recuperar su contraseña.</p>
          <p>Por favor, contacte al usuario o restablezca su contraseña desde el panel de administración.</p>
          <div style="margin-top: 24px; padding: 16px; background: #f3f4f6; border-radius: 12px;">
            <p style="margin: 0; font-size: 14px;"><strong>Rol:</strong> ${user.role}</p>
            ${user.company_id ? `<p style="margin: 8px 0 0 0; font-size: 14px;"><strong>ID Empresa:</strong> ${user.company_id}</p>` : ''}
          </div>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;">
          <p style="font-size: 11px; color: #9ca3af; text-align: center;">Este es un mensaje automático del sistema Catálogo Pro.</p>
        </div>
      `,
    });

    res.json({ message: "Solicitud enviada al administrador" });
  } catch (error) {
    console.error('Error in recover password:', error);
    res.status(500).json({ error: "Error al enviar el correo de notificación" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  const user: any = db.prepare(`
    SELECT u.*, c.name as company_name 
    FROM users u 
    LEFT JOIN companies c ON u.company_id = c.id 
    WHERE u.email = ? AND u.is_deleted = 0
  `).get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Credenciales inválidas" });
  }
  const token = jwt.sign({ 
    id: user.id, 
    email: user.email, 
    role: user.role, 
    company_id: user.company_id,
    company_name: user.company_name,
    client_id: user.client_id, 
    name: user.name 
  }, JWT_SECRET);
  res.json({ token, user: { 
    id: user.id, 
    email: user.email, 
    role: user.role, 
    company_id: user.company_id,
    company_name: user.company_name,
    client_id: user.client_id, 
    name: user.name 
  } });
});

app.post("/api/auth/change-password", authenticateToken, (req: any, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;
  
  const user: any = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!user || !bcrypt.compareSync(currentPassword, user.password)) {
    return res.status(401).json({ error: "Contraseña actual incorrecta" });
  }
  
  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  db.prepare("UPDATE users SET password = ? WHERE id = ?").run(hashedPassword, userId);
  res.json({ success: true });
});

// --- COMPANY ROUTES (Super Admin only) ---
app.get("/api/companies", authenticateToken, isSuperAdmin, (req, res) => {
  const companies = db.prepare("SELECT * FROM companies WHERE is_deleted = 0").all();
  res.json(companies);
});

app.post("/api/companies", authenticateToken, isSuperAdmin, (req, res) => {
  const { name, logo } = req.body;
  const result = db.prepare("INSERT INTO companies (name, logo) VALUES (?, ?)").run(name, logo);
  const companyId = result.lastInsertRowid;
  
  // Create default settings for the new company
  db.prepare("INSERT INTO settings (company_id, site_name) VALUES (?, ?)").run(companyId, name);
  
  res.json({ id: companyId });
});

app.get("/api/companies/:id", authenticateToken, (req: any, res) => {
  const { id } = req.params;
  const { role, company_id } = req.user;
  if (role !== 'super_admin' && parseInt(id) !== company_id) {
    return res.status(403).send("No tienes permiso para ver esta empresa.");
  }
  const company = db.prepare("SELECT * FROM companies WHERE id = ? AND is_deleted = 0").get(id);
  res.json(company);
});

app.put("/api/companies/:id", authenticateToken, (req: any, res) => {
  const { id } = req.params;
  const { name, logo } = req.body;
  const { role, company_id } = req.user;

  if (role !== 'super_admin' && parseInt(id) !== company_id) {
    return res.status(403).send("No tienes permiso para editar esta empresa.");
  }

  const result = db.prepare("UPDATE companies SET name = ?, logo = ? WHERE id = ?").run(name, logo, id);
  if (result.changes === 0) return res.status(404).send("Empresa no encontrada");
  res.json({ success: true });
});

app.delete("/api/companies/:id", authenticateToken, isSuperAdmin, (req, res) => {
  const { id } = req.params;
  db.transaction(() => {
    db.prepare("UPDATE companies SET is_deleted = 1 WHERE id = ?").run(id);
    db.prepare("UPDATE clients SET is_deleted = 1 WHERE company_id = ?").run(id);
    db.prepare("UPDATE products SET is_deleted = 1 WHERE company_id = ?").run(id);
    db.prepare("UPDATE users SET is_deleted = 1 WHERE company_id = ?").run(id);
  })();
  res.json({ success: true });
});

// --- CLIENT ROUTES ---
app.get("/api/clients", authenticateToken, isAdmin, (req: any, res) => {
  const { role, company_id: userCompanyId } = req.user;
  const filterCompanyId = req.query.company_id;
  let clients;
  if (role === 'super_admin') {
    if (filterCompanyId) {
      clients = db.prepare(`
        SELECT cl.*, co.name as company_name 
        FROM clients cl 
        LEFT JOIN companies co ON cl.company_id = co.id
        WHERE cl.company_id = ? AND cl.is_deleted = 0
      `).all(filterCompanyId);
    } else {
      clients = db.prepare(`
        SELECT cl.*, co.name as company_name 
        FROM clients cl 
        LEFT JOIN companies co ON cl.company_id = co.id
        WHERE cl.is_deleted = 0
      `).all();
    }
  } else {
    clients = db.prepare("SELECT * FROM clients WHERE company_id = ? AND is_deleted = 0").all(userCompanyId);
  }
  res.json(clients);
});

app.post("/api/clients", authenticateToken, isAdmin, (req: any, res) => {
  const { name, email, address, phone, logo, company_id: target_company_id } = req.body;
  const { role, company_id: currentUserCompanyId } = req.user;
  const finalCompanyId = (role === 'super_admin' && target_company_id) ? target_company_id : currentUserCompanyId;
  
  const result = db.prepare("INSERT INTO clients (company_id, name, email, address, phone, logo) VALUES (?, ?, ?, ?, ?, ?)").run(finalCompanyId, name, email, address, phone, logo);
  res.json({ id: result.lastInsertRowid });
});

app.put("/api/clients/:id", authenticateToken, isAdmin, (req: any, res) => {
  const { name, email, address, phone, logo } = req.body;
  const { role, company_id } = req.user;
  const clientId = req.params.id;
  
  let result;
  if (role === 'super_admin') {
    result = db.prepare("UPDATE clients SET name = ?, email = ?, address = ?, phone = ?, logo = ? WHERE id = ? AND is_deleted = 0").run(name, email, address, phone, logo, clientId);
  } else {
    result = db.prepare("UPDATE clients SET name = ?, email = ?, address = ?, phone = ?, logo = ? WHERE id = ? AND company_id = ? AND is_deleted = 0").run(name, email, address, phone, logo, clientId, company_id);
  }
  
  if (result.changes === 0) return res.status(404).send("Cliente no encontrado o sin permisos");
  res.json({ success: true });
});

// --- CLIENT USER ROUTES ---
app.get("/api/clients/:id/users", authenticateToken, isAdmin, (req, res) => {
  const { role, company_id } = (req as any).user;
  const clientId = req.params.id;
  
  if (role !== 'super_admin') {
    const client: any = db.prepare("SELECT company_id FROM clients WHERE id = ?").get(clientId);
    if (!client || client.company_id !== company_id) {
      return res.status(403).send("No tienes permiso para ver los usuarios de este cliente.");
    }
  }

  const users = db.prepare("SELECT id, email, name, role, client_id FROM users WHERE client_id = ? AND is_deleted = 0").all(clientId);
  res.json(users);
});

app.post("/api/clients/:id/users", authenticateToken, isAdmin, (req, res) => {
  const { email, password, name } = req.body;
  const clientId = req.params.id;
  const { role, company_id } = (req as any).user;
  
  const client: any = db.prepare("SELECT company_id FROM clients WHERE id = ?").get(clientId);
  if (!client) return res.status(404).send("Cliente no encontrado");
  
  if (role !== 'super_admin' && client.company_id !== company_id) {
    return res.status(403).send("No tienes permiso para crear usuarios para este cliente.");
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  try {
    const result = db.prepare("INSERT INTO users (email, password, name, role, client_id, company_id) VALUES (?, ?, ?, 'client', ?, ?)").run(email, hashedPassword, name, clientId, client.company_id);
    res.json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: "El email ya está en uso" });
  }
});

// --- PRODUCT ROUTES ---
app.get("/api/products", authenticateToken, (req: any, res) => {
  const { client_id, role, company_id: userCompanyId } = req.user;
  const filterCompanyId = req.query.company_id;
  let products;
  if (role === 'super_admin') {
    if (filterCompanyId) {
      products = db.prepare(`
        SELECT p.*, c.name as company_name 
        FROM products p 
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.company_id = ? AND p.is_deleted = 0
      `).all(filterCompanyId);
    } else {
      products = db.prepare(`
        SELECT p.*, c.name as company_name 
        FROM products p 
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.is_deleted = 0
      `).all();
    }
  } else if (role === 'company_admin') {
    products = db.prepare("SELECT * FROM products WHERE company_id = ? AND is_deleted = 0").all(userCompanyId);
  } else {
    // Client specific catalog - STRICT assignment
    products = db.prepare(`
      SELECT p.*, cp.custom_price as price
      FROM products p
      JOIN client_products cp ON p.id = cp.product_id
      WHERE cp.client_id = ? AND p.is_deleted = 0
    `).all(client_id);
  }
  
  // Attach additional images
  const productsWithImages = products.map((p: any) => {
    const images = db.prepare("SELECT image_url FROM product_images WHERE product_id = ?").all(p.id);
    return { ...p, images: images.map((img: any) => img.image_url) };
  });
  
  res.json(productsWithImages);
});

app.post("/api/products", authenticateToken, isAdmin, (req: any, res) => {
  const { name, description, price, image_url, category, images, company_id: target_company_id } = req.body;
  const { role, company_id: currentUserCompanyId } = req.user;
  const finalCompanyId = (role === 'super_admin' && target_company_id) ? target_company_id : currentUserCompanyId;

  const result = db.prepare("INSERT INTO products (company_id, name, description, price, image_url, category) VALUES (?, ?, ?, ?, ?, ?)").run(finalCompanyId, name, description, price, image_url, category);
  const productId = result.lastInsertRowid;
  
  if (images && Array.isArray(images)) {
    const insertImg = db.prepare("INSERT INTO product_images (product_id, image_url) VALUES (?, ?)");
    images.forEach(img => insertImg.run(productId, img));
  }
  
  res.json({ id: productId });
});

app.put("/api/products/:id", authenticateToken, isAdmin, (req: any, res) => {
  const { name, description, price, image_url, category, images } = req.body;
  const productId = req.params.id;
  const { role, company_id } = req.user;
  
  // Check permission first
  const product: any = db.prepare("SELECT company_id FROM products WHERE id = ? AND is_deleted = 0").get(productId);
  if (!product) return res.status(404).send("Producto no encontrado");
  
  if (role !== 'super_admin' && product.company_id !== company_id) {
    return res.status(403).send("No tienes permiso para editar este producto.");
  }

  db.transaction(() => {
    db.prepare("UPDATE products SET name = ?, description = ?, price = ?, image_url = ?, category = ? WHERE id = ?").run(name, description, price, image_url, category, productId);
    
    // Update images: delete old and insert new
    db.prepare("DELETE FROM product_images WHERE product_id = ?").run(productId);
    if (images && Array.isArray(images)) {
      const insertImg = db.prepare("INSERT INTO product_images (product_id, image_url) VALUES (?, ?)");
      images.forEach(img => insertImg.run(productId, img));
    }
  })();
  
  res.json({ success: true });
});

app.post("/api/products/client-assign", authenticateToken, isAdmin, (req, res) => {
  const { client_id, product_id, custom_price, assigned } = req.body;
  const { role, company_id } = (req as any).user;

  if (role !== 'super_admin') {
    const client: any = db.prepare("SELECT company_id FROM clients WHERE id = ?").get(client_id);
    const product: any = db.prepare("SELECT company_id FROM products WHERE id = ?").get(product_id);
    
    if (!client || client.company_id !== company_id || !product || product.company_id !== company_id) {
      return res.status(403).send("No tienes permiso para realizar esta asignación.");
    }
  }

  if (assigned) {
    db.prepare("INSERT OR REPLACE INTO client_products (client_id, product_id, custom_price) VALUES (?, ?, ?)").run(client_id, product_id, custom_price);
  } else {
    db.prepare("DELETE FROM client_products WHERE client_id = ? AND product_id = ?").run(client_id, product_id);
  }
  res.json({ success: true });
});

app.get("/api/clients/:id/products", authenticateToken, isAdmin, (req, res) => {
  const { role, company_id } = (req as any).user;
  const clientId = req.params.id;

  if (role !== 'super_admin') {
    const client: any = db.prepare("SELECT company_id FROM clients WHERE id = ?").get(clientId);
    if (!client || client.company_id !== company_id) {
      return res.status(403).send("No tienes permiso para ver los productos de este cliente.");
    }
  }

  const assigned = db.prepare(`
    SELECT cp.product_id, cp.custom_price 
    FROM client_products cp
    JOIN products p ON cp.product_id = p.id
    WHERE cp.client_id = ? AND p.is_deleted = 0
  `).all(clientId);
  res.json(assigned);
});

// --- CHAT & NOTIFICATIONS ---
app.get("/api/messages/:orderId", authenticateToken, (req: any, res) => {
  const { orderId } = req.params;
  const messages = db.prepare(`
    SELECT m.*, u.name as sender_name
    FROM messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.order_id = ?
    ORDER BY m.created_at ASC
  `).all(orderId);
  res.json(messages);
});

app.post("/api/messages", authenticateToken, upload.single('file'), (req: any, res) => {
  const { order_id, content, type, receiver_id } = req.body;
  const sender_id = req.user.id;
  let file_url = null;

  if (req.file) {
    file_url = `/uploads/${req.file.filename}`;
  }

  const result = db.prepare(`
    INSERT INTO messages (order_id, sender_id, receiver_id, content, type, file_url)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(order_id, sender_id, receiver_id || null, content, type || 'text', file_url);

  const newMessage = db.prepare(`
    SELECT m.*, u.name as sender_name
    FROM messages m
    JOIN users u ON m.sender_id = u.id
    WHERE m.id = ?
  `).get(result.lastInsertRowid);

  // Create notification for receiver
  const order: any = db.prepare(`
    SELECT o.user_id as order_user_id, c.company_id
    FROM orders o
    JOIN clients c ON o.client_id = c.id
    WHERE o.id = ?
  `).get(order_id);

  if (order) {
    const sender: any = db.prepare("SELECT role, company_id FROM users WHERE id = ?").get(sender_id);
    
    if (sender.role === 'client') {
      // Notify company admins and super admins
      const admins = db.prepare("SELECT id FROM users WHERE (role = 'super_admin' OR (role = 'company_admin' AND company_id = ?)) AND id != ?").all(order.company_id, sender_id);
      const insertNotif = db.prepare(`
        INSERT INTO notifications (user_id, title, content, type, related_id)
        VALUES (?, ?, ?, ?, ?)
      `);
      admins.forEach((admin: any) => {
        insertNotif.run(admin.id, `Nuevo mensaje - Pedido #${order_id}`, content || 'Has recibido un archivo', 'message', order_id);
      });
    } else {
      // Notify the client user who placed the order
      if (order.order_user_id !== sender_id) {
        db.prepare(`
          INSERT INTO notifications (user_id, title, content, type, related_id)
          VALUES (?, ?, ?, ?, ?)
        `).run(order.order_user_id, `Respuesta de Empresa - Pedido #${order_id}`, content || 'Has recibido un archivo', 'message', order_id);
      }
    }
  }

  res.json(newMessage);
});

app.get("/api/notifications", authenticateToken, (req: any, res) => {
  const notifications = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ? AND is_read = 0
    ORDER BY created_at DESC
  `).all(req.user.id);
  res.json(notifications);
});

app.post("/api/notifications/:id/read", authenticateToken, (req: any, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  res.json({ success: true });
});

app.post("/api/notifications/read-all", authenticateToken, (req: any, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(req.user.id);
  res.json({ success: true });
});

// --- ORDER ROUTES ---
app.get("/api/orders", authenticateToken, (req: any, res) => {
  const { role, client_id, company_id: userCompanyId } = req.user;
  const filterCompanyId = req.query.company_id;
  let orders;
  if (role === 'super_admin') {
    if (filterCompanyId) {
      orders = db.prepare(`
        SELECT o.*, c.name as client_name, u.name as user_name
        FROM orders o
        JOIN clients c ON o.client_id = c.id
        JOIN users u ON o.user_id = u.id
        WHERE o.company_id = ?
        ORDER BY o.created_at DESC
      `).all(filterCompanyId);
    } else {
      orders = db.prepare(`
        SELECT o.*, c.name as client_name, u.name as user_name
        FROM orders o
        JOIN clients c ON o.client_id = c.id
        JOIN users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
      `).all();
    }
  } else if (role === 'company_admin') {
    orders = db.prepare(`
      SELECT o.*, c.name as client_name, u.name as user_name
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      WHERE o.company_id = ?
      ORDER BY o.created_at DESC
    `).all(userCompanyId);
  } else {
    orders = db.prepare(`
      SELECT o.*, c.name as client_name, u.name as user_name
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      WHERE o.client_id = ?
      ORDER BY o.created_at DESC
    `).all(client_id);
  }
  res.json(orders);
});

app.get("/api/orders/:id", authenticateToken, (req, res) => {
  const order = db.prepare(`
    SELECT o.*, c.name as client_name, u.name as user_name, c.address as client_address, c.phone as client_phone
    FROM orders o
    JOIN clients c ON o.client_id = c.id
    JOIN users u ON o.user_id = u.id
    WHERE o.id = ?
  `).get(req.params.id);
  const items = db.prepare(`
    SELECT oi.*, p.name as product_name, p.image_url
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ?
  `).all(req.params.id);
  const documents = db.prepare("SELECT * FROM order_documents WHERE order_id = ?").all(req.params.id);
  res.json({ ...order, items, documents });
});

app.post("/api/orders", authenticateToken, (req: any, res) => {
  const { client_id, id: user_id, company_id } = req.user;
  const { items, total_net, notes } = req.body;

  const insertOrder = db.prepare("INSERT INTO orders (company_id, client_id, user_id, total_net, notes) VALUES (?, ?, ?, ?, ?)");
  const insertItem = db.prepare("INSERT INTO order_items (order_id, product_id, quantity, price, delivery_date) VALUES (?, ?, ?, ?, ?)");

  const transaction = db.transaction(() => {
    const result = insertOrder.run(company_id, client_id, user_id, total_net, notes);
    const orderId = result.lastInsertRowid;
    for (const item of items) {
      insertItem.run(orderId, item.product_id, item.quantity, item.price, item.delivery_date);
    }
    return orderId;
  });

  const orderId = transaction();
  
  // Send Email Notification
  sendOrderEmail(Number(orderId));
  
  res.json({ id: orderId });
});

app.patch("/api/orders/:id", authenticateToken, (req: any, res) => {
  const { status, guide_number, items, notes } = req.body;
  const orderId = req.params.id;
  const { role, client_id: user_client_id } = req.user;

  const order: any = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  if (!order) return res.status(404).send("Pedido no encontrado");

  const settings: any = db.prepare("SELECT * FROM settings WHERE company_id = ? OR id = 1 ORDER BY company_id DESC LIMIT 1").get(order.company_id);
  const lang = settings?.site_language || 'es';
  const t = translations[lang] || translations.es;
  const sl = statusLabels[lang] || statusLabels.es;

  // Check permissions
  if (role !== 'super_admin' && role !== 'company_admin' && order.client_id !== user_client_id) {
    return res.status(403).send("No tienes permiso para modificar este pedido");
  }

  // Clients can only modify pending orders
  if (role !== 'super_admin' && role !== 'company_admin' && order.status !== 'pending') {
    return res.status(400).send("Solo se pueden modificar pedidos pendientes");
  }

  const transaction = db.transaction(() => {
    let details = "";
    const statusLabels: any = {
      pending: 'Pendiente',
      in_preparation: 'En Preparación',
      shipped: 'Enviado',
      delivered: 'Entregado',
      cancelled: 'Cancelado'
    };

    if (status && (role === 'super_admin' || role === 'company_admin')) {
      const oldStatus = order.status;
      const approved_at = status === 'in_preparation' ? new Date().toISOString() : null;
      if (approved_at) {
        db.prepare("UPDATE orders SET status = ?, approved_at = ? WHERE id = ?").run(status, approved_at, orderId);
      } else {
        db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, orderId);
      }
      details += t.status_change.replace('{old}', sl[oldStatus] || oldStatus).replace('{new}', sl[status] || status) + '<br>';
    }
    
    if (guide_number !== undefined && (role === 'super_admin' || role === 'company_admin')) {
      db.prepare("UPDATE orders SET guide_number = ? WHERE id = ?").run(guide_number, orderId);
      details += t.guide_updated.replace('{guide}', guide_number) + '<br>';
    }

    if (notes !== undefined) {
      db.prepare("UPDATE orders SET notes = ? WHERE id = ?").run(notes, orderId);
      details += t.notes_updated + '<br>';
    }

    if (items) {
      let total_net = 0;
      let itemsDetails = "<ul>";
      
      // Get old items for comparison
      const oldItems: any[] = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId);
      
      for (const item of items) {
        if (item.id) {
          const oldItem = oldItems.find(oi => oi.id === item.id);
          if (oldItem && oldItem.quantity !== item.quantity) {
            details += t.qty_change.replace('{product}', item.product_name || 'Producto').replace('{old}', oldItem.quantity).replace('{new}', item.quantity) + '<br>';
          }
          db.prepare("UPDATE order_items SET quantity = ?, delivery_date = ? WHERE id = ?").run(item.quantity, item.delivery_date, item.id);
        } else {
          db.prepare("INSERT INTO order_items (order_id, product_id, quantity, price, delivery_date) VALUES (?, ?, ?, ?, ?)")
            .run(orderId, item.product_id, item.quantity, item.price, item.delivery_date);
          details += t.item_added.replace('{product}', item.product_name || 'Nuevo Producto').replace('{id}', orderId) + '<br>';
        }
        total_net += item.price * item.quantity;
        itemsDetails += `<li>${item.product_name || 'Producto'}: ${item.quantity} x $${item.price.toLocaleString('es-CL')} (Entrega: ${item.delivery_date})</li>`;
      }
      itemsDetails += "</ul>";
      db.prepare("UPDATE orders SET total_net = ? WHERE id = ?").run(total_net, orderId);
      
      // Check for deleted items
      const newItemIds = items.map((i: any) => i.id).filter(Boolean);
      const deletedItems = oldItems.filter(oi => !newItemIds.includes(oi.id));
      if (deletedItems.length > 0) {
        db.prepare(`DELETE FROM order_items WHERE order_id = ? AND id NOT IN (${newItemIds.length > 0 ? newItemIds.join(',') : '0'})`).run(orderId);
        deletedItems.forEach(di => {
          details += t.item_deleted.replace('{id}', orderId) + '<br>';
        });
      }
    }

    return details;
  });

  const details = transaction();
  sendOrderUpdateEmail(Number(orderId), 'modified', details);
  res.json({ success: true });
});

app.delete("/api/orders/:id", authenticateToken, (req: any, res) => {
  const orderId = req.params.id;
  const { role, client_id: user_client_id } = req.user;

  const order: any = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  if (!order) return res.status(404).send("Pedido no encontrado");

  if (role !== 'super_admin' && role !== 'company_admin' && order.client_id !== user_client_id) {
    return res.status(403).send("No tienes permiso para eliminar este pedido");
  }

  if (role !== 'super_admin' && role !== 'company_admin' && order.status !== 'pending') {
    return res.status(400).send("Solo se pueden eliminar pedidos pendientes");
  }

  // Get items for deletion email
  const items: any[] = db.prepare(`
    SELECT oi.*, p.name as product_name
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ?
  `).all(orderId);

  let itemsDetails = "<ul>";
  for (const item of items) {
    itemsDetails += `<li>${item.product_name}: ${item.quantity} x $${item.price.toLocaleString('es-CL')}</li>`;
  }
  itemsDetails += "</ul>";

  // Send email before deleting because we need order data
  sendOrderUpdateEmail(Number(orderId), 'deleted', `El pedido ha sido cancelado y eliminado del sistema.<br>Detalle de lo eliminado:<br>${itemsDetails}`);

  db.transaction(() => {
    db.prepare("DELETE FROM order_items WHERE order_id = ?").run(orderId);
    db.prepare("DELETE FROM order_documents WHERE order_id = ?").run(orderId);
    db.prepare("DELETE FROM orders WHERE id = ?").run(orderId);
  })();

  res.json({ success: true });
});

// --- DOCUMENT UPLOAD ---
app.post("/api/orders/:id/documents", authenticateToken, isAdmin, upload.single('file'), (req, res) => {
  const orderId = req.params.id;
  const file = req.file;
  if (!file) return res.status(400).send("No file uploaded");

  db.prepare("INSERT INTO order_documents (order_id, file_name, file_path) VALUES (?, ?, ?)").run(orderId, file.originalname, file.path);
  res.json({ success: true });
});

app.get("/api/documents/:id", authenticateToken, (req, res) => {
  const doc: any = db.prepare("SELECT * FROM order_documents WHERE id = ?").get(req.params.id);
  if (!doc) return res.status(404).send("Document not found");
  
  const filePath = path.resolve(doc.file_path);
  const ext = path.extname(doc.file_name).toLowerCase();
  
  let contentType = 'application/octet-stream';
  if (ext === '.pdf') contentType = 'application/pdf';
  else if (['.jpg', '.jpeg'].includes(ext)) contentType = 'image/jpeg';
  else if (ext === '.png') contentType = 'image/png';
  else if (ext === '.gif') contentType = 'image/gif';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', 'inline; filename="' + encodeURIComponent(doc.file_name) + '"');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
  res.sendFile(filePath);
});

// --- REPORTING ---
app.get("/api/reports/stats", authenticateToken, (req: any, res) => {
  const { start_date, end_date, client_id: filter_client_id, company_id: filter_company_id } = req.query;
  const { role, client_id: user_client_id, company_id: user_company_id } = req.user;

  // If not admin, force their own client_id
  const target_client_id = (role === 'super_admin' || role === 'company_admin') ? filter_client_id : user_client_id;
  const target_company_id = (role === 'super_admin' && filter_company_id) ? filter_company_id : user_company_id;

  let query = `
    SELECT 
      strftime('%Y-%m', o.created_at) as month,
      COUNT(o.id) as order_count,
      SUM(o.total_net) as total_amount,
      SUM(CASE WHEN o.status = 'delivered' THEN o.total_net ELSE 0 END) as delivered_amount
    FROM orders o
    WHERE 1=1
  `;
  const params: any[] = [];

  if (target_company_id && role !== 'super_admin') {
    query += " AND o.company_id = ?";
    params.push(target_company_id);
  } else if (role === 'super_admin' && filter_company_id) {
    query += " AND o.company_id = ?";
    params.push(filter_company_id);
  }

  if (target_client_id) {
    query += " AND o.client_id = ?";
    params.push(target_client_id);
  }
  if (start_date) {
    query += " AND o.created_at >= ?";
    params.push(start_date);
  }
  if (end_date) {
    query += " AND o.created_at <= ?";
    params.push(end_date);
  }

  query += " GROUP BY month ORDER BY month DESC";

  const stats = db.prepare(query).all(...params);

  // Also get detailed orders for the range
  let detailQuery = `
    SELECT o.id, c.name as client_name, u.name as user_name, o.created_at, o.total_net, o.status, o.guide_number
    FROM orders o
    JOIN clients c ON o.client_id = c.id
    JOIN users u ON o.user_id = u.id
    WHERE 1=1
  `;
  const detailParams: any[] = [];

  if (target_company_id && role !== 'super_admin') {
    detailQuery += " AND o.company_id = ?";
    detailParams.push(target_company_id);
  } else if (role === 'super_admin' && filter_company_id) {
    detailQuery += " AND o.company_id = ?";
    detailParams.push(filter_company_id);
  }

  if (target_client_id) {
    detailQuery += " AND o.client_id = ?";
    detailParams.push(target_client_id);
  }
  if (start_date) {
    detailQuery += " AND o.created_at >= ?";
    detailParams.push(start_date);
  }
  if (end_date) {
    detailQuery += " AND o.created_at <= ?";
    detailParams.push(end_date);
  }

  detailQuery += " ORDER BY o.created_at DESC";
  const details: any[] = db.prepare(detailQuery).all(...detailParams);

  // Fetch items for each order
  for (const order of details) {
    order.items = db.prepare(`
      SELECT oi.*, p.name as product_name 
      FROM order_items oi 
      JOIN products p ON oi.product_id = p.id 
      WHERE oi.order_id = ?
    `).all(order.id);
  }

  res.json({ stats, details });
});

app.get("/api/reports/delivered", authenticateToken, isAdmin, (req, res) => {
  const { start_date, end_date } = req.query;
  const { role, company_id } = (req as any).user;

  let query = `
    SELECT o.id, c.name as client_name, o.guide_number, o.created_at, o.total_net, o.status
    FROM orders o
    JOIN clients c ON o.client_id = c.id
    WHERE o.status = 'delivered'
  `;
  const params: any[] = [];

  if (role !== 'super_admin') {
    query += " AND o.company_id = ?";
    params.push(company_id);
  }

  if (start_date) {
    query += " AND o.created_at >= ?";
    params.push(start_date);
  }
  if (end_date) {
    query += " AND o.created_at <= ?";
    params.push(end_date);
  }
  const orders = db.prepare(query).all(...params);
  res.json(orders);
});

app.get("/api/reports/export", authenticateToken, (req, res) => {
  const { client_id, start_date, end_date, type } = req.query;
  const { role, client_id: user_client_id, company_id } = (req as any).user;

  // If not admin, force their own client_id
  const target_client_id = (role === 'super_admin' || role === 'company_admin') ? client_id : user_client_id;

  let query = "";
  let params: any[] = [];

  if (type === 'full') {
    query = `
      SELECT 
        o.id as 'Pedido #',
        c.name as 'Cliente',
        u.name as 'Usuario',
        o.created_at as 'Fecha',
        p.name as 'Producto',
        oi.quantity as 'Cantidad',
        oi.price as 'Precio Unitario',
        (oi.quantity * oi.price) as 'Subtotal',
        CASE o.status 
          WHEN 'pending' THEN 'Pendiente'
          WHEN 'in_preparation' THEN 'En Preparación'
          WHEN 'shipped' THEN 'Enviado'
          WHEN 'delivered' THEN 'Entregado'
          WHEN 'cancelled' THEN 'Cancelado'
          ELSE o.status 
        END as 'Estado',
        o.guide_number as 'Guía'
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      JOIN order_items oi ON o.id = oi.order_id
      JOIN products p ON oi.product_id = p.id
      WHERE 1=1
    `;
  } else {
    query = `
      SELECT 
        o.id as 'Pedido #',
        c.name as 'Cliente',
        u.name as 'Usuario',
        o.created_at as 'Fecha',
        o.total_net as 'Total Neto',
        CASE o.status 
          WHEN 'pending' THEN 'Pendiente'
          WHEN 'in_preparation' THEN 'En Preparación'
          WHEN 'shipped' THEN 'Enviado'
          WHEN 'delivered' THEN 'Entregado'
          WHEN 'cancelled' THEN 'Cancelado'
          ELSE o.status 
        END as 'Estado',
        o.guide_number as 'Guía'
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      JOIN users u ON o.user_id = u.id
      WHERE 1=1
    `;
  }

  if (role !== 'super_admin') {
    query += " AND o.company_id = ?";
    params.push(company_id);
  }

  if (target_client_id) {
    query += " AND o.client_id = ?";
    params.push(target_client_id);
  }
  if (start_date) {
    query += " AND o.created_at >= ?";
    params.push(start_date);
  }
  if (end_date) {
    query += " AND o.created_at <= ?";
    params.push(end_date);
  }

  query += " ORDER BY o.id DESC";

  const data = db.prepare(query).all(...params);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, "Reporte");
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  res.setHeader('Content-Disposition', `attachment; filename="reporte_pedidos_${type || 'resumen'}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// --- GEMINI IMAGE EDITING ---
app.post("/api/ai/edit-image", authenticateToken, isAdmin, async (req, res) => {
  const { image, prompt } = req.body;
  if (!image || !prompt) return res.status(400).send("Missing image or prompt");

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data: image.split(',')[1], mimeType: 'image/png' } },
          { text: prompt }
        ]
      }
    });

    let editedImage = null;
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        editedImage = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }

    if (editedImage) {
      res.json({ image: editedImage });
    } else {
      res.status(500).send("AI failed to generate image");
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("AI Error");
  }
});

// --- SETTINGS ---
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.get("/api/settings", authenticateToken, (req: any, res) => {
  const { role, company_id: userCompanyId } = req.user;
  const targetCompanyId = (role === 'super_admin' && req.query.company_id) ? req.query.company_id : userCompanyId;
  
  let settings;
  if (targetCompanyId) {
    settings = db.prepare("SELECT * FROM settings WHERE company_id = ?").get(targetCompanyId);
  }
  
  if (!settings) {
    // If it's the platform (company 1), try to get it, otherwise return defaults
    if (targetCompanyId == 1) {
      settings = db.prepare("SELECT * FROM settings WHERE id = 1").get();
    }
    
    if (!settings) {
      settings = { 
        site_name: 'B2B Portal', 
        site_theme: 'emerald', 
        pdf_design: 'modern', 
        site_language: 'es',
        company_id: targetCompanyId 
      };
    }
  }
  
  res.json(settings);
});

app.get("/api/platform-settings", (req: any, res) => {
  const settings = db.prepare("SELECT * FROM settings ORDER BY company_id ASC LIMIT 1").get();
  res.json(settings);
});

app.get("/api/logo", async (req, res) => {
  const settings: any = db.prepare("SELECT site_logo FROM settings ORDER BY company_id ASC LIMIT 1").get();
  const siteLogo = settings?.site_logo;
  
  if (!siteLogo) {
    return res.redirect('https://picsum.photos/seed/catalog/192/192');
  }
  
  if (siteLogo.startsWith('data:')) {
    try {
      const [meta, data] = siteLogo.split(',');
      const mime = meta.match(/:(.*?);/)[1];
      const buffer = Buffer.from(data, 'base64');
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buffer);
    } catch (e) {
      return res.redirect('https://picsum.photos/seed/catalog/192/192');
    }
  }
  
  // For PWA manifest, redirects are often problematic. 
  // We try to serve the image directly if it's a URL by redirecting, 
  // but for the manifest we'll use the direct URL if possible.
  res.redirect(siteLogo);
});

app.get("/api/manifest.json", (req, res) => {
  const settings: any = db.prepare(`
    SELECT * FROM settings 
    WHERE company_id = (SELECT id FROM companies ORDER BY id ASC LIMIT 1)
  `).get();
  const siteName = settings?.site_name || 'Catálogo Pro';
  const siteLogo = settings?.site_logo || 'https://picsum.photos/seed/catalog/192/192';
  
  // Detect mime type if it's a data URL
  let mimeType = "image/png";
  if (siteLogo.startsWith('data:')) {
    const match = siteLogo.match(/data:([^;]+);/);
    if (match) mimeType = match[1];
  }
  
  const manifest = {
    "id": "/",
    "name": siteName,
    "short_name": siteName.split(' ')[0],
    "description": "Portal B2B de Pedidos y Catálogo",
    "start_url": "/?source=pwa",
    "scope": "/",
    "display": "standalone",
    "orientation": "portrait",
    "background_color": "#ffffff",
    "theme_color": "#10b981",
    "categories": ["business", "shopping"],
    "screenshots": [
      {
        "src": "https://picsum.photos/seed/catalog1/1080/1920",
        "sizes": "1080x1920",
        "type": "image/jpeg",
        "form_factor": "narrow",
        "label": "Catálogo de Productos"
      },
      {
        "src": "https://picsum.photos/seed/catalog2/1920/1080",
        "sizes": "1920x1080",
        "type": "image/jpeg",
        "form_factor": "wide",
        "label": "Gestión de Pedidos"
      }
    ],
    "icons": [
      {
        "src": "/api/logo",
        "sizes": "192x192",
        "type": "image/png",
        "purpose": "any"
      },
      {
        "src": "/api/logo",
        "sizes": "512x512",
        "type": "image/png",
        "purpose": "any"
      },
      {
        "src": "/api/logo",
        "sizes": "512x512",
        "type": "image/png",
        "purpose": "maskable"
      }
    ]
  };
  
  res.setHeader('Content-Type', 'application/manifest+json');
  res.json(manifest);
});

app.post("/api/settings", authenticateToken, isAdmin, (req: any, res) => {
  const { site_name, site_logo, site_theme, pdf_design, site_language, company_id: bodyCompanyId } = req.body;
  const { role, company_id: userCompanyId } = req.user;
  
  const targetCompanyId = (role === 'super_admin' && bodyCompanyId) ? bodyCompanyId : userCompanyId;
  
  if (!targetCompanyId) return res.status(400).send("ID de empresa no especificado");

  const existing = db.prepare("SELECT id FROM settings WHERE company_id = ?").get(targetCompanyId);
  if (existing) {
    db.prepare("UPDATE settings SET site_name = ?, site_logo = ?, site_theme = ?, pdf_design = ?, site_language = ? WHERE company_id = ?")
      .run(site_name, site_logo, site_theme, pdf_design, site_language || 'es', targetCompanyId);
  } else {
    db.prepare("INSERT INTO settings (company_id, site_name, site_logo, site_theme, pdf_design, site_language) VALUES (?, ?, ?, ?, ?, ?)")
      .run(targetCompanyId, site_name, site_logo, site_theme, pdf_design, site_language || 'es');
  }
  res.json({ success: true });
});

// --- MANAGEMENT ---
app.delete("/api/products/:id", authenticateToken, isAdmin, (req, res) => {
  const { id } = req.params;
  const { role, company_id } = (req as any).user;
  
  if (role !== 'super_admin') {
    const product: any = db.prepare("SELECT company_id FROM products WHERE id = ?").get(id);
    if (!product || product.company_id !== company_id) {
      return res.status(403).send("No tienes permiso para eliminar este producto.");
    }
  }

  // Soft delete to preserve order history
  db.prepare("UPDATE products SET is_deleted = 1 WHERE id = ?").run(id);
  res.json({ success: true });
});

app.delete("/api/clients/:id", authenticateToken, isAdmin, (req, res) => {
  const { id } = req.params;
  const { role, company_id } = (req as any).user;

  if (role !== 'super_admin') {
    const client: any = db.prepare("SELECT company_id FROM clients WHERE id = ?").get(id);
    if (!client || client.company_id !== company_id) {
      return res.status(403).send("No tienes permiso para eliminar este cliente.");
    }
  }
  
  // Soft delete to preserve order history
  db.transaction(() => {
    db.prepare("UPDATE clients SET is_deleted = 1 WHERE id = ?").run(id);
    db.prepare("UPDATE users SET is_deleted = 1 WHERE client_id = ?").run(id);
  })();
  res.json({ success: true });
});

// --- BULK IMPORT/EXPORT ---
app.post("/api/products/import", authenticateToken, isAdmin, upload.single('file'), (req: any, res) => {
  if (!req.file) return res.status(400).send("No file uploaded");
  const { company_id } = req.user;

  try {
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    const insert = db.prepare(`
      INSERT INTO products (company_id, name, description, price, category, image_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction((products: any[]) => {
      for (const p of products) {
        insert.run(
          company_id,
          p.Nombre || p.name || '',
          p.Descripcion || p.description || '',
          parseFloat(p.Precio || p.price || 0),
          p.Categoria || p.category || 'General',
          p.Imagen || p.image_url || ''
        );
      }
    });

    transaction(data);
    res.json({ success: true, count: data.length });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al procesar el archivo Excel");
  }
});

app.get("/api/products/export", authenticateToken, isAdmin, (req: any, res) => {
  const { role, company_id } = req.user;
  let products;
  if (role === 'super_admin') {
    products = db.prepare("SELECT name as Nombre, description as Descripcion, price as Precio, category as Categoria, image_url as Imagen FROM products WHERE is_deleted = 0").all();
  } else {
    products = db.prepare("SELECT name as Nombre, description as Descripcion, price as Precio, category as Categoria, image_url as Imagen FROM products WHERE company_id = ? AND is_deleted = 0").all(company_id);
  }
  
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(products);
  XLSX.utils.book_append_sheet(wb, ws, "Catalogo");
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  res.setHeader('Content-Disposition', 'attachment; filename="catalogo_completo.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

app.get("/api/clients/:id/export", authenticateToken, isAdmin, (req, res) => {
  const { id } = req.params;
  const products = db.prepare(`
    SELECT p.name as Nombre, p.description as Descripcion, 
           COALESCE(cp.custom_price, p.price) as Precio, 
           p.category as Categoria
    FROM products p
    JOIN client_products cp ON p.id = cp.product_id
    WHERE cp.client_id = ? AND p.is_deleted = 0
  `).all(id);
  
  const client: any = db.prepare("SELECT name FROM clients WHERE id = ?").get(id);
  
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(products);
  XLSX.utils.book_append_sheet(wb, ws, "Catalogo Cliente");
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  res.setHeader('Content-Disposition', `attachment; filename="catalogo_${client?.name || 'cliente'}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// --- USER MANAGEMENT ---
app.get("/api/users", authenticateToken, isAdmin, (req: any, res) => {
  const { role, company_id: userCompanyId } = req.user;
  const filterCompanyId = req.query.company_id;
  let users;
  if (role === 'super_admin') {
    if (filterCompanyId) {
      users = db.prepare(`
        SELECT u.id, u.email, u.name, u.role, u.client_id, u.company_id, c.name as client_name, comp.name as company_name
        FROM users u
        LEFT JOIN clients c ON u.client_id = c.id
        LEFT JOIN companies comp ON u.company_id = comp.id
        WHERE u.company_id = ? AND u.is_deleted = 0
      `).all(filterCompanyId);
    } else {
      users = db.prepare(`
        SELECT u.id, u.email, u.name, u.role, u.client_id, u.company_id, c.name as client_name, comp.name as company_name
        FROM users u
        LEFT JOIN clients c ON u.client_id = c.id
        LEFT JOIN companies comp ON u.company_id = comp.id
        WHERE u.is_deleted = 0
      `).all();
    }
  } else {
    users = db.prepare(`
      SELECT u.id, u.email, u.name, u.role, u.client_id, u.company_id, c.name as client_name
      FROM users u
      LEFT JOIN clients c ON u.client_id = c.id
      WHERE u.company_id = ? AND u.is_deleted = 0
    `).all(userCompanyId);
  }
  res.json(users);
});

app.post("/api/users", authenticateToken, isAdmin, (req: any, res) => {
  const { email, password, name, role, client_id, company_id: target_company_id } = req.body;
  const { role: currentUserRole, company_id: currentUserCompanyId } = req.user;
  
  let finalRole = role;
  if (currentUserRole !== 'super_admin' && role === 'super_admin') {
    finalRole = 'company_admin'; // Downgrade if not super_admin
  }

  const companyId = (currentUserRole === 'super_admin' && target_company_id) ? target_company_id : currentUserCompanyId;
  const hashedPassword = bcrypt.hashSync(password, 10);
  
  try {
    const result = db.prepare("INSERT INTO users (email, password, name, role, client_id, company_id) VALUES (?, ?, ?, ?, ?, ?)")
      .run(email, hashedPassword, name, finalRole, client_id || null, companyId || null);
    res.json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: "El email ya está en uso" });
  }
});

app.delete("/api/users/:id", authenticateToken, isAdmin, (req: any, res) => {
  const { id } = req.params;
  const { id: currentUserId, role, company_id } = req.user;
  
  if (parseInt(id) === currentUserId) {
    return res.status(400).send("No puedes eliminar tu propio usuario.");
  }

  const userToDelete: any = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!userToDelete) return res.status(404).send("Usuario no encontrado");
  
  if (role !== 'super_admin' && userToDelete.company_id !== company_id) {
    return res.status(403).send("No tienes permiso para eliminar este usuario.");
  }

  const adminCount: any = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'super_admin'").get();
  if (userToDelete.role === 'super_admin' && adminCount.count <= 1) {
    return res.status(400).send("No se puede eliminar al único super administrador del sistema.");
  }
  
  db.prepare("UPDATE users SET is_deleted = 1 WHERE id = ?").run(id);
  res.json({ success: true });
});

app.put("/api/users/:id", authenticateToken, isAdmin, (req: any, res) => {
  const { id } = req.params;
  const { name, email, password, role, client_id, company_id: target_company_id } = req.body;
  const { role: currentUserRole, company_id: currentUserCompanyId } = req.user;

  const userToUpdate: any = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!userToUpdate) return res.status(404).send("Usuario no encontrado");

  if (currentUserRole !== 'super_admin' && userToUpdate.company_id !== currentUserCompanyId) {
    return res.status(403).send("No tienes permiso para editar este usuario.");
  }

  // Security checks for company_admin
  let finalRole = role || userToUpdate.role;
  let finalCompanyId = userToUpdate.company_id;
  let finalClientId = client_id !== undefined ? client_id : userToUpdate.client_id;

  if (currentUserRole !== 'super_admin') {
    // Cannot escalate to super_admin
    if (role === 'super_admin') finalRole = userToUpdate.role;
    // Cannot change company
    finalCompanyId = userToUpdate.company_id;
  } else if (target_company_id) {
    finalCompanyId = target_company_id;
  }

  if (password) {
    const hashedPassword = bcrypt.hashSync(password, 10);
    db.prepare("UPDATE users SET name = ?, email = ?, password = ?, role = ?, client_id = ?, company_id = ? WHERE id = ? AND is_deleted = 0")
      .run(name, email, hashedPassword, finalRole, finalClientId || null, finalCompanyId || null, id);
  } else {
    db.prepare("UPDATE users SET name = ?, email = ?, role = ?, client_id = ?, company_id = ? WHERE id = ? AND is_deleted = 0")
      .run(name, email, finalRole, finalClientId || null, finalCompanyId || null, id);
  }
  res.json({ success: true });
});

// --- VITE SETUP ---
async function startServer() {
  initDB();
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = process.env.PORT || 3000;
  app.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});
