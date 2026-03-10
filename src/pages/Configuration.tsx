import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Edit2, Trash2, UserPlus, PackagePlus, 
  DollarSign, Image as ImageIcon, Loader2, Sparkles, Wand2,
  CheckCircle2, XCircle, ChevronRight, Save, X, AlertCircle, Settings,
  Shield, Key, Lock, User as UserIcon, FileSpreadsheet, Upload, Filter
} from 'lucide-react';
import { api } from '../lib/api';
import { Client, Product } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import MultiImageUpload from '../components/MultiImageUpload';
import ImageGallery from '../components/ImageGallery';

export default function Configuration({ user, onSettingsUpdate, selectedCompanyId: propSelectedCompanyId }: { user: any, onSettingsUpdate?: () => void, selectedCompanyId?: string }) {
  const [activeTab, setActiveTab] = useState<'clients' | 'products' | 'site' | 'users' | 'profile' | 'companies'>('clients');
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<any>({ 
    site_name: '', 
    site_logo: '', 
    site_theme: 'emerald', 
    pdf_design: 'modern',
    site_language: 'es'
  });
  const [currentCompany, setCurrentCompany] = useState<any>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(propSelectedCompanyId || '');

  useEffect(() => {
    if (propSelectedCompanyId !== undefined) {
      setSelectedCompanyId(propSelectedCompanyId);
    }
  }, [propSelectedCompanyId]);
  
  // Modals
  const [showClientModal, setShowClientModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showGallery, setShowGallery] = useState<string[] | null>(null);

  // Form States
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editingCompany, setEditingCompany] = useState<any | null>(null);
  const [newClient, setNewClient] = useState({ name: '', email: '', address: '', phone: '', logo: '', company_id: '' });
  const [newProduct, setNewProduct] = useState({ name: '', description: '', price: 0, image_url: '', category: '', images: [] as string[], company_id: '' });
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '' });
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '', role: 'company_admin' as 'super_admin' | 'company_admin' | 'client', client_id: '', company_id: '' });
  const [newCompany, setNewCompany] = useState({ name: '', logo: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  
  // Assignment State
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [assignedProducts, setAssignedProducts] = useState<{product_id: number, custom_price: number}[]>([]);
  const [clientUsers, setClientUsers] = useState<any[]>([]);
  
  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [assignmentSearch, setAssignmentSearch] = useState('');

  useEffect(() => {
    fetchData();
    if (user.role === 'company_admin' && user.company_id) {
      api.get(`/api/companies/${user.company_id}`).then(setCurrentCompany).catch(console.error);
    }
  }, [selectedCompanyId]);

  useEffect(() => {
    if (selectedCompanyId) {
      setNewClient(prev => ({ ...prev, company_id: selectedCompanyId }));
      setNewProduct(prev => ({ ...prev, company_id: selectedCompanyId }));
      setNewAdmin(prev => ({ ...prev, company_id: selectedCompanyId }));
    }
  }, [selectedCompanyId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = selectedCompanyId ? `?company_id=${selectedCompanyId}` : '';
      const [cData, pData, sData, uData] = await Promise.all([
        api.get(`/api/clients${params}`),
        api.get(`/api/products${params}`),
        api.get(`/api/settings${params}`),
        api.get(`/api/users${params}`)
      ]);
      setClients(cData);
      setProducts(pData);
      setSettings(sData || { 
        site_name: '', 
        site_logo: '', 
        site_theme: 'emerald', 
        pdf_design: 'modern',
        site_language: 'es'
      });
      setUsers(uData);

      if (user.role === 'super_admin') {
        const compData = await api.get('/api/companies');
        setCompanies(compData);
      }
      
      // Always refresh current company data if available
      if (user.company_id) {
        const companyData = await api.get(`/api/companies/${user.company_id}`);
        setCurrentCompany(companyData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAssignedProducts = async (clientId: number) => {
    try {
      const data = await api.get(`/api/clients/${clientId}/products`);
      setAssignedProducts(data);
    } catch (err) { console.error(err); }
  };

  const fetchClientUsers = async (clientId: number) => {
    try {
      const data = await api.get(`/api/clients/${clientId}/users`);
      setClientUsers(data);
    } catch (err) { console.error(err); }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    try {
      if (editingUser) {
        await api.put(`/api/users/${editingUser.id}`, newUser);
      } else {
        await api.post(`/api/clients/${selectedClient.id}/users`, newUser);
      }
      setShowUserModal(false);
      setEditingUser(null);
      setNewUser({ name: '', email: '', password: '' });
      await fetchClientUsers(selectedClient.id);
    } catch (err: any) { alert(err.error || 'Error al guardar usuario'); }
  };

  const handleDeleteUser = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este usuario?')) return;
    try {
      await api.delete(`/api/users/${id}`);
      fetchData();
      if (selectedClient) fetchClientUsers(selectedClient.id);
    } catch (err) { alert('Error al eliminar usuario'); }
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingClient) {
        await api.put(`/api/clients/${editingClient.id}`, newClient);
      } else {
        await api.post('/api/clients', newClient);
      }
      setShowClientModal(false);
      setEditingClient(null);
      setNewClient({ name: '', email: '', address: '', phone: '', logo: '', company_id: '' });
      await fetchData();
    } catch (err: any) { 
      alert(err.message || 'Error al guardar cliente'); 
    }
  };

  const handleDeleteClient = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este cliente? Todos sus usuarios y asignaciones serán eliminados.')) return;
    try {
      await api.delete(`/api/clients/${id}`);
      fetchData();
    } catch (err: any) { 
      alert(err.message || 'No se puede eliminar el cliente.'); 
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    // Ensure image_url is the first image in the array, or keep existing if array is empty
    const payload = { 
      ...newProduct, 
      image_url: newProduct.images.length > 0 ? newProduct.images[0] : newProduct.image_url 
    };
    try {
      if (editingProduct) {
        await api.put(`/api/products/${editingProduct.id}`, payload);
      } else {
        await api.post('/api/products', payload);
      }
      setShowProductModal(false);
      setEditingProduct(null);
      setNewProduct({ name: '', description: '', price: 0, image_url: '', category: '', images: [], company_id: '' });
      await fetchData();
    } catch (err: any) { 
      alert(err.message || 'Error al guardar producto'); 
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este producto?')) return;
    try {
      await api.delete(`/api/products/${id}`);
      fetchData();
    } catch (err: any) { 
      alert(err.message || 'No se puede eliminar el producto.'); 
    }
  };

  const toggleProductAssignment = async (product: Product, assigned: boolean, customPrice: number) => {
    if (!selectedClient) return;
    try {
      await api.post('/api/products/client-assign', {
        client_id: selectedClient.id,
        product_id: product.id,
        custom_price: customPrice,
        assigned: assigned
      });
      fetchAssignedProducts(selectedClient.id);
    } catch (err) { alert('Error al asignar producto'); }
  };

  const handleAiEdit = async () => {
    const sourceImage = editingProduct?.image_url || newProduct.images[0];
    if (!sourceImage || !aiPrompt) return;
    setAiLoading(true);
    try {
      const { image } = await api.post('/api/ai/edit-image', { image: sourceImage, prompt: aiPrompt });
      setAiResult(image);
    } catch (err) {
      alert('Error en la edición con IA');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiResult = () => {
    if (aiResult) {
      setNewProduct({ ...newProduct, images: [aiResult, ...newProduct.images] });
      setShowAiModal(false);
      setAiResult(null);
      setAiPrompt('');
    }
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        await api.put(`/api/users/${editingUser.id}`, newAdmin);
      } else {
        await api.post('/api/users', newAdmin);
      }
      setShowAdminModal(false);
      setEditingUser(null);
      setNewAdmin({ name: '', email: '', password: '', role: 'company_admin', client_id: '', company_id: '' });
      await fetchData();
    } catch (err: any) { alert(err.message || 'Error al guardar usuario'); }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCompany) {
        await api.put(`/api/companies/${editingCompany.id}`, newCompany);
      } else {
        await api.post('/api/companies', newCompany);
      }
      setShowCompanyModal(false);
      setEditingCompany(null);
      setNewCompany({ name: '', logo: '' });
      await fetchData();
    } catch (err: any) { alert(err.message || 'Error al guardar empresa'); }
  };

  const handleDeleteCompany = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta empresa?')) return;
    try {
      await api.delete(`/api/companies/${id}`);
      fetchData();
    } catch (err: any) { alert(err.message || 'Error al eliminar empresa'); }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      alert('Las contraseñas no coinciden');
      return;
    }
    try {
      await api.post('/api/auth/change-password', passwordForm);
      alert('Contraseña actualizada correctamente');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { alert(err.message || 'Error al cambiar contraseña'); }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/settings', {
        ...settings,
        company_id: selectedCompanyId || undefined
      });
      alert('Configuración guardada correctamente');
      if (onSettingsUpdate) onSettingsUpdate();
    } catch (err: any) { alert(err.message || 'Error al guardar configuración'); }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'client' | 'site' | 'company') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'client') {
          setNewClient({ ...newClient, logo: reader.result as string });
        } else if (type === 'company') {
          setNewCompany({ ...newCompany, logo: reader.result as string });
        } else {
          setSettings({ ...settings, site_logo: reader.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleExportCatalog = async (clientId?: number) => {
    try {
      const url = clientId ? `/api/clients/${clientId}/export` : '/api/products/export';
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = clientId ? `catalogo_cliente_${clientId}.xlsx` : 'catalogo_completo.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Error al exportar catálogo');
    }
  };

  const handleImportProducts = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setLoading(true);
      const response = await fetch('/api/products/import', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: formData
      });
      const result = await response.json();
      if (result.success) {
        alert(`Se importaron ${result.count} productos correctamente.`);
        fetchData();
      }
    } catch (err) {
      alert('Error al importar productos');
    } finally {
      setLoading(false);
    }
  };

  const filteredClients = selectedCompanyId 
    ? clients.filter(c => c.company_id?.toString() === selectedCompanyId)
    : clients;
  const filteredProducts = selectedCompanyId 
    ? products.filter(p => p.company_id?.toString() === selectedCompanyId)
    : products;
  const filteredUsers = selectedCompanyId 
    ? users.filter(u => u.company_id?.toString() === selectedCompanyId)
    : users;

  if (loading) return <div className="flex items-center justify-center h-full text-brand font-bold animate-pulse">Cargando configuración...</div>;

  const headerTitle = user.role === 'super_admin' 
    ? "Administración Global" 
    : `Administración: ${currentCompany?.name || 'Cargando...'}`;

  return (
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h2 className="text-3xl font-bold text-neutral-900">{headerTitle}</h2>
          <p className="text-neutral-500">Gestiona clientes, productos y asignaciones</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex bg-white p-1 border border-neutral-200 rounded-2xl shadow-sm overflow-x-auto">
            {user.role === 'super_admin' && (
              <button 
                onClick={() => setActiveTab('companies')}
                className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'companies' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'text-neutral-500 hover:bg-neutral-50'}`}
              >
                Empresas
              </button>
            )}
            {user.role === 'company_admin' && (
              <button 
                onClick={() => {
                  setActiveTab('companies');
                  setEditingCompany(currentCompany);
                  setNewCompany(currentCompany);
                }}
                className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'companies' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'text-neutral-500 hover:bg-neutral-50'}`}
              >
                Empresa
              </button>
            )}
            <button 
              onClick={() => setActiveTab('clients')}
              className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'clients' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'text-neutral-500 hover:bg-neutral-50'}`}
            >
              Clientes
            </button>
            <button 
              onClick={() => setActiveTab('products')}
              className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'products' ? 'bg-brand text-white shadow-lg shadow-brand/20' : 'text-neutral-500 hover:bg-neutral-50'}`}
            >
              Productos
            </button>
            <button 
              onClick={() => setActiveTab('users')}
              className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'users' ? 'bg-brand text-white shadow-lg shadow-brand/20' : 'text-neutral-500 hover:bg-neutral-50'}`}
            >
              Usuarios
            </button>
            {user.role === 'super_admin' && (
              <button 
                onClick={() => setActiveTab('site')}
                className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'site' ? 'bg-brand text-white shadow-lg shadow-brand/20' : 'text-neutral-500 hover:bg-neutral-50'}`}
              >
                Configuración
              </button>
            )}
            <button 
              onClick={() => setActiveTab('profile')}
              className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${activeTab === 'profile' ? 'bg-brand text-white shadow-lg shadow-brand/20' : 'text-neutral-500 hover:bg-neutral-50'}`}
            >
              Mi Perfil
            </button>
          </div>
        </div>
      </header>

      {activeTab === 'companies' && (user.role === 'super_admin' || user.role === 'company_admin') && (
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold text-neutral-900">
              {user.role === 'super_admin' ? 'Gestión de Empresas' : 'Datos de Mi Empresa'}
            </h3>
            {user.role === 'super_admin' && (
              <button 
                onClick={() => { setEditingCompany(null); setNewCompany({ name: '', logo: '' }); setShowCompanyModal(true); }}
                className="flex items-center gap-2 px-6 py-3 bg-neutral-900 text-white rounded-2xl font-bold hover:bg-neutral-800 transition-all"
              >
                <Plus size={20} />
                Nueva Empresa
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {user.role === 'super_admin' ? (
              companies.map(company => (
                <div key={company.id} className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm hover:shadow-md transition-all group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center text-brand font-bold text-xl overflow-hidden">
                      {company.logo ? (
                        <img src={company.logo} alt={company.name} className="w-full h-full object-contain" />
                      ) : (
                        company.name[0]
                      )}
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => { setEditingCompany(company); setNewCompany(company); setShowCompanyModal(true); }}
                        className="p-2 text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => handleDeleteCompany(company.id)}
                        className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-lg font-bold text-neutral-900 mb-1">{company.name}</h4>
                  <p className="text-xs text-neutral-400">Creada el: {new Date(company.created_at).toLocaleDateString()}</p>
                </div>
              ))
            ) : (
              currentCompany && (
                <div className="bg-white p-8 rounded-[40px] border border-neutral-100 shadow-sm col-span-full max-w-2xl">
                  <div className="flex items-center gap-6 mb-8">
                    <div className="w-24 h-24 bg-brand/10 rounded-3xl flex items-center justify-center text-brand font-bold text-3xl overflow-hidden">
                      {currentCompany.logo ? (
                        <img src={currentCompany.logo} alt={currentCompany.name} className="w-full h-full object-contain" />
                      ) : (
                        currentCompany.name[0]
                      )}
                    </div>
                    <div>
                      <h4 className="text-2xl font-bold text-neutral-900">{currentCompany.name}</h4>
                      <p className="text-neutral-500">ID de Empresa: #{currentCompany.id}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => { setEditingCompany(currentCompany); setNewCompany(currentCompany); setShowCompanyModal(true); }}
                    className="flex items-center gap-2 px-8 py-4 bg-neutral-900 text-white rounded-2xl font-bold hover:bg-neutral-800 transition-all"
                  >
                    <Edit2 size={20} />
                    Editar Datos de Empresa
                  </button>
                </div>
              )
            )}
          </div>
        </section>
      )}

      {activeTab === 'clients' && (
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold text-neutral-900">Listado de Clientes</h3>
            <button 
              onClick={() => { setEditingClient(null); setNewClient({ name: '', email: '', address: '', phone: '', logo: '', company_id: '' }); setShowClientModal(true); }}
              className="flex items-center gap-2 px-6 py-3 bg-neutral-900 text-white rounded-2xl font-bold hover:bg-neutral-800 transition-all"
            >
              <UserPlus size={20} />
              Nuevo Cliente
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClients.map(client => (
              <div key={client.id} className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm hover:shadow-md transition-all group">
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center text-brand font-bold text-xl overflow-hidden">
                    {client.logo ? (
                      <img src={client.logo} alt={client.name} className="w-full h-full object-contain" />
                    ) : (
                      client.name[0]
                    )}
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => { setEditingClient(client); setNewClient({ ...client, company_id: client.company_id?.toString() || '' }); setShowClientModal(true); }}
                      className="p-2 text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => handleDeleteClient(client.id)}
                      className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-start mb-1">
                  <h4 className="text-lg font-bold text-neutral-900">{client.name}</h4>
                  {user.role === 'super_admin' && client.company_name && (
                    <span className="text-[10px] font-bold text-brand uppercase tracking-widest">{client.company_name}</span>
                  )}
                </div>
                <p className="text-sm text-neutral-500 mb-4">{client.email}</p>
                <div className="pt-4 border-t border-neutral-50 flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-neutral-400 font-semibold uppercase tracking-widest">{client.phone || 'Sin teléfono'}</span>
                    <button 
                      onClick={() => handleExportCatalog(client.id)}
                      className="text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-lg"
                      title="Exportar Catálogo Cliente"
                    >
                      <FileSpreadsheet size={16} />
                    </button>
                    <button 
                      onClick={() => { setSelectedClient(client); fetchAssignedProducts(client.id); setShowPriceModal(true); }}
                      className="text-emerald-600 text-sm font-bold flex items-center gap-1 hover:underline"
                    >
                      Asignar Catálogo <ChevronRight size={16} />
                    </button>
                  </div>
                  <button 
                    onClick={() => { setSelectedClient(client); fetchClientUsers(client.id); setShowUserModal(true); }}
                    className="w-full py-2 bg-neutral-50 text-neutral-600 rounded-xl text-xs font-bold hover:bg-neutral-100 transition-all flex items-center justify-center gap-2"
                  >
                    <UserPlus size={14} />
                    Gestionar Usuarios
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'products' && (
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold text-neutral-900">Catálogo General</h3>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 px-6 py-3 bg-white border border-neutral-200 text-neutral-700 rounded-2xl font-bold hover:bg-neutral-50 transition-all cursor-pointer">
                <Upload size={20} />
                Importar Excel
                <input type="file" accept=".xlsx, .xls" className="hidden" onChange={handleImportProducts} />
              </label>
              <button 
                onClick={() => handleExportCatalog()}
                className="flex items-center gap-2 px-6 py-3 bg-white border border-neutral-200 text-neutral-700 rounded-2xl font-bold hover:bg-neutral-50 transition-all"
              >
                <FileSpreadsheet size={20} />
                Exportar Catálogo
              </button>
              <button 
                onClick={() => { setEditingProduct(null); setNewProduct({ name: '', description: '', price: 0, image_url: '', category: '', images: [], company_id: '' }); setShowProductModal(true); }}
                className="flex items-center gap-2 px-6 py-3 bg-neutral-900 text-white rounded-2xl font-bold hover:bg-neutral-800 transition-all"
              >
                <PackagePlus size={20} />
                Nuevo Producto
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map(product => (
              <div key={product.id} className="bg-white rounded-3xl border border-neutral-100 overflow-hidden shadow-sm hover:shadow-md transition-all group">
                <div className="aspect-video bg-neutral-100 relative cursor-pointer" onClick={() => setShowGallery([product.image_url, ...(product.images || [])])}>
                  <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button 
                      onClick={(e) => { e.stopPropagation(); setEditingProduct(product); setShowAiModal(true); }}
                      className="p-3 bg-white text-emerald-600 rounded-2xl hover:scale-110 transition-all shadow-xl"
                      title="Editar con IA"
                    >
                      <Sparkles size={20} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setEditingProduct(product); setNewProduct({ ...product, images: product.images || [], company_id: product.company_id?.toString() || '' }); setShowProductModal(true); }}
                      className="p-3 bg-white text-neutral-600 rounded-2xl hover:scale-110 transition-all shadow-xl"
                    >
                      <Edit2 size={20} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteProduct(product.id); }}
                      className="p-3 bg-white text-red-500 rounded-2xl hover:scale-110 transition-all shadow-xl"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-bold text-neutral-900">{product.name}</h4>
                    {user.role === 'super_admin' && product.company_name && (
                      <span className="text-[10px] font-bold text-brand uppercase tracking-widest">{product.company_name}</span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400 font-semibold uppercase tracking-widest mb-3">{product.category}</p>
                  <p className="text-xl font-bold text-emerald-600">${product.price.toLocaleString('es-CL')}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'users' && (
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xl font-bold text-neutral-900">Gestión de Usuarios y Perfiles</h3>
            <button 
              onClick={() => { setEditingUser(null); setNewAdmin({ name: '', email: '', password: '', role: 'company_admin', client_id: '', company_id: '' }); setShowAdminModal(true); }}
              className="flex items-center gap-2 px-6 py-3 bg-neutral-900 text-white rounded-2xl font-bold hover:bg-neutral-800 transition-all"
            >
              <UserPlus size={20} />
              Nuevo Administrador
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-neutral-100 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-100">
                  <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Nombre</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Email</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Rol</th>
                  {user.role === 'super_admin' && <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Empresa</th>}
                  <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest">Cliente</th>
                  <th className="px-6 py-4 text-xs font-bold text-neutral-400 uppercase tracking-widest text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {filteredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-neutral-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${u.role === 'company_admin' || u.role === 'super_admin' ? 'bg-emerald-100 text-emerald-600' : 'bg-brand/10 text-brand'}`}>
                          {u.name[0]}
                        </div>
                        <span className="font-bold text-neutral-900">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-500">{u.email}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${u.role === 'super_admin' ? 'bg-purple-100 text-purple-600' : u.role === 'company_admin' ? 'bg-emerald-100 text-emerald-600' : 'bg-neutral-100 text-neutral-500'}`}>
                        {u.role === 'super_admin' ? 'Super Admin' : u.role === 'company_admin' ? 'Admin Empresa' : 'Cliente'}
                      </span>
                    </td>
                    {user.role === 'super_admin' && <td className="px-6 py-4 text-sm text-neutral-500">{u.company_name || '-'}</td>}
                    <td className="px-6 py-4 text-sm text-neutral-500">{u.client_name || '-'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => { setEditingUser(u); setNewAdmin({ name: u.name, email: u.email, password: '', role: u.role, client_id: u.client_id?.toString() || '', company_id: u.company_id?.toString() || '' }); setShowAdminModal(true); }}
                          className="p-2 text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => {
                            if (confirm('¿Estás seguro de eliminar este usuario?')) {
                              api.delete(`/api/users/${u.id}`)
                                .then(() => fetchData())
                                .catch(err => alert(err.message || 'Error al eliminar usuario'));
                            }
                          }}
                          className="p-2 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'profile' && (
        <section className="bg-white rounded-[40px] border border-neutral-100 shadow-sm p-10 max-w-2xl mx-auto">
          <div className="flex items-center gap-4 mb-10">
            <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600">
              <Key size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-neutral-900">Mi Perfil y Seguridad</h3>
              <p className="text-neutral-500">Actualiza tu contraseña de acceso</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Contraseña Actual</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-300" size={18} />
                <input 
                  required 
                  type="password"
                  value={passwordForm.currentPassword} 
                  onChange={e => setPasswordForm({...passwordForm, currentPassword: e.target.value})}
                  className="w-full pl-12 pr-5 py-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Nueva Contraseña</label>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-300" size={18} />
                  <input 
                    required 
                    type="password"
                    value={passwordForm.newPassword} 
                    onChange={e => setPasswordForm({...passwordForm, newPassword: e.target.value})}
                    className="w-full pl-12 pr-5 py-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Confirmar Nueva</label>
                <div className="relative">
                  <CheckCircle2 className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-300" size={18} />
                  <input 
                    required 
                    type="password"
                    value={passwordForm.confirmPassword} 
                    onChange={e => setPasswordForm({...passwordForm, confirmPassword: e.target.value})}
                    className="w-full pl-12 pr-5 py-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                </div>
              </div>
            </div>

            <div className="pt-6 flex justify-end">
              <button type="submit" className="px-10 py-4 bg-neutral-900 text-white font-bold rounded-2xl shadow-xl hover:bg-neutral-800 transition-all flex items-center gap-2">
                <Save size={20} />
                Actualizar Contraseña
              </button>
            </div>
          </form>
        </section>
      )}
      {activeTab === 'site' && user.role === 'super_admin' && (
        <section className="bg-white rounded-[40px] border border-neutral-100 shadow-sm p-10 max-w-4xl mx-auto">
          <div className="flex items-center gap-4 mb-10">
            <div className="w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center text-brand">
              <Settings size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-neutral-900">Configuración del Portal</h3>
              <p className="text-neutral-500">Personaliza el nombre, logo y apariencia de tu portal</p>
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Nombre del Sitio</label>
                  <input 
                    required 
                    value={settings.site_name} 
                    onChange={e => setSettings({...settings, site_name: e.target.value})}
                    className="w-full px-5 py-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-brand font-medium"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest">Logo e Icono de App</label>
                    <span className="text-[10px] bg-brand/10 text-brand px-2 py-1 rounded-full font-black uppercase tracking-tighter">PWA Ready</span>
                  </div>
                  <div className="flex flex-col gap-4 p-6 bg-neutral-50 border border-neutral-200 rounded-3xl">
                    <div className="flex items-center gap-6">
                      <div className="w-24 h-24 bg-white rounded-2xl border-2 border-dashed border-neutral-200 flex items-center justify-center overflow-hidden shadow-sm">
                        {settings.site_logo ? (
                          <img src={settings.site_logo} className="w-full h-full object-contain" />
                        ) : (
                          <ImageIcon className="text-neutral-300" size={32} />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
                          Sube una imagen cuadrada (PNG sugerido) para usarla como logo del sitio y como el icono que verán los usuarios al instalar la App en sus dispositivos. 
                          <span className="block mt-1 text-[10px] text-brand font-bold italic">* Los cambios en el icono pueden tardar unos minutos en reflejarse en dispositivos ya instalados.</span>
                        </p>
                        <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-neutral-200 text-neutral-700 rounded-xl text-xs font-bold hover:bg-neutral-50 transition-all cursor-pointer shadow-sm">
                          <Upload size={14} />
                          Cambiar Logo / Icono
                          <input type="file" accept="image/*" onChange={(e) => handleLogoUpload(e, 'site')} className="hidden" />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Diseño de Reporte PDF</label>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { id: 'modern', name: 'Moderno', preview: 'Encabezado sólido, tabla limpia' },
                      { id: 'classic', name: 'Clásico', preview: 'Bordes finos, estilo minimalista' },
                    ].map(d => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSettings({...settings, pdf_design: d.id})}
                        className={`p-4 rounded-2xl border-2 text-left transition-all ${settings.pdf_design === d.id ? 'border-brand bg-brand/5' : 'border-neutral-100'}`}
                      >
                        <p className="font-bold text-sm mb-1">{d.name}</p>
                        <p className="text-[10px] text-neutral-400 leading-tight">{d.preview}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Idioma del Portal</label>
                  <select 
                    value={settings.site_language || 'es'} 
                    onChange={e => setSettings({...settings, site_language: e.target.value})}
                    className="w-full px-5 py-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-brand font-medium"
                  >
                    <option value="es">Español (Predeterminado)</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <div className="space-y-6">
                <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Tema de Color</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'emerald', color: '#10b981', name: 'Esmeralda' },
                    { id: 'indigo', color: '#6366f1', name: 'Índigo' },
                    { id: 'rose', color: '#f43f5e', name: 'Rosa' },
                    { id: 'amber', color: '#f59e0b', name: 'Ámbar' },
                    { id: 'zinc', color: '#18181b', name: 'Zinc' },
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSettings({...settings, site_theme: t.id})}
                      className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${settings.site_theme === t.id ? 'border-brand bg-brand/5' : 'border-neutral-100 hover:border-neutral-200'}`}
                    >
                      <div className="w-8 h-8 rounded-full" style={{ backgroundColor: t.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-10 border-t border-neutral-100 flex justify-end">
              <button type="submit" className="px-10 py-4 bg-brand text-white font-bold rounded-2xl shadow-xl shadow-brand/20 hover:bg-brand-hover transition-all flex items-center gap-2">
                <Save size={20} />
                Guardar Cambios
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showAdminModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAdminModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.form 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={handleSaveAdmin}
              className="relative bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl space-y-6"
            >
              <h3 className="text-2xl font-bold text-neutral-900">{editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Nombre Completo</label>
                  <input required placeholder="Nombre" value={newAdmin.name} onChange={e => setNewAdmin({...newAdmin, name: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Correo Electrónico</label>
                  <input required type="email" placeholder="email@ejemplo.com" value={newAdmin.email} onChange={e => setNewAdmin({...newAdmin, email: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Contraseña</label>
                  <input required={!editingUser} type="password" placeholder={editingUser ? "Dejar en blanco para mantener" : "••••••••"} value={newAdmin.password} onChange={e => setNewAdmin({...newAdmin, password: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Rol del Usuario</label>
                  <select 
                    value={newAdmin.role} 
                    onChange={e => setNewAdmin({...newAdmin, role: e.target.value as any})}
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand"
                  >
                    {user.role === 'super_admin' && <option value="super_admin">Super Administrador</option>}
                    <option value="company_admin">Administrador</option>
                    <option value="client">Usuario de Cliente</option>
                  </select>
                </div>
                {user.role === 'super_admin' ? (
                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Asignar a Empresa</label>
                    <select 
                      required 
                      value={newAdmin.company_id} 
                      onChange={e => setNewAdmin({...newAdmin, company_id: e.target.value})}
                      className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="">Seleccionar Empresa...</option>
                      {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                ) : null}
                {newAdmin.role === 'client' && (
                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Asignar a Cliente</label>
                    <select 
                      required 
                      value={newAdmin.client_id} 
                      onChange={e => setNewAdmin({...newAdmin, client_id: e.target.value})}
                      className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="">Seleccionar Cliente...</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowAdminModal(false)} className="flex-1 py-3 font-bold text-neutral-500 hover:bg-neutral-50 rounded-xl transition-all">Cancelar</button>
                <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">Guardar</button>
              </div>
            </motion.form>
          </div>
        )}

        {showCompanyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCompanyModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.form 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={handleSaveCompany}
              className="relative bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl space-y-6"
            >
              <h3 className="text-2xl font-bold text-neutral-900">{editingCompany ? 'Editar Empresa' : 'Nueva Empresa'}</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-20 h-20 bg-neutral-50 rounded-2xl border-2 border-dashed border-neutral-200 flex items-center justify-center overflow-hidden">
                    {newCompany.logo ? (
                      <img src={newCompany.logo} className="w-full h-full object-contain" />
                    ) : (
                      <ImageIcon className="text-neutral-300" />
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Logo de la Empresa</label>
                    <input type="file" accept="image/*" onChange={(e) => handleLogoUpload(e, 'company')} className="text-xs text-neutral-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand/10 file:text-brand hover:file:bg-brand/20" />
                  </div>
                </div>
                <input required placeholder="Nombre de la Empresa" value={newCompany.name} onChange={e => setNewCompany({...newCompany, name: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowCompanyModal(false)} className="flex-1 py-3 font-bold text-neutral-500 hover:bg-neutral-50 rounded-xl transition-all">Cancelar</button>
                <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">Guardar</button>
              </div>
            </motion.form>
          </div>
        )}

        {showClientModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowClientModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.form 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={handleSaveClient}
              className="relative bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl space-y-6"
            >
              <h3 className="text-2xl font-bold text-neutral-900">{editingClient ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-20 h-20 bg-neutral-50 rounded-2xl border-2 border-dashed border-neutral-200 flex items-center justify-center overflow-hidden">
                    {newClient.logo ? (
                      <img src={newClient.logo} className="w-full h-full object-contain" />
                    ) : (
                      <ImageIcon className="text-neutral-300" />
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Logo del Cliente</label>
                    <input type="file" accept="image/*" onChange={(e) => handleLogoUpload(e, 'client')} className="text-xs text-neutral-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand/10 file:text-brand hover:file:bg-brand/20" />
                  </div>
                </div>
                <input required placeholder="Nombre de la Empresa" value={newClient.name} onChange={e => setNewClient({...newClient, name: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                {user.role === 'super_admin' ? (
                  <select 
                    required 
                    value={newClient.company_id} 
                    onChange={e => setNewClient({...newClient, company_id: e.target.value})} 
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option value="">Seleccionar Empresa</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                ) : null}
                <input required type="email" placeholder="Correo Electrónico" value={newClient.email} onChange={e => setNewClient({...newClient, email: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                <input placeholder="Dirección" value={newClient.address} onChange={e => setNewClient({...newClient, address: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
                <input placeholder="Teléfono" value={newClient.phone} onChange={e => setNewClient({...newClient, phone: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-brand" />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowClientModal(false)} className="flex-1 py-3 font-bold text-neutral-500 hover:bg-neutral-50 rounded-xl transition-all">Cancelar</button>
                <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">Guardar</button>
              </div>
            </motion.form>
          </div>
        )}

        {showProductModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowProductModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.form 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onSubmit={handleSaveProduct}
              className="relative bg-white w-full max-w-2xl rounded-3xl p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-auto"
            >
              <h3 className="text-2xl font-bold text-neutral-900">{editingProduct ? 'Editar Producto' : 'Nuevo Producto'}</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-2">Información Básica</label>
                    <input required placeholder="Nombre del Producto" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 mb-4" />
                    {user.role === 'super_admin' ? (
                      <select 
                        required 
                        value={newProduct.company_id} 
                        onChange={e => setNewProduct({...newProduct, company_id: e.target.value})} 
                        className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 mb-4"
                      >
                        <option value="">Seleccionar Empresa</option>
                        {companies.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    ) : null}
                    <textarea required placeholder="Descripción" value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 h-32 resize-none mb-4" />
                    <div className="grid grid-cols-2 gap-4">
                      <input required type="number" placeholder="Precio Base" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value)})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                      <div className="relative">
                        <input 
                          required 
                          list="categories-list"
                          placeholder="Categoría" 
                          value={newProduct.category} 
                          onChange={e => setNewProduct({...newProduct, category: e.target.value})} 
                          className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" 
                        />
                        <datalist id="categories-list">
                          {Array.from(new Set(products.map(p => p.category))).map(cat => (
                            <option key={cat} value={cat} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="block text-xs font-bold text-neutral-400 uppercase">Imágenes del Producto</label>
                  <MultiImageUpload 
                    images={newProduct.images} 
                    onChange={(imgs) => setNewProduct({ ...newProduct, images: imgs })} 
                  />
                  <p className="text-[10px] text-neutral-400 italic">La primera imagen será la principal del catálogo.</p>
                </div>
              </div>

              <div className="flex gap-4 pt-4 border-t border-neutral-100">
                <button type="button" onClick={() => setShowProductModal(false)} className="flex-1 py-3 font-bold text-neutral-500 hover:bg-neutral-50 rounded-xl transition-all">Cancelar</button>
                <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">Guardar Producto</button>
              </div>
            </motion.form>
          </div>
        )}

        {showPriceModal && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowPriceModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-3xl p-8 shadow-2xl space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-neutral-900">Asignar Catálogo</h3>
                  <p className="text-neutral-500 text-sm">Define qué productos verá {selectedClient.name} y sus precios.</p>
                </div>
                <button onClick={() => { setShowPriceModal(false); setAssignmentSearch(''); }} className="p-2 hover:bg-neutral-50 rounded-xl"><X size={20} /></button>
              </div>

              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                <input 
                  type="text"
                  placeholder="Buscar productos para asignar..."
                  value={assignmentSearch}
                  onChange={(e) => setAssignmentSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-4 max-h-[400px] overflow-auto pr-2">
                {products.filter(p => 
                  p.name.toLowerCase().includes(assignmentSearch.toLowerCase()) || 
                  p.category.toLowerCase().includes(assignmentSearch.toLowerCase())
                ).map(p => {
                  const assignment = assignedProducts.find(ap => ap.product_id === p.id);
                  const isAssigned = !!assignment;
                  
                  return (
                    <div key={p.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${isAssigned ? 'bg-emerald-50 border-emerald-100' : 'bg-neutral-50 border-neutral-100'}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-white overflow-hidden border border-neutral-100">
                          <img src={p.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-neutral-900">{p.name}</p>
                          <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Base: ${p.price.toLocaleString('es-CL')}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-xl px-3 py-1.5">
                          <DollarSign size={14} className="text-neutral-400" />
                          <input 
                            type="number" 
                            defaultValue={assignment?.custom_price || p.price}
                            onBlur={(e) => {
                              if (isAssigned) toggleProductAssignment(p, true, parseFloat(e.target.value));
                            }}
                            className="w-20 bg-transparent text-sm font-bold outline-none"
                          />
                        </div>
                        
                        <button 
                          onClick={() => toggleProductAssignment(p, !isAssigned, p.price)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                            isAssigned ? 'bg-emerald-600 text-white' : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                          }`}
                        >
                          {isAssigned ? 'Asignado' : 'Asignar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}

        {showAiModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAiModal(false)} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[40px] p-10 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center gap-3 mb-8">
                <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600">
                  <Sparkles size={24} />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-neutral-900">Editor de Imágenes IA</h3>
                  <p className="text-neutral-500 text-sm">Usa Gemini 2.5 Flash Image para transformar tus productos</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-10">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Original</h4>
                  <div className="aspect-square rounded-3xl overflow-hidden border border-neutral-100 bg-neutral-50">
                    <img src={editingProduct?.image_url || newProduct.images[0]} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                </div>
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Resultado IA</h4>
                  <div className="aspect-square rounded-3xl overflow-hidden border border-neutral-100 bg-neutral-50 flex items-center justify-center relative">
                    {aiLoading ? (
                      <div className="text-center space-y-3">
                        <Loader2 className="animate-spin text-emerald-600 mx-auto" size={40} />
                        <p className="text-xs font-bold text-neutral-400 animate-pulse">GENERANDO MAGIA...</p>
                      </div>
                    ) : aiResult ? (
                      <img src={aiResult} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="text-center text-neutral-300">
                        <Wand2 size={48} strokeWidth={1} className="mx-auto mb-2" />
                        <p className="text-xs font-medium">Escribe un prompt para comenzar</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="relative">
                  <input 
                    value={aiPrompt}
                    onChange={e => setAiPrompt(e.target.value)}
                    placeholder="Ej: 'Pon un fondo de oficina moderna' o 'Agrega un filtro retro'..."
                    className="w-full pl-6 pr-32 py-5 bg-neutral-50 border border-neutral-200 rounded-3xl outline-none focus:ring-2 focus:ring-emerald-500 text-neutral-700 font-medium"
                  />
                  <button 
                    onClick={handleAiEdit}
                    disabled={aiLoading || !aiPrompt}
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    Generar
                  </button>
                </div>

                <div className="flex gap-4">
                  <button onClick={() => setShowAiModal(false)} className="flex-1 py-4 font-bold text-neutral-500 hover:bg-neutral-50 rounded-2xl transition-all">Cancelar</button>
                  <button 
                    onClick={applyAiResult}
                    disabled={!aiResult}
                    className="flex-1 py-4 bg-neutral-900 text-white font-bold rounded-2xl hover:bg-neutral-800 transition-all disabled:opacity-50"
                  >
                    Aplicar Cambios
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {showUserModal && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowUserModal(false)} className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-3xl p-8 shadow-2xl space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-neutral-900">Usuarios de {selectedClient.name}</h3>
                  <p className="text-neutral-500 text-sm">Gestiona las cuentas de acceso para este cliente.</p>
                </div>
                <button onClick={() => setShowUserModal(false)} className="p-2 hover:bg-neutral-50 rounded-xl"><X size={20} /></button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <form onSubmit={handleSaveUser} className="space-y-4">
                  <h4 className="text-sm font-bold text-neutral-900">{editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}</h4>
                  <input required placeholder="Nombre Completo" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                  <input required type="email" placeholder="Correo Electrónico" value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                  <input 
                    required={!editingUser} 
                    type="password" 
                    placeholder={editingUser ? "Nueva Contraseña (opcional)" : "Contraseña"} 
                    value={newUser.password} 
                    onChange={e => setNewUser({...newUser, password: e.target.value})} 
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" 
                  />
                  <div className="flex gap-2">
                    {editingUser && (
                      <button type="button" onClick={() => { setEditingUser(null); setNewUser({ name: '', email: '', password: '' }); }} className="flex-1 py-3 font-bold text-neutral-500 hover:bg-neutral-50 rounded-xl transition-all">Cancelar</button>
                    )}
                    <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all">
                      {editingUser ? 'Actualizar' : 'Crear Usuario'}
                    </button>
                  </div>
                </form>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-neutral-900">Usuarios Activos</h4>
                  <div className="space-y-2 max-h-[300px] overflow-auto pr-2">
                    {clientUsers.map(u => (
                      <div key={u.id} className="flex items-center justify-between p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-neutral-900 truncate">{u.name}</p>
                          <p className="text-xs text-neutral-400 truncate">{u.email}</p>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => { setEditingUser(u); setNewUser({ name: u.name, email: u.email, password: '' }); }} className="p-1.5 text-neutral-400 hover:text-emerald-600 rounded-lg"><Edit2 size={14} /></button>
                          <button onClick={() => handleDeleteUser(u.id)} className="p-1.5 text-neutral-400 hover:text-red-500 rounded-lg"><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                    {clientUsers.length === 0 && (
                      <p className="text-center text-xs text-neutral-400 py-4">No hay usuarios registrados.</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {showGallery && (
          <ImageGallery images={showGallery} onClose={() => setShowGallery(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}
