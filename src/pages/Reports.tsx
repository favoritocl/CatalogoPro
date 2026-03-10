import React, { useState, useEffect } from 'react';
import { 
  BarChart3, Calendar, Download, Filter, 
  ChevronRight, TrendingUp, Package, DollarSign,
  Loader2, Search, User as UserIcon, FileText,
  FileSpreadsheet, FileDown
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api } from '../lib/api';
import { User, Client, Settings as SiteSettings } from '../types';
import { motion } from 'framer-motion';

interface ReportStats {
  month: string;
  order_count: number;
  total_amount: number;
  delivered_amount: number;
}

interface OrderDetail {
  id: number;
  client_name: string;
  user_name: string;
  created_at: string;
  total_net: number;
  status: string;
  guide_number?: string;
  items?: any[];
}

export default function Reports({ user, settings, platformSettings, selectedCompanyId }: { user: User, settings: SiteSettings | null, platformSettings: SiteSettings | null, selectedCompanyId?: string }) {
  const [stats, setStats] = useState<ReportStats[]>([]);
  const [details, setDetails] = useState<OrderDetail[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [expandedOrders, setExpandedOrders] = useState<number[]>([]);

  const [exportType, setExportType] = useState<'summary' | 'full'>('summary');

  useEffect(() => {
    if (user.role === 'super_admin' || user.role === 'company_admin') {
      fetchClients();
    }
    fetchReports();
  }, [startDate, endDate, selectedClientId, selectedCompanyId]);

  const fetchClients = async () => {
    try {
      const url = selectedCompanyId ? `/api/clients?company_id=${selectedCompanyId}` : '/api/clients';
      const data = await api.get(url);
      setClients(data);
    } catch (err) { console.error(err); }
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (selectedClientId) params.append('client_id', selectedClientId);
      if (selectedCompanyId) params.append('company_id', selectedCompanyId);
      
      const data = await api.get(`/api/reports/stats?${params.toString()}`);
      setStats(data.stats);
      setDetails(data.details);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleOrder = (id: number) => {
    setExpandedOrders(prev => prev.includes(id) ? prev.filter(oid => oid !== id) : [...prev, id]);
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      'pending': 'Pendiente',
      'in_preparation': 'En Preparación',
      'shipped': 'Enviado',
      'delivered': 'Entregado',
      'cancelled': 'Cancelado'
    };
    return labels[status] || status;
  };

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (selectedClientId) params.append('client_id', selectedClientId);
      params.append('type', exportType);

      const response = await fetch(`/api/reports/export?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte_pedidos_${exportType}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Error al exportar');
    }
  };

  const handleExportPDF = async () => {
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
    }

    doc.setTextColor('#333333');
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Reporte de Pedidos', 15, 45);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generado el: ${new Date().toLocaleString('es-CL')}`, 15, 53);

    const tableData = details.map(o => [
      `#${o.id}`,
      new Date(o.created_at).toLocaleDateString('es-CL'),
      o.client_name,
      getStatusLabel(o.status),
      `$${o.total_net.toLocaleString('es-CL')}`
    ]);

    autoTable(doc, {
      startY: 60,
      head: [['ID', 'Fecha', 'Cliente', 'Estado', 'Total']],
      body: tableData,
      headStyles: { fillColor: settings?.pdf_design === 'classic' ? '#333333' : primaryColor },
      theme: settings?.pdf_design === 'classic' ? 'plain' : 'grid',
    });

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

    doc.save(`reporte_pedidos_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const totalAmount = stats.reduce((sum, s) => sum + s.total_amount, 0);
  const totalDelivered = stats.reduce((sum, s) => sum + s.delivered_amount, 0);
  const totalOrders = stats.reduce((sum, s) => sum + s.order_count, 0);

  return (
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h2 className="text-3xl font-bold text-neutral-900">Reportes y Estadísticas</h2>
          <p className="text-neutral-500">Visualiza el rendimiento y detalle de tus pedidos</p>
        </div>

          <div className="flex items-center gap-3">
            <select 
              value={exportType}
              onChange={(e) => setExportType(e.target.value as 'summary' | 'full')}
              className="px-4 py-3 bg-white border border-neutral-200 text-sm font-bold text-neutral-700 rounded-2xl outline-none focus:ring-2 focus:ring-brand shadow-sm"
            >
              <option value="summary">Resumen (Solo Pedido)</option>
              <option value="full">Detallado (Productos)</option>
            </select>
            <div className="flex gap-2">
              <button 
                onClick={handleExport}
                className="flex items-center gap-2 px-6 py-3 bg-brand text-white rounded-2xl font-bold hover:bg-brand-hover transition-all shadow-lg shadow-brand/20"
              >
                <FileSpreadsheet size={20} />
                Excel
              </button>
              <button 
                onClick={handleExportPDF}
                className="flex items-center gap-2 px-6 py-3 bg-white border border-neutral-200 text-neutral-700 rounded-2xl font-bold hover:bg-neutral-50 transition-all shadow-sm"
              >
                <FileDown size={20} />
                PDF
              </button>
            </div>
          </div>
      </header>

      {/* Filters */}
      <div className="bg-white p-6 rounded-[32px] border border-neutral-100 shadow-sm mb-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
          {(user.role === 'super_admin' || user.role === 'company_admin') && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <UserIcon size={14} /> Cliente
              </label>
              <select 
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              >
                <option value="">Todos los clientes</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={14} /> Desde
            </label>
            <input 
              type="date" 
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={14} /> Hasta
            </label>
            <input 
              type="date" 
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
          </div>
          <button 
            onClick={() => { setStartDate(''); setEndDate(''); setSelectedClientId(''); }}
            className="px-6 py-3 text-neutral-500 font-bold hover:bg-neutral-50 rounded-xl transition-all"
          >
            Limpiar Filtros
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-emerald-600 gap-4">
          <Loader2 className="animate-spin" size={48} />
          <p className="font-bold animate-pulse">Generando reporte...</p>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              className="bg-white p-8 rounded-[32px] border border-neutral-100 shadow-sm"
            >
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 mb-4">
                <TrendingUp size={24} />
              </div>
              <p className="text-neutral-500 font-medium mb-1">Total Neto Solicitado</p>
              <h4 className="text-3xl font-black text-neutral-900">${totalAmount.toLocaleString('es-CL')}</h4>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="bg-white p-8 rounded-[32px] border border-neutral-100 shadow-sm"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-4">
                <Package size={24} />
              </div>
              <p className="text-neutral-500 font-medium mb-1">Total Entregado</p>
              <h4 className="text-3xl font-black text-neutral-900">${totalDelivered.toLocaleString('es-CL')}</h4>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="bg-white p-8 rounded-[32px] border border-neutral-100 shadow-sm"
            >
              <div className="w-12 h-12 bg-purple-50 rounded-2xl flex items-center justify-center text-purple-600 mb-4">
                <FileText size={24} />
              </div>
              <p className="text-neutral-500 font-medium mb-1">Cantidad de Pedidos</p>
              <h4 className="text-3xl font-black text-neutral-900">{totalOrders}</h4>
            </motion.div>
          </div>

          {/* Monthly Stats Table */}
          <section className="bg-white rounded-[32px] border border-neutral-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-neutral-50 flex items-center gap-3">
              <BarChart3 className="text-emerald-600" />
              <h3 className="text-xl font-bold text-neutral-900">Resumen Mensual</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50">
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Mes</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-center">Pedidos</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-right">Total Neto</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-right">Total Entregado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {stats.map((s, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-8 py-5 font-bold text-neutral-900">{s.month}</td>
                      <td className="px-8 py-5 text-center font-medium text-neutral-600">{s.order_count}</td>
                      <td className="px-8 py-5 text-right font-bold text-neutral-900">${s.total_amount.toLocaleString('es-CL')}</td>
                      <td className="px-8 py-5 text-right font-bold text-emerald-600">${s.delivered_amount.toLocaleString('es-CL')}</td>
                    </tr>
                  ))}
                  {stats.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-8 py-10 text-center text-neutral-400 italic">No hay datos para el periodo seleccionado</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detailed Orders Table */}
          <section className="bg-white rounded-[32px] border border-neutral-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-neutral-50 flex items-center gap-3">
              <FileText className="text-emerald-600" />
              <h3 className="text-xl font-bold text-neutral-900">Detalle de Pedidos</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50">
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">ID</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Fecha</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Cliente / Usuario</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Guía</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Estado</th>
                    <th className="px-8 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-right">Total</th>
                    <th className="px-8 py-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {details.map((o) => (
                    <React.Fragment key={o.id}>
                      <tr className="hover:bg-neutral-50/50 transition-colors cursor-pointer" onClick={() => toggleOrder(o.id)}>
                        <td className="px-8 py-5 font-bold text-neutral-900">#{o.id}</td>
                        <td className="px-8 py-5 text-sm text-neutral-500">{new Date(o.created_at).toLocaleDateString()}</td>
                        <td className="px-8 py-5">
                          <p className="font-bold text-neutral-900 text-sm">{o.client_name}</p>
                          <p className="text-xs text-neutral-400">{o.user_name}</p>
                        </td>
                        <td className="px-8 py-5 text-sm font-medium text-neutral-600">{o.guide_number || '-'}</td>
                        <td className="px-8 py-5">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                            o.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' :
                            o.status === 'shipped' ? 'bg-blue-100 text-blue-700' :
                            o.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                            'bg-neutral-100 text-neutral-600'
                          }`}>
                            {getStatusLabel(o.status)}
                          </span>
                        </td>
                        <td className="px-8 py-5 text-right font-bold text-neutral-900">${o.total_net.toLocaleString('es-CL')}</td>
                        <td className="px-8 py-5 text-right">
                          <ChevronRight size={16} className={`text-neutral-300 transition-transform ${expandedOrders.includes(o.id) ? 'rotate-90' : ''}`} />
                        </td>
                      </tr>
                      {expandedOrders.includes(o.id) && (
                        <tr className="bg-neutral-50/30">
                          <td colSpan={7} className="px-8 py-6">
                            <div className="bg-white rounded-2xl border border-neutral-100 p-6 shadow-sm">
                              <h5 className="text-xs font-bold text-neutral-400 uppercase tracking-widest mb-4">Productos del Pedido</h5>
                              <div className="space-y-3">
                                {o.items?.map((item: any) => (
                                  <div key={item.id} className="flex justify-between items-center text-sm">
                                    <div className="flex items-center gap-3">
                                      <span className="w-6 h-6 bg-neutral-100 rounded flex items-center justify-center text-[10px] font-bold">{item.quantity}x</span>
                                      <span className="font-medium text-neutral-700">{item.product_name}</span>
                                    </div>
                                    <span className="font-bold text-neutral-900">${(item.quantity * item.price).toLocaleString('es-CL')}</span>
                                  </div>
                                ))}
                                {!o.items?.length && <p className="text-xs text-neutral-400 italic">Cargando detalles...</p>}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                  {details.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-8 py-10 text-center text-neutral-400 italic">No hay pedidos registrados</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
