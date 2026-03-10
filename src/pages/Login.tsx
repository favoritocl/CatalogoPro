import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Lock, Mail, Loader2 } from 'lucide-react';
import { User, Settings as SiteSettings } from '../types';
import { api } from '../lib/api';

export default function Login({ onLogin, platformSettings }: { onLogin: (user: User) => void, platformSettings: SiteSettings | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { token, user } = await api.post('/api/auth/login', { email, password });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLogin(user);
      navigate('/');
    } catch (err: any) {
      setError('Credenciales inválidas o error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const [showRecover, setShowRecover] = useState(false);
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverLoading, setRecoverLoading] = useState(false);
  const [recoverMessage, setRecoverMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoverLoading(true);
    setRecoverMessage(null);
    try {
      const response = await api.post('/api/auth/recover-password', { email: recoverEmail });
      setRecoverMessage({ 
        type: 'success', 
        text: response.message || 'Solicitud enviada al administrador' 
      });
      // If we are in dev mode, we might want to stay a bit longer to show the message
      setTimeout(() => setShowRecover(false), 5000);
    } catch (err: any) {
      setRecoverMessage({ 
        type: 'error', 
        text: err.error || 'Error al enviar la solicitud' 
      });
    } finally {
      setRecoverLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-neutral-200/50 p-8 border border-neutral-100">
        {!showRecover ? (
          <>
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-neutral-50 rounded-2xl flex items-center justify-center mx-auto mb-4 overflow-hidden border border-neutral-100 shadow-sm">
                <img 
                  src={platformSettings?.site_logo || "/api/logo"} 
                  alt="Logo" 
                  className="w-full h-full object-contain p-2" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/catalog/128/128';
                  }}
                />
              </div>
              <h2 className="text-2xl font-black text-neutral-900 leading-tight">
                {platformSettings?.site_name || 'Bienvenido'}
              </h2>
              <p className="text-neutral-500 mt-2 font-medium">Ingresa a tu catálogo de productos</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-brand focus:border-transparent transition-all outline-none"
                    placeholder="tu@ejemplo.com"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-neutral-700">Contraseña</label>
                  <button 
                    type="button"
                    onClick={() => setShowRecover(true)}
                    className="text-xs font-bold text-brand hover:text-brand-hover"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-brand focus:border-transparent transition-all outline-none"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand hover:bg-brand-hover text-white font-black text-xs uppercase tracking-widest py-4 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 shadow-lg shadow-brand/20"
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : 'Iniciar Sesión'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-neutral-900">Recuperar Contraseña</h2>
              <p className="text-neutral-500 mt-2">Se enviará una solicitud a tu administrador</p>
            </div>

            <form onSubmit={handleRecover} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
                  <input
                    type="email"
                    required
                    value={recoverEmail}
                    onChange={(e) => setRecoverEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-brand focus:border-transparent transition-all outline-none"
                    placeholder="tu@ejemplo.com"
                  />
                </div>
              </div>

              {recoverMessage && (
                <div className={`p-4 text-sm rounded-xl border ${recoverMessage.type === 'success' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
                  {recoverMessage.text}
                </div>
              )}

              <div className="flex flex-col gap-3">
                <button
                  type="submit"
                  disabled={recoverLoading}
                  className="w-full bg-brand hover:bg-brand-hover text-white font-black text-xs uppercase tracking-widest py-4 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 shadow-lg shadow-brand/20"
                >
                  {recoverLoading ? <Loader2 className="animate-spin" size={20} /> : 'Enviar Solicitud'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRecover(false)}
                  className="w-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 font-semibold py-3 rounded-xl transition-all"
                >
                  Volver al Inicio
                </button>
              </div>
            </form>
          </>
        )}
        
        <div className="mt-8 pt-6 border-t border-neutral-100 text-center">
          <p className="text-xs text-neutral-400">
            Ingresa tus credenciales para continuar
          </p>
        </div>
      </div>
    </div>
  );
}
