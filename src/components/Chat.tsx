import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Image as ImageIcon, FileText, Mic, 
  Phone, Video, X, Loader2, Download, Play, 
  Pause, User as UserIcon, Paperclip, Camera
} from 'lucide-react';
import { api } from '../lib/api';
import { User } from '../types';
import { motion, AnimatePresence } from 'framer-motion';

interface Message {
  id: number;
  order_id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  type: 'text' | 'image' | 'audio' | 'document' | 'call_request';
  file_url?: string;
  created_at: string;
}

export default function Chat({ user, orderId, receiverId, onClose }: { 
  user: User, 
  orderId: number, 
  receiverId?: number,
  onClose?: () => void 
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 5000); // Poll for new messages
    return () => clearInterval(interval);
  }, [orderId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchMessages = async () => {
    try {
      const data = await api.get(`/api/messages/${orderId}`);
      setMessages(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCallRequest = async (type: 'audio' | 'video') => {
    setSending(true);
    try {
      const content = type === 'audio' ? '📞 Solicitud de llamada de voz' : '📹 Solicitud de video llamada';
      const data = await api.post('/api/messages', {
        order_id: orderId,
        content: content,
        type: 'call_request',
        receiver_id: receiverId
      });
      setMessages([...messages, data]);
      alert(`${type === 'audio' ? 'Llamada' : 'Video llamada'} iniciada. Esperando respuesta...`);
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMessage.trim() && !sending) return;

    setSending(true);
    try {
      const data = await api.post('/api/messages', {
        order_id: orderId,
        content: newMessage,
        type: 'text',
        receiver_id: receiverId
      });
      setMessages([...messages, data]);
      setNewMessage('');
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSending(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('order_id', orderId.toString());
    formData.append('type', file.type.startsWith('image/') ? 'image' : 'document');
    if (receiverId) formData.append('receiver_id', receiverId.toString());

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      const data = await response.json();
      setMessages([...messages, data]);
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-neutral-100">
      {/* Header */}
      <div className="p-4 bg-brand text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
            <UserIcon size={20} />
          </div>
          <div>
            <h3 className="font-bold text-sm">Chat del Pedido #{orderId}</h3>
            <p className="text-[10px] opacity-80 uppercase font-black tracking-widest">En línea</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => handleCallRequest('audio')}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            title="Llamada de voz"
          >
            <Phone size={18} />
          </button>
          <button 
            onClick={() => handleCallRequest('video')}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            title="Video llamada"
          >
            <Video size={18} />
          </button>
          {onClose && (
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-neutral-50/50">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="animate-spin text-brand" />
          </div>
        ) : (
          messages.map((msg) => (
            <div 
              key={msg.id}
              className={`flex flex-col ${msg.sender_id === user.id ? 'items-end' : 'items-start'}`}
            >
              <span className="text-[10px] font-bold text-neutral-400 mb-1 px-1">
                {msg.sender_id === user.id ? 'Tú' : msg.sender_name}
              </span>
              <div className={`max-w-[80%] ${msg.sender_id === user.id ? 'bg-brand text-white rounded-2xl rounded-tr-none' : 'bg-white text-neutral-900 rounded-2xl rounded-tl-none shadow-sm border border-neutral-100'} p-3`}>
                {msg.type === 'text' && (
                  <p className="text-sm">{msg.content}</p>
                )}
                {msg.type === 'call_request' && (
                  <div className="flex items-center gap-2 py-1">
                    {msg.content.includes('video') ? <Video size={16} /> : <Phone size={16} />}
                    <p className="text-sm font-bold italic">{msg.content}</p>
                  </div>
                )}
                {msg.type === 'image' && (
                  <div className="space-y-2">
                    <img src={msg.file_url} alt="Shared" className="rounded-xl max-w-full h-auto" />
                    {msg.content && <p className="text-sm">{msg.content}</p>}
                  </div>
                )}
                {msg.type === 'document' && (
                  <a 
                    href={msg.file_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2 bg-black/5 rounded-xl hover:bg-black/10 transition-colors"
                  >
                    <FileText size={20} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate">Documento</p>
                      <p className="text-[10px] opacity-60">Click para ver</p>
                    </div>
                    <Download size={16} />
                  </a>
                )}
                <p className={`text-[9px] mt-1 opacity-60 ${msg.sender_id === user.id ? 'text-right' : 'text-left'}`}>
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-4 bg-white border-t border-neutral-100">
        <div className="flex items-center gap-2 bg-neutral-50 p-2 rounded-2xl border border-neutral-200">
          <button 
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-neutral-400 hover:text-brand transition-colors"
          >
            <Paperclip size={20} />
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload}
            className="hidden" 
          />
          <input 
            type="file" 
            ref={cameraInputRef} 
            onChange={handleFileUpload}
            accept="image/*"
            capture="environment"
            className="hidden" 
          />
          <input 
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Escribe un mensaje..."
            className="flex-1 bg-transparent border-none outline-none text-sm py-2"
          />
          <button 
            type="submit"
            disabled={sending || (!newMessage.trim() && !sending)}
            className="p-2 bg-brand text-white rounded-xl hover:bg-brand-dark transition-colors disabled:opacity-50"
          >
            {sending ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>
        <div className="flex items-center justify-center gap-4 mt-2">
          <button 
            type="button" 
            onClick={() => cameraInputRef.current?.click()}
            className="p-2 text-neutral-400 hover:text-brand transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
          >
            <Camera size={14} /> Cámara
          </button>
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-neutral-400 hover:text-brand transition-colors flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest"
          >
            <ImageIcon size={14} /> Imagen
          </button>
        </div>
      </form>
    </div>
  );
}
