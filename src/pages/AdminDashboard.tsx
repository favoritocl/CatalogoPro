import { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { 
  Download, Filter, Calendar, TrendingUp, Package, 
  Users, DollarSign, FileSpreadsheet, Loader2, ArrowUpRight
} from 'lucide-react';
import { api } from '../lib/api';
import { motion } from 'framer-motion';

const COLORS = ['#10b981', '#3b82f6', '#6366f1', '#f59e0b', '#ef4444'];

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchStats();
  }, [startDate, endDate]);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/api/reports/delivered?start_date=${startDate}&end_date=${endDate}`);
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await fetch('/api/reports/export', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reporte_pedidos.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Error al exportar');
    } finally {
      setExporting(false);
    }
  };

  // Mock data for charts (in a real app, this would come from the backend)
  const chartData = [
    { name: 'Ene', total: 4000 },
    { name: 'Feb', total: 3000 },
    { name: 'Mar', total: 2000 },
    { name: 'Abr', total: 2780 },
    { name: 'May', total: 1890 },
    { name: 'Jun', total: 2390 },
  ];

  const pieData = [
    { name: 'Entregados', value: 400 },
    { name: 'Pendientes', value: 300 },
    { name: 'En Preparación', value: 300 },
    { name: 'Enviados', value: 200 },
  ];

  const totalRevenue = stats.reduce((sum, o) => sum + o.total_net, 0);

  return (
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h2 className="text-3xl font-bold text-neutral-900">Panel de Reportes</h2>
          <p className="text-neutral-500">Análisis detallado de ventas y operaciones</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-2xl p-2 px-4 shadow-sm">
            <Calendar size={18} className="text-neutral-400" />
            <div className="flex items-center gap-2 text-sm font-medium">
              <input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent outline-none cursor-pointer"
              />
              <span className="text-neutral-300">|</span>
              <input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent outline-none cursor-pointer"
              />
            </div>
          </div>

          <button 
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-emerald-200 disabled:opacity-70"
          >
            {exporting ? <Loader2 className="animate-spin" size={20} /> : <FileSpreadsheet size={20} />}
            Exportar Excel
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {[
          { label: 'Ingresos Totales', value: `$${totalRevenue.toLocaleString('es-CL')}`, icon: DollarSign, color: 'text-emerald-600 bg-emerald-50', trend: '+12.5%' },
          { label: 'Pedidos Entregados', value: stats.length, icon: Package, color: 'text-blue-600 bg-blue-50', trend: '+5.2%' },
          { label: 'Clientes Activos', value: '24', icon: Users, color: 'text-indigo-600 bg-indigo-50', trend: '+2.1%' },
          { label: 'Tasa de Conversión', value: '68%', icon: TrendingUp, color: 'text-amber-600 bg-amber-50', trend: '+0.8%' },
        ].map((card, idx) => (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            key={card.label}
            className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex justify-between items-start mb-4">
              <div className={`p-3 rounded-2xl ${card.color}`}>
                <card.icon size={24} />
              </div>
              <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                <ArrowUpRight size={14} />
                {card.trend}
              </span>
            </div>
            <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-widest mb-1">{card.label}</h4>
            <p className="text-2xl font-bold text-neutral-900">{card.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        {/* Main Chart */}
        <section className="lg:col-span-2 bg-white p-8 rounded-3xl border border-neutral-100 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <TrendingUp className="text-emerald-600" />
              Rendimiento Mensual
            </h3>
            <select className="bg-neutral-50 border border-neutral-200 text-sm font-medium px-4 py-2 rounded-xl outline-none">
              <option>Últimos 6 meses</option>
              <option>Este año</option>
            </select>
          </div>
          
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} dx={-10} />
                <Tooltip 
                  cursor={{ fill: '#f9fafb' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="total" fill="#10b981" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Distribution Chart */}
        <section className="bg-white p-8 rounded-3xl border border-neutral-100 shadow-sm">
          <h3 className="text-xl font-bold text-neutral-900 mb-8 flex items-center gap-2">
            <Package className="text-emerald-600" />
            Distribución de Pedidos
          </h3>
          
          <div className="h-64 w-full mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3">
            {pieData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="text-neutral-600 font-medium">{item.name}</span>
                </div>
                <span className="text-neutral-900 font-bold">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Detailed Table */}
      <section className="bg-white rounded-3xl border border-neutral-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-neutral-50 flex items-center justify-between">
          <h3 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <FileSpreadsheet className="text-emerald-600" />
            Detalle de Entregas
          </h3>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-neutral-50 text-neutral-400 text-[10px] font-bold uppercase tracking-widest">
                <th className="px-8 py-4">Pedido #</th>
                <th className="px-8 py-4">Cliente</th>
                <th className="px-8 py-4">N° Guía</th>
                <th className="px-8 py-4">Fecha</th>
                <th className="px-8 py-4 text-right">Valor Neto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50">
              {stats.map((order) => (
                <tr key={order.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-8 py-4 font-bold text-neutral-900">#{order.id}</td>
                  <td className="px-8 py-4 text-neutral-600 font-medium">{order.client_name}</td>
                  <td className="px-8 py-4">
                    <span className="font-mono text-xs bg-neutral-100 px-2 py-1 rounded text-neutral-700">
                      {order.guide_number || 'S/G'}
                    </span>
                  </td>
                  <td className="px-8 py-4 text-neutral-500 text-sm">
                    {new Date(order.created_at).toLocaleDateString('es-CL')}
                  </td>
                  <td className="px-8 py-4 text-right font-bold text-emerald-600">
                    ${order.total_net.toLocaleString('es-CL')}
                  </td>
                </tr>
              ))}
              {stats.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-8 py-12 text-center text-neutral-400 italic">
                    No hay datos para mostrar en este rango de fechas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
