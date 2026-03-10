import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Clock, CheckCircle2, Truck, Package, XCircle, 
  FileText, Download, Upload, Save, Edit2, Trash2, Loader2,
  AlertCircle, CheckCircle, Bell, User as UserIcon, Info, X, Plus,
  MessageSquare
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Order, OrderItem, OrderDocument, User, Settings as SiteSettings } from '../types';
import { api } from '../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Chat from '../components/Chat';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const statusConfig = {
  pending: { label: 'Pendiente', icon: Clock, color: 'text-amber-600 bg-amber-50 border-amber-100' },
  in_preparation: { label: 'En Preparación', icon: Package, color: 'text-blue-600 bg-blue-50 border-blue-100' },
  shipped: { label: 'Enviado', icon: Truck, color: 'text-indigo-600 bg-indigo-50 border-indigo-100' },
  delivered: { label: 'Entregado', icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
  cancelled: { label: 'Cancelado', icon: XCircle, color: 'text-red-600 bg-red-50 border-red-100' },
};

export default function OrderDetail({ user, settings, platformSettings }: { user: User, settings: SiteSettings | null, platformSettings: SiteSettings | null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modifiedItems, setModifiedItems] = useState<OrderItem[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('');
  const [guideNumber, setGuideNumber] = useState<string>('');
  const [showStatusNotification, setShowStatusNotification] = useState(false);
  const [viewingDocument, setViewingDocument] = useState<OrderDocument | null>(null);
  const [showChat, setShowChat] = useState(false);
  const location = React.useMemo(() => window.location, []);

  useEffect(() => {
    fetchOrder();
    // Check if we should open chat automatically
    const params = new URLSearchParams(window.location.search);
    if (params.get('chat') === 'true') {
      setShowChat(true);
    }
  }, [id]);

  const fetchOrder = async () => {
    try {
      const data = await api.get(`/api/orders/${id}`);
      setOrder(data);
      setModifiedItems(data.items || []);
      setNewStatus(data.status);
      setGuideNumber(data.guide_number || '');
      
      // Fetch products for adding new items
      const productsData = await api.get('/api/products');
      setAllProducts(productsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = async () => {
    if (!order) return;
    const doc = new jsPDF();
    const primaryColor = settings?.site_theme === 'rose' ? '#f43f5e' : 
                        settings?.site_theme === 'indigo' ? '#6366f1' :
                        settings?.site_theme === 'amber' ? '#f59e0b' :
                        settings?.site_theme === 'zinc' ? '#18181b' : '#10b981';
    
    // Helper to load image
    const loadImage = (url: string): Promise<HTMLImageElement> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.src = url;
        img.onload = () => resolve(img);
        img.onerror = reject;
      });
    };

    // Header with Logo
    let logoImg: HTMLImageElement | null = null;
    if (settings?.site_logo) {
      try {
        logoImg = await loadImage(settings.site_logo);
      } catch (e) { console.error('Error loading logo', e); }
    }

    let platformLogoImg: HTMLImageElement | null = null;
    if (platformSettings?.site_logo) {
      try {
        platformLogoImg = await loadImage(platformSettings.site_logo);
      } catch (e) { console.error('Error loading platform logo', e); }
    }

    if (settings?.pdf_design === 'classic') {
      if (logoImg) {
        const ratio = logoImg.width / logoImg.height;
        const width = 15 * ratio;
        doc.addImage(logoImg, 'PNG', 15, 8, width, 15);
        doc.setFontSize(12);
        doc.setTextColor('#000000');
        doc.text(settings?.site_name || 'Catálogo Pro', 15 + width + 5, 18);
      } else {
        doc.setFontSize(12);
        doc.setTextColor('#000000');
        doc.text(settings?.site_name || 'Catálogo Pro', 15, 15);
      }
      doc.setDrawColor(primaryColor);
      doc.setLineWidth(0.5);
      doc.line(15, 25, 195, 25);
      
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text(`PEDIDO #${order.id}`, 15, 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Fecha: ${new Date(order.created_at).toLocaleDateString()}`, 150, 38);
    } else {
      // Modern Design
      doc.setFillColor(primaryColor);
      doc.rect(0, 0, 210, 28, 'F');
      
      if (logoImg) {
        const ratio = logoImg.width / logoImg.height;
        const height = 15;
        const width = height * ratio;
        doc.addImage(logoImg, 'PNG', 15, 6, width, height);
        doc.setTextColor('#ffffff');
        doc.setFontSize(14);
        doc.text(settings?.site_name || 'Catálogo Pro', 15 + width + 5, 16);
      } else {
        doc.setTextColor('#ffffff');
        doc.setFontSize(14);
        doc.text(settings?.site_name || 'Catálogo Pro', 15, 16);
      }

      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text(`PEDIDO #${order.id}`, 150, 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Fecha: ${new Date(order.created_at).toLocaleDateString()}`, 150, 24);
    }

    // Client & User Info
    const startY = settings?.pdf_design === 'classic' ? 55 : 50;
    doc.setTextColor('#333333');
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Información del Pedido', 15, startY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Cliente: ${order.client_name}`, 15, startY + 8);
    doc.text(`Solicitado por: ${order.user_name}`, 15, startY + 14);
    if (order.guide_number) doc.text(`Guía de Envío: ${order.guide_number}`, 15, startY + 20);
    if (order.notes) {
      doc.setFont('helvetica', 'bold');
      doc.text('Notas:', 15, startY + 28);
      doc.setFont('helvetica', 'normal');
      doc.text(order.notes, 15, startY + 34, { maxWidth: 180 });
    }

    // Table with Images
    const tableData = await Promise.all((order.items || []).map(async (item) => {
      let imgData = '';
      let ratio = 1;
      if (item.image_url) {
        try {
          const img = await loadImage(item.image_url);
          ratio = img.width / img.height;
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0);
          imgData = canvas.toDataURL('image/jpeg', 0.5);
        } catch (e) { console.error('Error loading product image', e); }
      }
      return {
        image: imgData,
        ratio: ratio,
        name: item.product_name,
        qty: item.quantity,
        price: `$${item.price.toLocaleString('es-CL')}`,
        subtotal: `$${(item.quantity * item.price).toLocaleString('es-CL')}`
      };
    }));

    autoTable(doc, {
      startY: startY + (order.notes ? 45 : 30),
      head: [['Imagen', 'Producto', 'Cant.', 'Precio Unit.', 'Subtotal']],
      body: tableData.map(d => ['', d.name, d.qty, d.price, d.subtotal]),
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 0) {
          const item = tableData[data.row.index];
          if (item.image) {
            const size = 12;
            const w = item.ratio >= 1 ? size : size * item.ratio;
            const h = item.ratio >= 1 ? size / item.ratio : size;
            const x = data.cell.x + (data.cell.width - w) / 2;
            const y = data.cell.y + (data.cell.height - h) / 2;
            doc.addImage(item.image, 'JPEG', x, y, w, h);
          }
        }
      },
      headStyles: { fillColor: settings?.pdf_design === 'classic' ? '#333333' : primaryColor },
      theme: settings?.pdf_design === 'classic' ? 'plain' : 'grid',
      styles: { minCellHeight: 18, valign: 'middle' }
    });

    // Total
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`TOTAL NETO: $${order.total_net.toLocaleString('es-CL')}`, 130, finalY);

    // Footer with Platform Branding
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor('#999999');
      doc.text(`Página ${i} de ${pageCount}`, 105, 285, { align: 'center' });
      
      if (platformSettings) {
        if (platformLogoImg) {
          doc.addImage(platformLogoImg, 'PNG', 15, 280, 5, 5);
          doc.text(`Powered by ${platformSettings.site_name}`, 22, 284);
        } else {
          doc.text(`Powered by ${platformSettings.site_name}`, 15, 284);
        }
      }
    }

    doc.save(`pedido_${order.id}.pdf`);
  };

  const handleUpdateItem = (itemId: number, field: keyof OrderItem, value: any) => {
    setModifiedItems(prev => prev.map(item => item.id === itemId ? { ...item, [field]: value } : item));
  };

  const handleAddProduct = (product: any) => {
    const existing = modifiedItems.find(item => item.product_id === product.id);
    if (existing) {
      handleUpdateItem(existing.id, 'quantity', existing.quantity + 1);
    } else {
      const newItem: any = {
        id: Math.random() * -1, // Temporary ID
        order_id: Number(id),
        product_id: product.id,
        product_name: product.name,
        image_url: product.image_url,
        quantity: 1,
        price: product.custom_price || product.price,
        delivery_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      };
      setModifiedItems(prev => [...prev, newItem]);
    }
    setShowProductSelector(false);
  };

  const handleSaveChanges = async () => {
    if (user.role === 'client' && order?.status === 'pending') {
      if (!confirm('El pedido se reprogramará por la modificación. ¿Deseas continuar?')) return;
    }
    setSaving(true);
    try {
      await api.patch(`/api/orders/${id}`, {
        status: newStatus !== order?.status ? newStatus : undefined,
        guide_number: guideNumber !== order?.guide_number ? guideNumber : undefined,
        items: modifiedItems
      });
      if (newStatus !== order?.status) {
        setShowStatusNotification(true);
        setTimeout(() => setShowStatusNotification(false), 5000);
      }
      await fetchOrder();
      setEditing(false);
    } catch (err: any) {
      alert(err.message || 'Error al guardar cambios');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!confirm('¿Estás seguro de eliminar este pedido? Esta acción se notificará. Favor contactar al proveedor.')) return;
    try {
      await api.delete(`/api/orders/${id}`);
      navigate('/orders');
    } catch (err: any) {
      alert(err.message || 'Error al eliminar pedido');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await api.upload(`/api/orders/${id}/documents`, file);
      await fetchOrder();
    } catch (err) {
      alert('Error al subir archivo');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full text-emerald-600 font-bold animate-pulse">Cargando detalle...</div>;
  if (!order) return <div className="text-center p-12 text-neutral-500">Pedido no encontrado</div>;

  const config = statusConfig[order.status];
  const StatusIcon = config.icon;

  return (
    <div className="max-w-5xl mx-auto">
      <button 
        onClick={() => navigate('/orders')}
        className="flex items-center gap-2 text-neutral-500 hover:text-neutral-900 mb-6 transition-colors"
      >
        <ArrowLeft size={20} />
        Volver a pedidos
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <AnimatePresence>
          {showStatusNotification && (
            <motion.div 
              initial={{ opacity: 0, y: -100, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] bg-emerald-600 text-white px-8 py-6 rounded-3xl shadow-2xl flex items-center gap-6 border border-emerald-400/30"
            >
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center animate-bounce">
                <Bell size={32} className="fill-white" />
              </div>
              <div>
                <p className="font-black text-2xl">¡Estado Actualizado!</p>
                <p className="text-emerald-100">El pedido ha cambiado a: <span className="font-bold uppercase tracking-widest">{statusConfig[newStatus as keyof typeof statusConfig]?.label}</span></p>
                <p className="text-[10px] text-emerald-200 mt-1 uppercase font-bold tracking-tighter opacity-60 italic">Notificación enviada al cliente</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Left Column: Order Info & Items */}
        <div className="lg:col-span-2 space-y-8">
          <section className="bg-white rounded-3xl p-8 border border-neutral-100 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-2xl font-bold text-neutral-900">Pedido #{order.id}</h2>
                  <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1.5", config.color)}>
                    <StatusIcon size={12} />
                    {config.label}
                  </span>
                </div>
                <p className="text-neutral-400 text-xs flex items-center gap-1.5">
                  <Clock size={14} />
                  Realizado el {new Date(order.created_at).toLocaleString('es-CL')}
                </p>
              </div>

              {!editing && (
                <div className="flex flex-wrap gap-2">
                  <button 
                    onClick={() => setShowChat(true)}
                    className="px-6 py-3 bg-brand text-white rounded-2xl font-semibold hover:bg-brand-dark transition-all flex items-center gap-2 shadow-lg shadow-brand/20"
                  >
                    <MessageSquare size={18} />
                    Chat con la Empresa
                  </button>
                  
                  <button 
                    onClick={downloadPDF}
                    className="px-6 py-3 bg-white border border-neutral-200 text-neutral-700 rounded-2xl font-semibold hover:bg-neutral-50 transition-all flex items-center gap-2"
                  >
                    <Download size={18} />
                    Descargar PDF
                  </button>
                  
                  {(user.role === 'super_admin' || user.role === 'company_admin' || (user.role === 'client' && order.status === 'pending')) && (
                    <>
                      <button 
                        onClick={() => setEditing(true)}
                        className="px-6 py-3 bg-neutral-900 text-white rounded-2xl font-semibold hover:bg-neutral-800 transition-all flex items-center gap-2"
                      >
                        <Edit2 size={18} />
                        {(user.role === 'super_admin' || user.role === 'company_admin') ? 'Gestionar Pedido' : 'Modificar Pedido'}
                      </button>
                      <button 
                        onClick={handleDeleteOrder}
                        className="px-4 py-3 bg-red-50 text-red-600 rounded-2xl font-semibold hover:bg-red-100 transition-all flex items-center gap-2"
                        title="Eliminar Pedido"
                      >
                        <Trash2 size={18} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-4 border-y border-neutral-50 mb-6">
              <div>
                <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2">Información del Cliente</h4>
                <p className="text-base font-bold text-neutral-900">{order.client_name}</p>
                <div className="flex items-center gap-2 text-neutral-400 text-xs mt-0.5">
                  <UserIcon size={12} />
                  Solicitado por: <span className="font-bold text-neutral-600">{order.user_name}</span>
                </div>
              </div>
              <div>
                <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-2">Detalles de Envío</h4>
                {editing && (user.role === 'super_admin' || user.role === 'company_admin') ? (
                  <div className="space-y-2">
                    <input 
                      type="text"
                      value={guideNumber}
                      onChange={(e) => setGuideNumber(e.target.value)}
                      placeholder="Número de Guía"
                      className="w-full px-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <p className="text-[10px] text-neutral-400 italic">Ingresa el número de seguimiento para el cliente.</p>
                  </div>
                ) : (
                  <p className="text-neutral-900 font-medium">
                    {order.guide_number ? (
                      <span className="flex items-center gap-2 font-mono text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg w-fit">
                        <Truck size={16} />
                        Guía: {order.guide_number}
                      </span>
                    ) : (
                      <span className="text-neutral-400 italic">Sin guía asignada aún</span>
                    )}
                  </p>
                )}
              </div>
            </div>

            {order.notes && (
              <div className="mb-8 p-6 bg-amber-50 border border-amber-100 rounded-2xl">
                <h4 className="text-xs font-bold text-amber-600 uppercase tracking-widest mb-2">Notas del Pedido</h4>
                <p className="text-neutral-700 text-sm italic">"{order.notes}"</p>
              </div>
            )}

            <div className="space-y-6">
              <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Productos Solicitados</h4>
              <div className="space-y-4">
                {(editing ? modifiedItems : order.items)?.map((item) => (
                  <div key={item.id} className="flex gap-4 p-4 bg-neutral-50 rounded-2xl border border-neutral-100 group">
                    <div className="w-16 h-16 rounded-xl bg-white overflow-hidden border border-neutral-100 flex-shrink-0">
                      <img src={item.image_url} alt={item.product_name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <h5 className="font-bold text-neutral-900 truncate">{item.product_name}</h5>
                        <p className="text-emerald-600 font-bold">${item.price.toLocaleString('es-CL')}</p>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-neutral-400 font-medium uppercase">Cantidad:</span>
                          {editing ? (
                            <input 
                              type="number"
                              value={item.quantity}
                              onChange={(e) => handleUpdateItem(item.id, 'quantity', parseInt(e.target.value))}
                              className="w-16 px-2 py-1 bg-white border border-neutral-200 rounded-lg text-sm outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          ) : (
                            <span className="text-sm font-bold text-neutral-700">{item.quantity}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-neutral-400 font-medium uppercase">Entrega:</span>
                          {editing && (user.role === 'super_admin' || user.role === 'company_admin') ? (
                            <input 
                              type="date"
                              value={item.delivery_date}
                              onChange={(e) => handleUpdateItem(item.id, 'delivery_date', e.target.value)}
                              className="px-2 py-1 bg-white border border-neutral-200 rounded-lg text-sm outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          ) : (
                            <span className="text-sm font-bold text-neutral-700">{new Date(item.delivery_date).toLocaleDateString('es-CL')}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                
                {editing && (
                  <div className="pt-4">
                    <button 
                      onClick={() => setShowProductSelector(true)}
                      className="w-full py-4 border-2 border-dashed border-neutral-200 rounded-2xl text-neutral-400 hover:text-emerald-600 hover:border-emerald-200 transition-all flex items-center justify-center gap-2 font-bold"
                    >
                      <Plus size={20} />
                      Agregar Producto al Pedido
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 pt-8 border-t border-neutral-100 flex justify-between items-center">
              <span className="text-neutral-500 font-medium">Total Neto del Pedido</span>
              <span className="text-3xl font-bold text-neutral-900">${order.total_net.toLocaleString('es-CL')}</span>
            </div>
          </section>

          {editing && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-emerald-900 text-white rounded-3xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-8"
            >
              <div className="flex-1">
                <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
                  <CheckCircle size={24} />
                  Panel de Gestión
                </h3>
                <p className="text-emerald-100 text-sm">
                  {user.role === 'super_admin' || user.role === 'company_admin' 
                    ? 'Modifica el estado, cantidades o fechas de entrega. El cliente verá estos cambios en tiempo real.'
                    : 'Modifica las cantidades o fechas de entrega de tu pedido pendiente.'}
                </p>
              </div>
              
              <div className="flex flex-wrap items-center gap-4">
                {(user.role === 'super_admin' || user.role === 'company_admin') && (
                  <>
                    <select 
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="bg-emerald-800 border border-emerald-700 text-white px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-400"
                    >
                      {Object.entries(statusConfig).map(([key, config]) => (
                        <option key={key} value={key} className="text-neutral-900">{config.label}</option>
                      ))}
                    </select>

                    {newStatus === 'shipped' && (
                      <div className="flex items-center gap-2 bg-emerald-800 border border-emerald-700 rounded-xl px-4 py-3">
                        <Truck size={18} className="text-emerald-300" />
                        <input 
                          type="text"
                          placeholder="N° de Guía"
                          value={guideNumber}
                          onChange={(e) => setGuideNumber(e.target.value)}
                          className="bg-transparent text-white outline-none placeholder:text-emerald-300/50 w-32"
                        />
                      </div>
                    )}
                  </>
                )}
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => { setEditing(false); fetchOrder(); }}
                    className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-xl font-semibold transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="px-8 py-3 bg-white text-emerald-900 rounded-xl font-bold hover:bg-emerald-50 transition-all flex items-center gap-2 disabled:opacity-70"
                  >
                    {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    Guardar Cambios
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Right Column: Documents & Tracking */}
        <div className="space-y-8">
          <section className="bg-white rounded-3xl p-8 border border-neutral-100 shadow-sm">
            <h3 className="text-xl font-bold text-neutral-900 mb-6 flex items-center gap-2">
              <FileText className="text-emerald-600" />
              Documentación
            </h3>
            
            <div className="space-y-4 mb-8">
              {order.documents?.length === 0 ? (
                <div className="text-center py-8 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200 text-neutral-400 text-sm">
                  No hay documentos adjuntos
                </div>
              ) : (
                order.documents?.map(doc => (
                  <div key={doc.id} className="flex items-center justify-between p-4 bg-neutral-50 rounded-2xl border border-neutral-100 group">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 bg-white rounded-lg text-emerald-600">
                        <FileText size={20} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-neutral-900 truncate">{doc.file_name}</p>
                        <p className="text-[10px] text-neutral-400 uppercase font-semibold">{new Date(doc.uploaded_at).toLocaleDateString('es-CL')}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setViewingDocument(doc)}
                        className="p-2 text-neutral-400 hover:text-emerald-600 hover:bg-white rounded-xl transition-all"
                        title="Ver"
                      >
                        <Info size={20} />
                      </button>
                      <a 
                        href={`/api/documents/${doc.id}`}
                        className="p-2 text-neutral-400 hover:text-emerald-600 hover:bg-white rounded-xl transition-all"
                        title="Descargar"
                      >
                        <Download size={20} />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>

            {(user.role === 'super_admin' || user.role === 'company_admin') && (
              <label className="w-full flex flex-col items-center justify-center gap-3 p-6 border-2 border-dashed border-neutral-200 rounded-3xl hover:border-emerald-500 hover:bg-emerald-50 transition-all cursor-pointer group">
                <div className="w-12 h-12 bg-neutral-50 rounded-2xl flex items-center justify-center text-neutral-400 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-colors">
                  {uploading ? <Loader2 className="animate-spin" /> : <Upload size={24} />}
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-neutral-700">Subir Guía o Respaldo</p>
                  <p className="text-xs text-neutral-400">PDF, JPG o PNG hasta 10MB</p>
                </div>
                <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            )}
          </section>

          <section className="bg-white rounded-3xl p-8 border border-neutral-100 shadow-sm">
            <h3 className="text-xl font-bold text-neutral-900 mb-6 flex items-center gap-2">
              <Truck className="text-emerald-600" />
              Seguimiento
            </h3>
            
            <div className="relative space-y-8 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-100">
              {[
                { key: 'pending', label: 'Pedido Realizado', date: order.created_at },
                { key: 'in_preparation', label: 'Aprobado y en Preparación', date: order.approved_at },
                { key: 'shipped', label: 'Enviado a Destino', date: null },
                { key: 'delivered', label: 'Entregado', date: null },
              ].map((step, idx) => {
                const isCompleted = order.status === step.key || 
                  (order.status === 'delivered') ||
                  (order.status === 'shipped' && (step.key === 'pending' || step.key === 'in_preparation')) ||
                  (order.status === 'in_preparation' && step.key === 'pending');
                const isCurrent = order.status === step.key;
                
                return (
                  <div key={step.key} className="relative flex gap-6">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center z-10 border-4 border-white transition-all",
                      isCompleted ? "bg-emerald-600 text-white shadow-lg shadow-emerald-200" : "bg-neutral-100 text-neutral-400"
                    )}>
                      {isCompleted ? <CheckCircle2 size={20} /> : <div className="w-2 h-2 rounded-full bg-current" />}
                    </div>
                    <div>
                      <p className={cn("font-bold text-sm", isCompleted ? "text-neutral-900" : "text-neutral-400")}>
                        {step.label}
                      </p>
                      {step.date && (
                        <p className="text-[10px] text-neutral-400 font-semibold uppercase mt-0.5">
                          {new Date(step.date).toLocaleString('es-CL')}
                        </p>
                      )}
                      {isCurrent && (
                        <span className="inline-block mt-2 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded uppercase tracking-wider">
                          Estado Actual
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
      {/* Document Viewer Modal */}
      <AnimatePresence>
        {viewingDocument && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setViewingDocument(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-6xl rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[95vh] max-h-[95vh]"
            >
              <div className="p-6 border-b border-neutral-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-neutral-900">{viewingDocument.file_name}</h3>
                <button onClick={() => setViewingDocument(null)} className="p-2 hover:bg-neutral-50 rounded-xl">
                  <X size={24} />
                </button>
              </div>
              <div className="flex-1 overflow-auto bg-neutral-100 p-4 flex flex-col items-center justify-center">
                {viewingDocument.file_name.toLowerCase().match(/\.(jpg|jpeg|png|gif)$/) ? (
                  <img 
                    src={`/api/documents/${viewingDocument.id}?token=${localStorage.getItem('token')}`} 
                    className="max-w-full max-h-full object-contain shadow-lg" 
                    referrerPolicy="no-referrer"
                  />
                ) : viewingDocument.file_name.toLowerCase().endsWith('.pdf') ? (
                  <div className="w-full h-full flex flex-col">
                    <iframe 
                      src={`/api/documents/${viewingDocument.id}?token=${localStorage.getItem('token')}`} 
                      className="w-full flex-1 border-0 rounded-lg shadow-inner"
                      title="PDF Viewer"
                    />
                    <div className="mt-4 flex justify-center">
                      <a 
                        href={`/api/documents/${viewingDocument.id}?token=${localStorage.getItem('token')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-emerald-600 hover:text-emerald-700 font-bold bg-white px-4 py-2 rounded-xl shadow-sm transition-all"
                      >
                        <Download size={18} />
                        Abrir en nueva pestaña si no carga
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-12 bg-white rounded-3xl shadow-sm">
                    <FileText size={64} className="mx-auto text-neutral-300 mb-4" />
                    <p className="text-neutral-500 mb-6">Este tipo de archivo no se puede previsualizar directamente.</p>
                    <a 
                      href={`/api/documents/${viewingDocument.id}?token=${localStorage.getItem('token')}`}
                      className="px-8 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all inline-flex items-center gap-2"
                    >
                      <Download size={20} /> Descargar para ver
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* Chat Modal */}
      <AnimatePresence>
        {showChat && (
          <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-end p-4 pointer-events-none">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowChat(false)}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm pointer-events-auto"
            />
            <motion.div 
              initial={{ x: 400, opacity: 0 }} 
              animate={{ x: 0, opacity: 1 }} 
              exit={{ x: 400, opacity: 0 }}
              className="relative w-full max-w-md h-[80vh] sm:h-[600px] pointer-events-auto"
            >
              <Chat 
                user={user} 
                orderId={Number(id)} 
                onClose={() => setShowChat(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Selector Modal */}
      <AnimatePresence>
        {showProductSelector && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowProductSelector(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[32px] overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="p-6 border-b border-neutral-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-neutral-900">Seleccionar Producto</h3>
                <button onClick={() => setShowProductSelector(false)} className="p-2 hover:bg-neutral-50 rounded-xl">
                  <X size={24} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {allProducts.map(product => (
                  <div 
                    key={product.id} 
                    onClick={() => handleAddProduct(product)}
                    className="flex items-center gap-4 p-4 hover:bg-neutral-50 rounded-2xl cursor-pointer border border-transparent hover:border-neutral-100 transition-all group"
                  >
                    <div className="w-16 h-16 bg-neutral-100 rounded-xl overflow-hidden flex-shrink-0">
                      <img src={product.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-neutral-900 group-hover:text-emerald-600 transition-colors">{product.name}</h4>
                      <p className="text-sm text-neutral-500 line-clamp-1">{product.description}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-emerald-600">${(product.custom_price || product.price).toLocaleString('es-CL')}</p>
                      <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">{product.category}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
