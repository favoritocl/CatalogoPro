import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ClipboardList, ChevronRight, Clock, CheckCircle2, Truck, Package, XCircle, Search, Filter } from 'lucide-react';
import { Order, User } from '../types';
import { api } from '../lib/api';
import { motion } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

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

export default function Orders({ user, selectedCompanyId }: { user: User, selectedCompanyId?: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const navigate = useNavigate();

  useEffect(() => {
    fetchOrders();
  }, [selectedCompanyId]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const url = selectedCompanyId ? `/api/orders?company_id=${selectedCompanyId}` : '/api/orders';
      const data = await api.get(url);
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter(o => {
    const matchesSearch = o.id.toString().includes(search) || (o.client_name?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchesStatus = filterStatus === 'all' || o.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return <div className="flex items-center justify-center h-full text-emerald-600 font-bold animate-pulse">Cargando pedidos...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-bold text-neutral-900">Gestión de Pedidos</h2>
          <p className="text-neutral-500">Historial y seguimiento en tiempo real</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por # o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-neutral-200 rounded-xl w-full md:w-64 focus:ring-1 focus:ring-emerald-500 outline-none transition-all text-sm"
            />
          </div>
          
          <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-xl p-1">
            <Filter size={16} className="ml-2 text-neutral-400" />
            <select 
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-transparent text-sm font-medium text-neutral-600 outline-none pr-2 py-1 cursor-pointer"
            >
              <option value="all">Todos los estados</option>
              {Object.entries(statusConfig).map(([key, config]) => (
                <option key={key} value={key}>{config.label}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-neutral-100 text-neutral-400">
            <ClipboardList size={48} className="mx-auto mb-4 opacity-20" />
            <p>No se encontraron pedidos que coincidan con los filtros.</p>
          </div>
        ) : (
          filteredOrders.map((order, idx) => {
            const config = statusConfig[order.status];
            const StatusIcon = config.icon;
            
            return (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={order.id}
                onClick={() => navigate(`/orders/${order.id}`)}
                className="bg-white p-6 rounded-3xl border border-neutral-100 hover:shadow-lg hover:shadow-neutral-200/40 transition-all cursor-pointer group flex flex-col md:flex-row md:items-center gap-6"
              >
                <div className="flex-1 flex items-center gap-6">
                  <div className="w-14 h-14 bg-neutral-50 rounded-2xl flex items-center justify-center text-neutral-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                    <ClipboardList size={28} />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-lg font-bold text-neutral-900">Pedido #{order.id}</span>
                      <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border", config.color)}>
                        {config.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
                      <span className="font-medium text-neutral-700">{order.client_name}</span>
                      <span className="flex items-center gap-1"><Clock size={14} /> {new Date(order.created_at).toLocaleDateString('es-CL')}</span>
                      {order.guide_number && <span className="flex items-center gap-1 font-mono text-xs bg-neutral-100 px-2 py-0.5 rounded">Guía: {order.guide_number}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-8 border-t md:border-t-0 pt-4 md:pt-0">
                  <div className="text-right">
                    <p className="text-xs text-neutral-400 font-semibold uppercase tracking-wider mb-0.5">Total Neto</p>
                    <p className="text-xl font-bold text-neutral-900">${order.total_net.toLocaleString('es-CL')}</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-neutral-50 flex items-center justify-center text-neutral-300 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                    <ChevronRight size={20} />
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
