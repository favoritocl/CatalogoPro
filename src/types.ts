export interface User {
  id: number;
  email: string;
  name: string;
  role: 'super_admin' | 'company_admin' | 'admin' | 'client';
  client_id?: number;
  company_id?: number;
}

export interface Client {
  id: number;
  name: string;
  email: string;
  address?: string;
  phone?: string;
  logo?: string;
  company_id?: number;
  company_name?: string;
}

export interface Settings {
  id: number;
  site_name: string;
  site_logo?: string;
  site_theme: string;
  pdf_design: string;
  company_id?: number;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url: string;
  images?: string[];
  category: string;
  custom_price?: number;
  company_id?: number;
  company_name?: string;
}

export interface Order {
  id: number;
  client_id: number;
  user_id: number;
  status: 'pending' | 'in_preparation' | 'shipped' | 'delivered' | 'cancelled';
  total_net: number;
  guide_number?: string;
  created_at: string;
  approved_at?: string;
  client_name?: string;
  user_name?: string;
  items?: OrderItem[];
  documents?: OrderDocument[];
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  price: number;
  delivery_date: string;
  product_name?: string;
  image_url?: string;
}

export interface OrderDocument {
  id: number;
  order_id: number;
  file_name: string;
  file_path: string;
  uploaded_at: string;
}
