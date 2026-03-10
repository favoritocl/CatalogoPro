import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { LogOut, Package, ShoppingCart, ClipboardList, Settings, BarChart3, User as UserIcon, Bell, MessageSquare, X, Download, Smartphone, Share } from 'lucide-react';
import { User, Settings as SiteSettings } from './types';
import { api } from './lib/api';
import Login from './pages/Login';
import Catalog from './pages/Catalog';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import AdminDashboard from './pages/AdminDashboard';
import Configuration from './pages/Configuration';
import Reports from './pages/Reports';
import { motion, AnimatePresence } from 'framer-motion';

function PWAInstall({ platformSettings }: { platformSettings: SiteSettings | null }) {
  const [isStandalone, setIsStandalone] = useState(false);
  const [showDesktopInstructions, setShowDesktopInstructions] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    setIsInIframe(window.self !== window.top);
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isApple = /iphone|ipad|ipod/.test(userAgent);
    const standalone = (window.navigator as any).standalone || window.matchMedia('(display-mode: standalone)').matches;
    
    setIsStandalone(standalone);
    setIsIOS(isApple && !standalone);

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const dismissed = sessionStorage.getItem('install_dismissed');
      if (!dismissed && !standalone) {
        setShowInstallBanner(true);
      }
    };

    const appInstalledHandler = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      setShowInstallBanner(false);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', appInstalledHandler);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', appInstalledHandler);
    };
  }, []);

  const handleInstall = async () => {
    if (isInIframe) {
      window.open(window.location.href, '_blank');
      return;
    }
    if (isIOS) {
      setShowIOSInstructions(true);
      return;
    }
    if (!deferredPrompt) {
      setShowDesktopInstructions(true);
      return;
    }
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        setShowInstallBanner(false);
        setIsStandalone(true);
      }
    } catch (err) {
      console.error("Install prompt error:", err);
      setShowDesktopInstructions(true);
    }
  };

  const dismissInstall = () => {
    setShowInstallBanner(false);
    sessionStorage.setItem('install_dismissed', 'true');
  };

  return (
    <>
      {/* Floating Install Button - Always Visible */}
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ 
          scale: [1, 1.05, 1],
          opacity: 1,
          boxShadow: [
            "0 10px 40px rgba(var(--primary-rgb), 0.3)",
            "0 10px 60px rgba(var(--primary-rgb), 0.6)",
            "0 10px 40px rgba(var(--primary-rgb), 0.3)"
          ]
        }}
        transition={{
          scale: {
            repeat: Infinity,
            duration: 2,
            ease: "easeInOut"
          },
          boxShadow: {
            repeat: Infinity,
            duration: 2,
            ease: "easeInOut"
          }
        }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={handleInstall}
        className="fixed bottom-24 right-6 md:bottom-8 md:right-8 z-[9999] bg-brand text-white px-6 py-4 rounded-full flex items-center gap-3 border-2 border-white/20"
      >
        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
          <img 
            src="/api/logo" 
            alt="Logo" 
            className="w-full h-full object-contain p-1"
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/64/64';
            }}
          />
        </div>
        <span className="font-black text-xs uppercase tracking-widest">
          {isInIframe ? 'Abrir para Instalar' : 'Instalar Aplicación'}
        </span>
      </motion.button>

      {/* PWA Install Banner */}
      <AnimatePresence>
        {showInstallBanner && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[2000] w-full max-w-md px-4"
          >
            <div className="bg-white shadow-2xl rounded-[32px] border border-brand/20 p-5 flex items-center gap-4 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-brand" />
              <div className="w-14 h-14 bg-brand/10 rounded-2xl flex items-center justify-center text-brand shrink-0 overflow-hidden border border-brand/10">
                <img 
                  src="/api/logo" 
                  alt="App Icon" 
                  className="w-full h-full object-contain p-2" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/192/192';
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-black text-neutral-900 leading-tight">Instalar Aplicación</h3>
                <p className="text-[10px] text-neutral-500 font-bold mt-0.5">Accede más rápido desde tu pantalla de inicio</p>
                <div className="flex gap-2 mt-3">
                  <button 
                    onClick={handleInstall}
                    className="bg-brand text-white text-[10px] font-black px-4 py-2 rounded-xl shadow-lg shadow-brand/20 hover:scale-105 transition-transform flex items-center gap-1.5"
                  >
                    <Download size={12} />
                    INSTALAR AHORA
                  </button>
                  <button 
                    onClick={dismissInstall}
                    className="text-[10px] font-black text-neutral-400 px-4 py-2 hover:bg-neutral-50 rounded-xl transition-colors"
                  >
                    MÁS TARDE
                  </button>
                </div>
              </div>
              <button 
                onClick={dismissInstall}
                className="absolute top-4 right-4 p-1 hover:bg-neutral-100 rounded-full text-neutral-400"
              >
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* iOS Install Instructions Modal */}
      <AnimatePresence>
        {showIOSInstructions && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-sm rounded-[40px] p-8 relative overflow-hidden"
            >
              <button 
                onClick={() => setShowIOSInstructions(false)}
                className="absolute top-6 right-6 p-2 hover:bg-neutral-100 rounded-full"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-brand/10 rounded-3xl flex items-center justify-center text-brand mb-6 overflow-hidden">
                  <img 
                    src="/api/logo" 
                    alt="App" 
                    className="w-full h-full object-contain p-3" 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/192/192';
                    }}
                  />
                </div>
                <h2 className="text-xl font-black text-neutral-900 mb-2">Instalar en tu iPhone</h2>
                <p className="text-sm text-neutral-500 font-medium mb-8">Sigue estos pasos para añadir la App a tu pantalla de inicio:</p>
                
                <div className="space-y-6 w-full text-left">
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-black">1</div>
                    <p className="text-xs font-bold text-neutral-700 flex items-center gap-2">
                      Pulsa el botón de compartir <Share size={16} className="text-blue-500" /> en Safari.
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-black">2</div>
                    <p className="text-xs font-bold text-neutral-700">
                      Desliza hacia abajo y selecciona <span className="text-brand">"Añadir a pantalla de inicio"</span>.
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-black">3</div>
                    <p className="text-xs font-bold text-neutral-700">
                      Pulsa <span className="text-brand">"Añadir"</span> en la esquina superior derecha.
                    </p>
                  </div>
                </div>

                <button 
                  onClick={() => setShowIOSInstructions(false)}
                  className="mt-10 w-full py-4 bg-neutral-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-neutral-800 transition-colors"
                >
                  ENTENDIDO
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Install Instructions Modal */}
      <AnimatePresence>
        {showDesktopInstructions && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-sm rounded-[40px] p-8 relative overflow-hidden"
            >
              <button 
                onClick={() => setShowDesktopInstructions(false)}
                className="absolute top-6 right-6 p-2 hover:bg-neutral-100 rounded-full"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-brand/10 rounded-3xl flex items-center justify-center text-brand mb-6 overflow-hidden">
                  <img 
                    src="/api/logo" 
                    alt="App" 
                    className="w-full h-full object-contain p-3" 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/192/192';
                    }}
                  />
                </div>
                <h2 className="text-xl font-black text-neutral-900 mb-2">Instalar Aplicación</h2>
                <p className="text-sm text-neutral-500 font-medium mb-8">Para instalar la aplicación en tu navegador:</p>
                
                {isInIframe ? (
                  <div className="bg-brand/5 p-6 rounded-3xl border border-brand/10 mb-8">
                    <p className="text-xs font-bold text-neutral-700 leading-relaxed">
                      Estás viendo la aplicación en una vista previa. Para poder instalarla, primero debes abrirla en una pestaña nueva.
                    </p>
                    <button 
                      onClick={() => window.open(window.location.href, '_blank')}
                      className="mt-4 w-full py-3 bg-brand text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-brand/20"
                    >
                      ABRIR EN PESTAÑA NUEVA
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6 w-full text-left">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-black">1</div>
                      <p className="text-xs font-bold text-neutral-700">
                        Haz clic en el icono de <span className="text-brand">"Instalar"</span> en la barra de direcciones (si aparece).
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-black">2</div>
                      <p className="text-xs font-bold text-neutral-700">
                        O abre el menú del navegador (tres puntos <span className="font-black">⋮</span>) y selecciona <span className="text-brand">"Instalar Aplicación"</span> o <span className="text-brand">"Guardar y compartir"</span>.
                      </p>
                    </div>
                  </div>
                )}

                <button 
                  onClick={() => setShowDesktopInstructions(false)}
                  className="mt-6 w-full py-4 bg-neutral-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-neutral-800 transition-colors"
                >
                  ENTENDIDO
                </button>

                <div className="mt-8 pt-6 border-t border-neutral-100">
                  <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-3">¿No aparece la opción?</p>
                  <ul className="text-[10px] text-neutral-500 space-y-2 text-left list-disc pl-4 font-medium">
                    <li>Asegúrate de no estar en modo incógnito.</li>
                    <li>Si la desinstalaste hace poco, el navegador puede tardar unos minutos en volver a mostrar el aviso.</li>
                    <li>Prueba a recargar la página o borrar la caché del sitio.</li>
                  </ul>
                  <button 
                    onClick={() => window.location.reload()}
                    className="mt-4 w-full py-2 border border-neutral-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-neutral-400 hover:bg-neutral-50"
                  >
                    FORZAR RECARGA
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function Layout({ user, setUser, settings, platformSettings, selectedCompanyId, setSelectedCompanyId, companies, children }: { 
  user: User, 
  setUser: (u: User | null) => void, 
  settings: SiteSettings | null, 
  platformSettings: SiteSettings | null,
  selectedCompanyId: string,
  setSelectedCompanyId: (id: string) => void,
  companies: any[],
  children: React.ReactNode 
}) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [lastMessage, setLastMessage] = useState<any>(null);
  const [showFloatingChat, setShowFloatingChat] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const menuItems = [
    { to: "/", icon: <Package size={20} />, label: "Catálogo" },
    { to: "/orders", icon: <ClipboardList size={20} />, label: "Mis Pedidos" },
    { to: "/reports", icon: <BarChart3 size={20} />, label: "Reportes" },
  ];

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const messageNotif = notifications.find(n => n.type === 'message');
    if (messageNotif && (!lastMessage || lastMessage.id !== messageNotif.id)) {
      setLastMessage(messageNotif);
      setShowFloatingChat(true);
      // Auto hide floating chat after 10 seconds
      setTimeout(() => setShowFloatingChat(false), 10000);
    }
  }, [notifications]);

  useEffect(() => {
    if (platformSettings?.site_logo) {
      const link: HTMLLinkElement = document.querySelector("link[rel*='icon']") || document.createElement('link');
      link.type = 'image/x-icon';
      link.rel = 'shortcut icon';
      link.href = platformSettings.site_logo;
      document.getElementsByTagName('head')[0].appendChild(link);
    }
  }, [platformSettings]);

  const fetchNotifications = async () => {
    try {
      const data = await api.get('/api/notifications');
      setNotifications(data);
    } catch (err) {
      console.error(err);
    }
  };

  const markAsRead = async (id: number) => {
    try {
      await api.post(`/api/notifications/${id}/read`, {});
      setNotifications(notifications.filter(n => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/api/notifications/read-all', {});
      setNotifications([]);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (showNotifications && notifications.length > 0) {
      markAllAsRead();
    }
  }, [showNotifications]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    navigate('/login');
  };

  return (
    <div className={`min-h-screen bg-neutral-50 flex flex-col md:flex-row theme-${settings?.site_theme || 'emerald'}`}>
      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-neutral-200 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-neutral-50 rounded-xl flex items-center justify-center overflow-hidden border border-neutral-100">
            <img 
              src={settings?.site_logo || "/api/logo"} 
              alt="Logo" 
              className="w-full h-full object-contain p-1.5" 
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/64/64';
              }}
            />
          </div>
          <h1 className="text-sm font-black text-neutral-900 truncate max-w-[150px]">
            {settings?.site_name || 'Catálogo Pro'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-neutral-600 hover:bg-neutral-50 rounded-xl relative"
          >
            <Bell size={20} className={notifications.length > 0 ? 'animate-bell text-brand' : ''} />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            )}
          </button>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 text-neutral-600 hover:bg-neutral-50 rounded-xl"
          >
            {isSidebarOpen ? <X size={24} /> : <Settings size={24} />}
          </button>
        </div>
      </header>

      {/* Sidebar Overlay for Mobile */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-[70] w-72 bg-white border-r border-neutral-200 flex flex-col h-screen transition-transform duration-300 ease-in-out
        md:sticky md:top-0 md:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-6 border-b border-neutral-100 hidden md:flex flex-col items-center text-center gap-3">
          <div className="w-24 h-24 bg-neutral-50 rounded-2xl flex items-center justify-center overflow-hidden shadow-sm border border-neutral-100">
            <img 
              src={settings?.site_logo || "/api/logo"} 
              alt="Logo" 
              className="w-full h-full object-contain p-2" 
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/128/128';
              }}
            />
          </div>
          <h1 className="text-base font-black text-neutral-900 leading-tight">
            {settings?.site_name || 'Catálogo Pro'}
          </h1>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {user.role === 'super_admin' && (
            <div className="mb-6 px-2">
              <label className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em] block mb-2 px-2">
                Empresa Actual
              </label>
              <select 
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="1">Mi Sitio (Plataforma)</option>
                <option value="">Todas las Empresas</option>
                {companies.filter(c => c.id !== 1).map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {menuItems.map((item) => (
            <Link 
              key={item.to}
              to={item.to} 
              onClick={() => setIsSidebarOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-neutral-600 hover:bg-neutral-50 rounded-xl transition-colors font-bold"
            >
              {item.icon}
              {item.label}
            </Link>
          ))}

          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-full flex items-center justify-between px-4 py-3 text-neutral-600 hover:bg-neutral-50 rounded-xl transition-colors font-bold relative"
          >
            <div className="flex items-center gap-3">
              <Bell size={20} className={notifications.length > 0 && !showNotifications ? 'animate-bell text-brand' : ''} />
              Notificaciones
            </div>
            {notifications.length > 0 && !showNotifications && (
              <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                {notifications.length}
              </span>
            )}
          </button>
          
          <AnimatePresence>
            {showNotifications && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute left-full ml-2 top-0 w-80 max-h-[400px] bg-white shadow-2xl rounded-3xl border border-neutral-100 p-4 z-[80] overflow-y-auto hidden md:block"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-black text-xs uppercase tracking-widest text-neutral-400">Notificaciones</h3>
                  <div className="flex items-center gap-2">
                    {notifications.length > 0 && (
                      <button 
                        onClick={markAllAsRead}
                        className="text-[9px] font-black text-brand uppercase tracking-tighter hover:underline"
                      >
                        Marcar todo como leído
                      </button>
                    )}
                    <button onClick={() => setShowNotifications(false)} className="p-1 hover:bg-neutral-50 rounded-full">
                      <X size={16} />
                    </button>
                  </div>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-center py-8 text-neutral-400 text-xs font-bold">No tienes notificaciones</p>
                ) : (
                  <div className="space-y-2">
                    {notifications.map(n => (
                      <div 
                        key={n.id} 
                        onClick={() => {
                          markAsRead(n.id);
                          if (n.type === 'message') navigate(`/orders/${n.related_id}?chat=true`);
                        }}
                        className="p-3 bg-neutral-50 rounded-2xl hover:bg-neutral-100 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center text-brand shrink-0">
                            {n.type === 'message' ? <MessageSquare size={14} /> : <Bell size={14} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-neutral-900 truncate">{n.title}</p>
                            <p className="text-[10px] text-neutral-500 line-clamp-2">{n.content}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          
          {(user.role === 'super_admin' || user.role === 'company_admin') && (
            <>
              <div className="pt-4 pb-2 px-4 text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em]">
                Administración
              </div>
              <Link 
                to="/config" 
                onClick={() => setIsSidebarOpen(false)}
                className="flex items-center gap-3 px-4 py-3 text-neutral-600 hover:bg-neutral-50 rounded-xl transition-colors font-bold"
              >
                <Settings size={20} />
                Configuración
              </Link>
            </>
          )}
        </nav>

        <div className="p-4 border-t border-neutral-100 bg-white">
          <div className="flex items-center gap-3 px-3 py-2 mb-4 bg-neutral-50 rounded-xl">
            <div className="w-8 h-8 rounded-full bg-brand/10 flex items-center justify-center text-brand font-black text-sm shrink-0">
              {user.name ? user.name[0] : 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-neutral-900 truncate leading-none mb-1">{user.name || 'Usuario'}</p>
              <p className="text-[9px] text-neutral-400 font-black uppercase tracking-widest truncate leading-none">{user.role.replace('_', ' ')}</p>
            </div>
          </div>

          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl transition-colors font-bold mb-4"
          >
            <LogOut size={20} />
            Cerrar Sesión
          </button>

          {/* Platform Branding - Always visible at bottom */}
          {platformSettings && (
            <div className="px-6 py-6 border-t border-neutral-100 flex flex-col items-center text-center gap-3 bg-neutral-50/50">
              <div className="w-16 h-16 bg-white rounded-xl flex items-center justify-center overflow-hidden shadow-sm border border-neutral-100">
                {platformSettings.site_logo ? (
                  <img src={platformSettings.site_logo} alt="Platform Logo" className="w-full h-full object-contain p-2" />
                ) : (
                  <Package size={24} className="text-brand" />
                )}
              </div>
              <div>
                <p className="text-[8px] font-black text-neutral-400 uppercase tracking-[0.3em] mb-1">Powered by</p>
                <h1 className="text-sm font-black text-neutral-900 leading-tight">
                  {platformSettings.site_name || 'Catálogo Pro'}
                </h1>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-4 md:p-8 relative pb-24 md:pb-8">
        {children}

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-neutral-200 px-2 py-2 flex items-center justify-around z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
          {menuItems.map((item) => (
            <Link 
              key={item.to}
              to={item.to} 
              className="flex flex-col items-center gap-1 p-2 text-neutral-500 hover:text-brand transition-colors"
            >
              {item.icon}
              <span className="text-[9px] font-black uppercase tracking-tighter">{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* Floating Chat Notification */}
        <AnimatePresence>
          {showFloatingChat && lastMessage && (
            <motion.div
              initial={{ opacity: 0, x: 100, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 100, scale: 0.8 }}
              onClick={() => {
                setShowFloatingChat(false);
                markAsRead(lastMessage.id);
                navigate(`/orders/${lastMessage.related_id}?chat=true`);
              }}
              className="fixed bottom-8 right-8 w-72 bg-white shadow-2xl rounded-3xl border border-neutral-100 p-4 z-[100] cursor-pointer hover:shadow-brand/20 transition-all group"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-brand flex items-center justify-center text-white shrink-0 shadow-lg group-hover:scale-110 transition-transform">
                  <MessageSquare size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] font-black text-brand uppercase tracking-widest">Nuevo Mensaje</p>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowFloatingChat(false);
                      }}
                      className="p-1 hover:bg-neutral-100 rounded-full"
                    >
                      <X size={14} className="text-neutral-400" />
                    </button>
                  </div>
                  <p className="text-xs font-bold text-neutral-900 truncate">{lastMessage.title}</p>
                  <p className="text-[10px] text-neutral-500 line-clamp-2 mt-0.5">{lastMessage.content}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      console.error("Error parsing user from localStorage", e);
      localStorage.removeItem('user');
      return null;
    }
  });
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [platformSettings, setPlatformSettings] = useState<SiteSettings | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [companies, setCompanies] = useState<any[]>([]);

  useEffect(() => {
    fetchPlatformSettings();
  }, []);

  useEffect(() => {
    if (user) {
      fetchSettings();
      if (user.role === 'super_admin') {
        fetchCompanies();
      }
    }
  }, [user, selectedCompanyId]);

  const fetchPlatformSettings = async () => {
    try {
      const platformData = await api.get('/api/platform-settings');
      setPlatformSettings(platformData);
    } catch (err) {
      console.error("Error fetching platform settings", err);
    }
  };

  const fetchCompanies = async () => {
    try {
      const data = await api.get('/api/companies');
      setCompanies(data);
    } catch (err) {
      console.error("Error fetching companies", err);
    }
  };

  const fetchSettings = async () => {
    try {
      const url = selectedCompanyId ? `/api/settings?company_id=${selectedCompanyId}` : '/api/settings';
      const data = await api.get(url);
      setSettings(data);
      
      const platformData = await api.get('/api/platform-settings');
      setPlatformSettings(platformData);
    } catch (err) {
      console.error("Error fetching settings", err);
    }
  };

  if (!user) {
    return (
      <BrowserRouter>
        <PWAInstall platformSettings={platformSettings} />
        <Routes>
          <Route path="/login" element={<Login onLogin={(u) => setUser(u)} platformSettings={platformSettings} />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <PWAInstall platformSettings={platformSettings} />
      <Layout 
        user={user} 
        setUser={setUser} 
        settings={settings} 
        platformSettings={platformSettings}
        selectedCompanyId={selectedCompanyId}
        setSelectedCompanyId={setSelectedCompanyId}
        companies={companies}
      >
        <Routes>
          <Route path="/" element={<Catalog user={user} selectedCompanyId={selectedCompanyId} />} />
          <Route path="/orders" element={<Orders user={user} selectedCompanyId={selectedCompanyId} />} />
          <Route path="/orders/:id" element={<OrderDetail user={user} settings={settings} platformSettings={platformSettings} />} />
          <Route path="/reports" element={<Reports user={user} settings={settings} platformSettings={platformSettings} selectedCompanyId={selectedCompanyId} />} />
          {(user.role === 'super_admin' || user.role === 'company_admin') && (
            <>
              <Route path="/dashboard" element={<AdminDashboard />} />
              <Route path="/config" element={<Configuration user={user} onSettingsUpdate={fetchSettings} selectedCompanyId={selectedCompanyId} />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
