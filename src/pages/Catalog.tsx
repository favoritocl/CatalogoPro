import React, { useState, useEffect } from 'react';
import { 
  Search, ShoppingCart, Filter, ChevronRight, 
  Minus, Plus, X, CheckCircle2, Package, Info,
  Maximize2, Loader2, Image as ImageIcon
} from 'lucide-react';
import { api } from '../lib/api';
import { Product, User } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import ImageGallery from '../components/ImageGallery';

export default function Catalog({ user, selectedCompanyId }: { user: User, selectedCompanyId?: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [cart, setCart] = useState<{product: Product, quantity: number, delivery_date: string}[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<number | null>(null);
  const [showGallery, setShowGallery] = useState<string[] | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [preQuantity, setPreQuantity] = useState(1);
  const [orderNotes, setOrderNotes] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [globalDeliveryDate, setGlobalDeliveryDate] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

  useEffect(() => {
    fetchProducts();
  }, [selectedCompanyId]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const url = selectedCompanyId ? `/api/products?company_id=${selectedCompanyId}` : '/api/products';
      const data = await api.get(url);
      setProducts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['Todos', ...new Set(products.map(p => p.category))];

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         p.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'Todos' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const addToCart = (product: Product, quantity: number = 1) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prev, { 
        product, 
        quantity, 
        delivery_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] 
      }];
    });
    setSelectedProduct(null);
    setPreQuantity(1);
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const updateDeliveryDate = (productId: number, date: string) => {
    setCart(prev => prev.map(item => item.product.id === productId ? { ...item, delivery_date: date } : item));
  };

  const setAllDeliveryDates = (date: string) => {
    setGlobalDeliveryDate(date);
    setCart(prev => prev.map(item => ({ ...item, delivery_date: date })));
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.product.custom_price || item.product.price) * item.quantity, 0);

  const handlePlaceOrder = async () => {
    try {
      const res = await api.post('/api/orders', {
        items: cart.map(item => ({
          product_id: item.product.id,
          quantity: item.quantity,
          price: item.product.custom_price || item.product.price,
          delivery_date: item.delivery_date
        })),
        total_net: cartTotal,
        notes: orderNotes
      });
      setCart([]);
      setOrderNotes('');
      setOrderSuccess(res.id);
      setTimeout(() => {
        setOrderSuccess(null);
        setShowCart(false);
      }, 5000);
    } catch (err) {
      alert('Error al realizar el pedido');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-emerald-600" size={48} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <header className="mb-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <h2 className="text-3xl md:text-4xl font-bold text-neutral-900 tracking-tight">Catálogo de Productos</h2>
            <p className="text-neutral-500 mt-1">Explora nuestra selección exclusiva para ti</p>
          </div>
          
          <div className="flex items-center justify-center md:justify-end gap-4">
            <div className="flex bg-white border border-neutral-200 rounded-2xl p-1 shadow-sm">
              <button 
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'text-neutral-400 hover:bg-neutral-50'}`}
              >
                <Package size={20} />
              </button>
              <button 
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'list' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'text-neutral-400 hover:bg-neutral-50'}`}
              >
                <Filter size={20} />
              </button>
            </div>

            <button 
              onClick={() => setShowCart(true)}
              className="relative p-4 bg-white border border-neutral-200 rounded-2xl shadow-sm hover:shadow-md transition-all group"
            >
              <ShoppingCart className="text-neutral-700 group-hover:text-emerald-600 transition-colors" />
              {cart.length > 0 && (
                <span className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-600 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg animate-bounce">
                  {cart.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={20} />
            <input 
              type="text" 
              placeholder="Buscar productos..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-white border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all shadow-sm"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-6 py-4 rounded-2xl font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat 
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' 
                  : 'bg-white text-neutral-500 border border-neutral-200 hover:border-emerald-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 md:gap-8" : "space-y-2"}>
        {filteredProducts.map((product, idx) => (
          <motion.div 
            key={product.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={`bg-white rounded-xl md:rounded-[32px] border border-neutral-100 overflow-hidden shadow-sm hover:shadow-xl transition-all group ${viewMode === 'list' ? 'flex items-center gap-2 md:gap-6 p-1.5 md:p-4' : ''}`}
          >
            <div className={`${viewMode === 'list' ? 'w-16 h-16 md:w-32 md:h-32' : 'aspect-square'} bg-neutral-100 relative overflow-hidden cursor-pointer flex-shrink-0`} onClick={() => setSelectedProduct(product)}>
              {product.image_url ? (
                <img 
                  src={product.image_url} 
                  alt={product.name} 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-300">
                  <ImageIcon size={viewMode === 'list' ? 20 : 40} />
                </div>
              )}
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center hidden md:flex">
                <div className="p-4 bg-white/90 backdrop-blur-md rounded-full text-neutral-900 hover:scale-110 transition-all shadow-2xl">
                  <Maximize2 size={24} />
                </div>
              </div>
              <div className="absolute top-1 left-1 md:top-4 md:left-4">
                <span className="px-1.5 py-0.5 md:px-3 md:py-1 bg-white/90 backdrop-blur-md text-[7px] md:text-[10px] font-bold text-neutral-900 rounded-full uppercase tracking-widest border border-white/20">
                  {product.category}
                </span>
              </div>
            </div>
            <div className={`flex-1 ${viewMode === 'list' ? 'flex items-center justify-between gap-2 md:gap-8' : 'p-2 md:p-6'}`}>
              <div className={viewMode === 'list' ? 'flex-1 min-w-0' : ''}>
                <h3 className="text-[10px] md:text-lg font-bold text-neutral-900 mb-0.5 md:mb-1 line-clamp-1 cursor-pointer hover:text-emerald-600" onClick={() => setSelectedProduct(product)}>{product.name}</h3>
                <p className="text-[8px] md:text-sm text-neutral-500 line-clamp-2 mb-1 md:mb-4 h-5 md:h-10">{product.description}</p>
              </div>
              
              <div className={`flex flex-col md:flex-row md:items-center justify-between ${viewMode === 'list' ? 'min-w-[100px] md:min-w-[300px]' : ''}`}>
                <div>
                  <p className="text-xs md:text-xl font-black text-emerald-600">
                    ${(product.custom_price || product.price).toLocaleString('es-CL')}
                  </p>
                  {product.custom_price && (
                    <p className="text-[7px] md:text-[10px] text-neutral-400 line-through font-bold">
                      ${product.price.toLocaleString('es-CL')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 md:gap-2 mt-1 md:mt-0">
                  <div className="flex items-center bg-neutral-50 border border-neutral-200 rounded-lg md:rounded-xl overflow-hidden scale-[0.7] md:scale-90 origin-right">
                    <button 
                      onClick={(e) => { e.stopPropagation(); setPreQuantity(Math.max(1, preQuantity - 1)); }}
                      className="p-1 md:p-1.5 px-1.5 md:px-2 hover:bg-neutral-100 border-r border-neutral-200"
                    >
                      <Minus size={10} />
                    </button>
                    <span className="px-1.5 md:px-3 text-[9px] md:text-xs font-bold">{preQuantity}</span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setPreQuantity(preQuantity + 1); }}
                      className="p-1 md:p-1.5 px-1.5 md:px-2 hover:bg-neutral-100 border-l border-neutral-200"
                    >
                      <Plus size={10} />
                    </button>
                  </div>
                  <button 
                    onClick={() => addToCart(product, preQuantity)}
                    className="p-1 md:p-2.5 bg-neutral-900 text-white rounded-lg md:rounded-xl hover:bg-emerald-600 transition-all shadow-lg"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Cart Sidebar */}
      <AnimatePresence>
        {showCart && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setShowCart(false)}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="relative w-full md:max-w-md bg-white h-full shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-neutral-100 flex items-center justify-between">
                <h3 className="text-2xl font-bold text-neutral-900">Tu Pedido</h3>
                <button onClick={() => setShowCart(false)} className="p-2 hover:bg-neutral-50 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-6">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-400 space-y-4">
                    <Package size={64} strokeWidth={1} />
                    <p className="font-medium">Tu carrito está vacío</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-6">
                      {cart.map(item => (
                        <div key={item.product.id} className="flex gap-4 group bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                          <div className="w-20 h-20 bg-white rounded-2xl overflow-hidden flex-shrink-0 border border-neutral-100">
                            <img src={item.product.image_url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1">
                              <h4 className="font-bold text-neutral-900 truncate">{item.product.name}</h4>
                              <button onClick={() => removeFromCart(item.product.id)} className="text-neutral-400 hover:text-red-500">
                                <X size={16} />
                              </button>
                            </div>
                            <p className="text-sm text-emerald-600 font-bold mb-3">
                              ${(item.product.custom_price || item.product.price).toLocaleString('es-CL')}
                            </p>
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center bg-white border border-neutral-200 rounded-lg overflow-hidden">
                                <button onClick={() => updateQuantity(item.product.id, -1)} className="p-1 px-2 hover:bg-neutral-50 border-r border-neutral-200"><Minus size={14} /></button>
                                <span className="px-3 text-sm font-medium">{item.quantity}</span>
                                <button onClick={() => updateQuantity(item.product.id, 1)} className="p-1 px-2 hover:bg-neutral-50 border-l border-neutral-200"><Plus size={14} /></button>
                              </div>
                              <input 
                                type="date" 
                                value={item.delivery_date}
                                onChange={(e) => updateDeliveryDate(item.product.id, e.target.value)}
                                className="text-xs bg-white border border-neutral-200 rounded-lg p-1 px-2 outline-none focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="pt-6 border-t border-neutral-100 space-y-6">
                      <div>
                        <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Fecha de Entrega (Todos los items)</label>
                        <div className="flex gap-2">
                          <input 
                            type="date" 
                            value={globalDeliveryDate}
                            onChange={(e) => setAllDeliveryDates(e.target.value)}
                            className="flex-1 p-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3">Notas del Pedido</label>
                        <textarea 
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder="Instrucciones especiales, comentarios, etc."
                          className="w-full p-4 bg-neutral-50 border border-neutral-200 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 h-32 resize-none text-sm"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-8 bg-neutral-50 border-t border-neutral-100 space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 font-medium">Total Neto</span>
                    <span className="text-3xl font-black text-neutral-900">${cartTotal.toLocaleString('es-CL')}</span>
                  </div>
                  
                  <button 
                    onClick={handlePlaceOrder}
                    className="w-full py-5 bg-emerald-600 text-white font-bold rounded-2xl shadow-xl shadow-emerald-200 hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
                  >
                    Confirmar Pedido <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Order Success Modal */}
      <AnimatePresence>
        {orderSuccess && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setOrderSuccess(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[40px] p-10 shadow-2xl text-center space-y-6"
            >
              <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center mx-auto text-emerald-600">
                <CheckCircle2 size={40} />
              </div>
              <div>
                <h3 className="text-2xl font-black text-neutral-900">¡Pedido Creado!</h3>
                <p className="text-neutral-500 mt-2">Se ha generado el pedido <span className="font-bold text-emerald-600">#{orderSuccess}</span> con éxito.</p>
              </div>
              <button 
                onClick={() => setOrderSuccess(null)}
                className="w-full py-4 bg-neutral-900 text-white font-bold rounded-2xl hover:bg-emerald-600 transition-all"
              >
                Entendido
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSelectedProduct(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-4xl rounded-[40px] overflow-hidden shadow-2xl flex flex-col md:flex-row max-h-[90vh]"
            >
              <button 
                onClick={() => setSelectedProduct(null)}
                className="absolute top-6 right-6 z-10 p-2 bg-white/90 backdrop-blur-md rounded-full shadow-lg hover:bg-white transition-all"
              >
                <X size={24} />
              </button>

              <div className="w-full md:w-1/2 bg-neutral-100 flex items-center justify-center relative group">
                <img 
                  src={selectedProduct.image_url} 
                  className="w-full h-full object-cover cursor-pointer" 
                  onClick={() => setShowGallery([selectedProduct.image_url, ...(selectedProduct.images || [])])}
                  referrerPolicy="no-referrer"
                />
                <div className="absolute bottom-6 left-6">
                  <button 
                    onClick={() => setShowGallery([selectedProduct.image_url, ...(selectedProduct.images || [])])}
                    className="flex items-center gap-2 px-4 py-2 bg-white/90 backdrop-blur-md rounded-xl text-xs font-bold shadow-lg"
                  >
                    <Maximize2 size={16} /> Ver Galería
                  </button>
                </div>
              </div>

              <div className="w-full md:w-1/2 p-10 flex flex-col">
                <div className="flex-1">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold rounded-full uppercase tracking-widest mb-4 inline-block">
                    {selectedProduct.category}
                  </span>
                  <h3 className="text-3xl font-black text-neutral-900 mb-4">{selectedProduct.name}</h3>
                  <p className="text-neutral-500 leading-relaxed mb-8">{selectedProduct.description}</p>
                  
                  <div className="bg-neutral-50 p-6 rounded-3xl border border-neutral-100 mb-8">
                    <p className="text-xs text-neutral-400 font-bold uppercase tracking-widest mb-1">Precio Unitario</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-black text-emerald-600">
                        ${(selectedProduct.custom_price || selectedProduct.price).toLocaleString('es-CL')}
                      </span>
                      {selectedProduct.custom_price && (
                        <span className="text-sm text-neutral-400 line-through font-bold">
                          ${selectedProduct.price.toLocaleString('es-CL')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                    <span className="text-sm font-bold text-neutral-600">Cantidad</span>
                    <div className="flex items-center bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-sm">
                      <button 
                        onClick={() => setPreQuantity(Math.max(1, preQuantity - 1))}
                        className="p-3 px-5 hover:bg-neutral-50 border-r border-neutral-200 transition-colors"
                      >
                        <Minus size={18} />
                      </button>
                      <span className="px-8 text-lg font-black text-neutral-900">{preQuantity}</span>
                      <button 
                        onClick={() => setPreQuantity(preQuantity + 1)}
                        className="p-3 px-5 hover:bg-neutral-50 border-l border-neutral-200 transition-colors"
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>

                  <button 
                    onClick={() => addToCart(selectedProduct, preQuantity)}
                    className="w-full py-5 bg-neutral-900 text-white font-bold rounded-2xl shadow-xl hover:bg-emerald-600 transition-all flex items-center justify-center gap-3"
                  >
                    <ShoppingCart size={20} />
                    Agregar al Carrito — ${( (selectedProduct.custom_price || selectedProduct.price) * preQuantity ).toLocaleString('es-CL')}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showGallery && (
        <ImageGallery images={showGallery} onClose={() => setShowGallery(null)} />
      )}
    </div>
  );
}
