import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MoreVertical, Paperclip, Send, Check, CheckCheck, User, Phone, Mail, FileText, Smile, Camera, Mic, Ban, Trash2, CheckCircle, MessageCircle, Plus, Settings, LogOut, ChevronDown, Zap, Bot, X, RefreshCw } from 'lucide-react';

export default function ChatWhatsAppView() {
  const navigate = useNavigate();
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [mensagem, setMensagem] = useState('');
  
  const [contatos, setContatos] = useState<any[]>([]);
  const [mensagens, setMensagens] = useState<any[]>([]);

  let usuarioNome = 'Atendimento';
  try { usuarioNome = JSON.parse(localStorage.getItem('user') || '{}').nome || 'Atendimento'; } catch { /* ignore */ }

  const fetchContacts = async () => {
    try {
      const res = await fetch('http://207.58.172.228:3001/api/chat/contacts');
      const data = await res.json();
      const parsed = data.map((c: any) => ({
        ...c,
        tags: c.tags_json ? JSON.parse(c.tags_json) : []
      }));
      setContatos(parsed);
    } catch(err) {
      console.error(err);
    }
  };

  const fetchMessages = async (chatId: string) => {
    try {
      const res = await fetch(`http://207.58.172.228:3001/api/chat/${chatId}/messages`);
      const data = await res.json();
      setMensagens(Array.isArray(data) ? data : []); // nunca deixa virar não-array (evita .map quebrar)
    } catch(err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchContacts();
    const interval = setInterval(fetchContacts, 5000);
    return () => clearInterval(interval);
  }, []);

  // Auto-seleciona a conversa mais recente para o campo de resposta já ficar ativo
  useEffect(() => {
    if (!selectedContact && contatos.length) setSelectedContact(contatos[0]);
  }, [contatos]);

  const iniciaisDe = (n: string) => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  // Conexão WhatsApp (QR)
  const [waConn, setWaConn] = useState<boolean | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  useEffect(() => {
    const f = () => fetch(`${API_BASE}/api/whatsapp/status`).then(r => r.json()).then(d => { setWaConn(!!d.connected); if (d.connected && qrOpen) { setQrOpen(false); setQr(null); } }).catch(() => {});
    f(); const t = setInterval(f, 6000); return () => clearInterval(t);
  }, [qrOpen]);
  const conectarWa = async () => {
    setQrOpen(true); setQr('loading');
    try { const r = await fetch(`${API_BASE}/api/whatsapp/qrcode`); const d = await r.json(); if (d.connected) { setWaConn(true); setQrOpen(false); } else setQr(d.qrcode || null); }
    catch { setQr(null); }
  };
  const desconectarWa = async () => { if (!window.confirm('Desconectar o WhatsApp?')) return; await fetch(`${API_BASE}/api/whatsapp/logout`, { method: 'POST' }).catch(() => {}); setWaConn(false); };

  // Sincroniza as conversas ativamente da Evolution (quando a lista vem vazia mesmo conectado)
  const [sincronizando, setSincronizando] = useState(false);
  const sincronizar = async () => {
    setSincronizando(true);
    try {
      const r = await fetch(`${API_BASE}/api/whatsapp/sync`, { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { alert(d.error || 'Falha ao sincronizar.'); }
      else { await fetchContacts(); alert(`Sincronizado: ${d.criados || 0} nova(s), ${d.encontradas || 0} encontrada(s).`); }
    } catch { alert('Erro ao sincronizar.'); }
    finally { setSincronizando(false); }
  };

  // Robô liga/desliga (auto-resposta)
  const [botAtivo, setBotAtivo] = useState(false);
  useEffect(() => { fetch(`${API_BASE}/config/bot`).then(r => r.ok ? r.json() : null).then(d => setBotAtivo(!!(d && d.ativo))).catch(() => {}); }, []);
  const toggleBot = async () => {
    const novo = !botAtivo; setBotAtivo(novo);
    let owner = ''; try { owner = JSON.parse(localStorage.getItem('user') || '{}').id || ''; } catch {}
    await fetch(`${API_BASE}/config/bot`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ativo: novo, owner }) }).catch(() => {});
  };

  // Respostas rápidas
  const [rr, setRr] = useState<any[]>([]);
  const [showRr, setShowRr] = useState(false);
  useEffect(() => { fetch('http://207.58.172.228:3001/respostas-rapidas').then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setRr(d)).catch(() => {}); }, []);

  useEffect(() => {
    if (selectedContact) {
      fetchMessages(selectedContact.id);
      const interval = setInterval(() => {
        fetchMessages(selectedContact.id);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [selectedContact]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!mensagem.trim() || !selectedContact) return;
    
    const textToSend = mensagem;
    setMensagem('');
    
    setMensagens(prev => [...prev, {
      id: 'temp-' + Date.now(),
      text: textToSend,
      sender_type: 'me',
      timestamp: new Date().toISOString(),
      status: 'sent'
    }]);

    try {
      await fetch('http://207.58.172.228:3001/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: selectedContact.id, text: textToSend })
      });
      fetchMessages(selectedContact.id);
      fetchContacts();
    } catch(err) {
      console.error(err);
    }
  };

  const formatTime = (isoString: string) => {
    if (!isoString) return '';
    return new Date(isoString).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  };

  const API_BASE = 'http://207.58.172.228:3001';
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [gravando, setGravando] = useState(false);
  const recRef = React.useRef<any>(null);
  const chunksRef = React.useRef<any[]>([]);

  const enviarMidia = async (file: File, tipo: string) => {
    if (!selectedContact) return;
    const fd = new FormData();
    fd.append('arquivo', file); fd.append('chat_id', selectedContact.id); fd.append('tipo', tipo);
    await fetch(`${API_BASE}/api/chat/send-media`, { method: 'POST', body: fd }).catch(() => {});
    fetchMessages(selectedContact.id); fetchContacts();
  };
  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const tipo = f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'document';
    enviarMidia(f, tipo); e.target.value = '';
  };
  const toggleGravar = async () => {
    if (gravando) { recRef.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); chunksRef.current = [];
      rec.ondataavailable = (ev) => ev.data.size && chunksRef.current.push(ev.data);
      rec.onstop = () => { const blob = new Blob(chunksRef.current, { type: 'audio/ogg' }); enviarMidia(new File([blob], 'audio.ogg', { type: 'audio/ogg' }), 'audio'); stream.getTracks().forEach(t => t.stop()); setGravando(false); };
      rec.start(); recRef.current = rec; setGravando(true);
    } catch { alert('Não foi possível acessar o microfone.'); }
  };
  const ehGestor = (() => { try { const r = JSON.parse(localStorage.getItem('user') || '{}').role; return r === 'admin' || r === 'superadmin'; } catch { return false; } })();
  const limparConversas = async () => {
    const op = window.prompt('Limpar conversas:\n\n1) Apagar só o histórico importado\n2) Apagar as não atribuídas\n3) Apagar TODAS\n\nDigite 1, 2 ou 3 (ou cancele):');
    const escopo = op === '1' ? 'historico' : op === '2' ? 'nao_atribuidas' : op === '3' ? 'todas' : null;
    if (!escopo) return;
    if (escopo === 'todas' && !window.confirm('Tem certeza? Isso apaga TODAS as conversas.')) return;
    const r = await fetch(`${API_BASE}/api/chat/limpar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ escopo }) });
    const j = await r.json().catch(() => ({}));
    alert(r.ok ? `${j.removidas || 0} conversa(s) removida(s).` : 'Falha ao limpar.');
    setSelectedContact(null); fetchContacts();
  };

  const acaoChat = async (patch: any) => {
    if (!selectedContact) return;
    await fetch(`${API_BASE}/api/chat/${selectedContact.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).catch(() => {});
    fetchContacts();
  };
  const irParaKanban = async () => {
    if (!selectedContact) return;
    const r = await fetch(`${API_BASE}/api/chat/${selectedContact.id}/lead`, { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { setSelectedContact({ ...selectedContact, lead_id: j.lead_id }); fetchContacts(); alert('Conversa adicionada ao Kanban como lead! ✅'); }
    else alert('Falha ao adicionar ao Kanban.');
  };
  const finalizarConversa = async () => {
    if (!selectedContact || !window.confirm('Finalizar a conversa e enviar a pesquisa de satisfação ao cliente?')) return;
    const r = await fetch(`${API_BASE}/api/chat/${selectedContact.id}/finalizar`, { method: 'POST' });
    if (r.ok) { fetchContacts(); alert('Conversa finalizada e pesquisa de satisfação enviada! ⭐'); } else alert('Falha ao finalizar.');
  };
  const resolverChat = () => acaoChat({ status: 'resolvido' }).then(() => alert('Conversa marcada como resolvida ✅'));
  const bloquearChat = () => { if (window.confirm('Bloquear esta conversa?')) acaoChat({ status: 'bloqueado' }); };
  const excluirChat = async () => {
    if (!selectedContact || !window.confirm('Excluir esta conversa e todas as mensagens?')) return;
    await fetch(`${API_BASE}/api/chat/${selectedContact.id}`, { method: 'DELETE' }).catch(() => {});
    setSelectedContact(null); fetchContacts();
  };
  const transferirChat = async () => {
    const r = await fetch(`${API_BASE}/corretores`); const cs = r.ok ? await r.json() : [];
    if (!Array.isArray(cs) || !cs.length) { alert('Sem corretores para transferir.'); return; }
    const lista = cs.map((c: any, i: number) => `${i + 1}) ${c.nome}`).join('\n');
    const esc = window.prompt('Transferir para qual corretor?\n\n' + lista);
    const idx = parseInt(esc || '') - 1;
    if (isNaN(idx) || !cs[idx]) return;
    await acaoChat({ corretor_id: cs[idx].id });
    alert(`Conversa transferida para ${cs[idx].nome} ✅`);
  };

  const enviarParaGed = async (msgId: string) => {
    const r = await fetch(`${API_BASE}/api/chat/message/${msgId}/to-ged`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (r.ok) alert('Documento enviado para o GED do cliente! ✅'); else alert('Falha ao enviar ao GED.');
  };

  const Midia = ({ msg }: { msg: any }) => {
    const temArquivo = !!msg.media_url;
    const url = temArquivo ? API_BASE + msg.media_url : '';
    if (msg.media_type === 'image' && temArquivo) return <img src={url} style={{ maxWidth: '240px', borderRadius: '8px', display: 'block' }} />;
    if (msg.media_type === 'audio' && temArquivo) return <audio controls src={url} style={{ height: 40 }} />;
    if (msg.media_type === 'video' && temArquivo) return <video controls src={url} style={{ maxWidth: '260px', borderRadius: '8px' }} />;
    // Documento (PDF etc.) — card estilo WhatsApp
    const ehUuid = (s: string) => /^[0-9a-f-]{20,}\.\w+$/i.test(s || '') || /^wa_\d+_/.test(s || '');
    const nome = (msg.media_filename && !ehUuid(msg.media_filename)) ? msg.media_filename : 'Documento';
    const ext = (msg.media_mime === 'application/pdf') ? 'PDF' : (msg.media_filename?.split('.').pop() || 'arquivo').toUpperCase();
    const Inner = (
      <>
        <div style={{ width: 40, height: 40, borderRadius: '8px', background: ext === 'PDF' ? '#fee2e2' : '#e0f2fe', color: ext === 'PDF' ? '#dc2626' : '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><FileText size={20} /></div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>{nome}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{ext}{temArquivo ? '' : ' · anexo não baixado'}</div>
        </div>
      </>
    );
    const card: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', minWidth: 220, textDecoration: 'none' };
    return temArquivo ? <a href={url} target="_blank" rel="noreferrer" style={card}>{Inner}</a> : <div style={card}>{Inner}</div>;
  };

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 70px)', backgroundColor: '#f4f0eb', overflow: 'hidden', fontFamily: "'Inter', sans-serif" }}>
      
      {/* Coluna Esquerda: Filtros e Contatos */}
      <div style={{ width: '380px', backgroundColor: '#ffffff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', zIndex: 10, boxShadow: '2px 0 10px rgba(0,0,0,0.02)' }}>
        
        {/* Header da Esquerda */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#10b981', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageCircle size={20} /> Conversas
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b', fontWeight: 600 }}>{usuarioNome}</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', color: '#64748b', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {waConn ? (
              <button onClick={desconectarWa} title="Desconectar WhatsApp" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#16a34a', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a' }} /> Conectado</button>
            ) : (
              <button onClick={conectarWa} title="Conectar WhatsApp" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} /> Conectar</button>
            )}
            <button onClick={sincronizar} disabled={sincronizando} title="Sincronizar conversas do WhatsApp" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#0369a1', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, padding: '6px 10px', cursor: sincronizando ? 'wait' : 'pointer' }}>
              <RefreshCw size={14} style={sincronizando ? { animation: 'spin 1s linear infinite' } : undefined} /> Sincronizar
            </button>
            {ehGestor && <Trash2 size={20} style={{ cursor: 'pointer', color: '#ef4444' }} onClick={limparConversas} title="Limpar conversas" />}
          </div>
        </div>
        


        {/* Lista de Contatos */}
        <div style={{ flex: 1, overflowY: 'auto' }} className="custom-scrollbar">
          {contatos.map(contato => {
            const isSelected = selectedContact?.id === contato.id;
            return (
              <div 
                key={contato.id} 
                onClick={() => setSelectedContact(contato)}
                style={{ 
                  display: 'flex', gap: '16px', padding: '16px 20px', cursor: 'pointer',
                  backgroundColor: isSelected ? '#f8fafc' : 'transparent',
                  borderBottom: '1px solid #f1f5f9',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => { if(!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc' }}
                onMouseLeave={(e) => { if(!isSelected) e.currentTarget.style.backgroundColor = 'transparent' }}
              >
                <div style={{ position: 'relative' }}>
                  {contato.avatar ? (
                    <img src={contato.avatar} alt={contato.nome} style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#10b981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '16px' }}>{iniciaisDe(contato.nome)}</div>
                  )}
                </div>
                
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{contato.nome}</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, whiteSpace: 'pre-line', textAlign: 'right' }}>{formatTime(contato.last_message_at)}</span>
                      {contato.unread_count > 0 && (
                        <div style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#f97316', color: '#ffffff', fontSize: '11px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {contato.unread_count}
                        </div>
                      )}
                    </div>
                  </div>
                  <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{contato.last_message || 'Nenhuma mensagem'}</p>
                  
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {contato.tags.map((tag, idx) => (
                      <span key={idx} style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', backgroundColor: tag.color === '#f97316' ? '#fff7ed' : '#eff6ff', color: tag.color, border: `1px solid ${tag.color}40`, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {tag.color === '#f97316' && <span style={{color: tag.color}}>📋</span>} {tag.text}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Coluna Principal do Chat */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: '#f5f2eb', position: 'relative' }}>
        
        {/* Fundo Bege com Dots (Simulando textura) */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.5, backgroundImage: 'radial-gradient(#d1d5db 1px, transparent 1px)', backgroundSize: '24px 24px', zIndex: 0, pointerEvents: 'none' }}></div>

        {selectedContact ? (
          <>
            {/* Header do Chat Ativo */}
            <div style={{ padding: '16px 32px', backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10, minHeight: '76px' }}>
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{selectedContact.nome}</h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b', fontWeight: 500 }}>Atendimento por setor e perfil</p>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#0f172a', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button onClick={toggleBot} title="Ligar/desligar robô (auto-resposta)" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: botAtivo ? '#16a34a' : '#64748b', background: botAtivo ? '#dcfce7' : '#f1f5f9', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' }}>
                  <Bot size={16} /> Robô {botAtivo ? 'ON' : 'OFF'}
                </button>
                <button onClick={finalizarConversa} title="Finalizar e enviar pesquisa de satisfação" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#fff', background: '#22c55e', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' }}>
                  <CheckCircle size={16} /> Finalizar
                </button>
                <div onClick={transferirChat} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '14px' }} title="Transferir para outro corretor">
                  <MessageCircle size={18} /> Transferir
                </div>
                <Ban size={20} style={{ cursor: 'pointer', color: '#ef4444' }} onClick={bloquearChat} title="Bloquear" />
                <Trash2 size={20} style={{ cursor: 'pointer', color: '#ef4444' }} onClick={excluirChat} title="Excluir conversa" />
                <CheckCircle size={20} style={{ cursor: 'pointer', color: '#16a34a' }} onClick={resolverChat} title="Marcar como resolvida" />
                {selectedContact.lead_id ? (
                  <div onClick={() => navigate(`/painel/crm/lead/${selectedContact.lead_id}`)} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 700, fontSize: '14px', color: 'var(--primary-color)' }} title="Abrir cliente no CRM">
                    Abrir lead
                  </div>
                ) : (
                  <button onClick={irParaKanban} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 700, fontSize: '13px', color: '#fff', background: 'var(--primary-color)', border: 'none', borderRadius: '8px', padding: '8px 14px' }} title="Adicionar ao Kanban como lead">
                    <Plus size={15} /> Lead
                  </button>
                )}
              </div>
            </div>

            {/* Mensagens */}
            <div style={{ flex: 1, padding: '32px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', zIndex: 1 }} className="custom-scrollbar">
              {mensagens.map(msg => (
                <div 
                  key={msg.id} 
                  style={{ 
                    alignSelf: msg.sender_type === 'me' ? 'flex-end' : 'flex-start',
                    backgroundColor: msg.sender_type === 'me' ? '#dcf8c6' : '#ffffff',
                    color: '#111b21',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    maxWidth: '65%',
                    boxShadow: '0 1px 1px rgba(0,0,0,0.1)',
                    position: 'relative'
                  }}
                >
                  {(msg.media_url || msg.media_type) && <div style={{ marginBottom: '6px' }}><Midia msg={msg} /></div>}
                  {(msg.media_type === 'document' || msg.media_type === 'image') && msg.sender_type === 'client' && (
                    <button onClick={() => enviarParaGed(msg.id)} style={{ marginBottom: '6px', fontSize: '11px', fontWeight: 700, color: '#0369a1', background: '#e0f2fe', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer' }}>+ Enviar ao GED do cliente</button>
                  )}
                  {msg.text && <p style={{ margin: '0 0 4px 0', fontSize: '14px', lineHeight: '1.5' }}>{msg.text}</p>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '11px', color: '#667781' }}>{formatTime(msg.timestamp)}</span>
                    {msg.sender_type === 'me' && (
                      msg.status === 'read' ? <CheckCheck size={14} color="#53bdeb" /> : <Check size={14} color="#667781" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            {/* Header Genérico quando vazio */}
            <div style={{ padding: '16px 32px', backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10, minHeight: '76px' }}>
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Selecione uma conversa</h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b', fontWeight: 500 }}>Atendimento por setor e perfil</p>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '24px', color: '#0f172a' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '14px' }}>
                  <MessageCircle size={18} /> Transferir
                </div>
                <Ban size={20} style={{ cursor: 'pointer', color: '#ef4444' }} />
                <Trash2 size={20} style={{ cursor: 'pointer', color: '#ef4444' }} />
                <CheckCircle size={20} style={{ cursor: 'pointer' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '14px' }}>
                  Conversas
                </div>
              </div>
            </div>

            {/* Empty State */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#64748b' }}>Escolha um cliente para iniciar o atendimento.</h2>
            </div>
          </>
        )}

        {/* Input de Mensagem Fixo no Rodapé */}
        <div style={{ padding: '24px 32px', backgroundColor: '#f5f2eb', zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '16px', color: '#64748b', alignItems: 'center', position: 'relative' }}>
              {/* Respostas rápidas */}
              <Zap size={22} style={{ cursor: 'pointer', color: showRr ? '#f59e0b' : '#64748b' }} onClick={() => setShowRr(s => !s)} />
              {showRr && (
                <div style={{ position: 'absolute', bottom: 36, left: 0, width: 300, maxHeight: 280, overflowY: 'auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', zIndex: 50, padding: 8 }}>
                  {rr.length === 0 && <div style={{ padding: 12, fontSize: 13, color: '#94a3b8' }}>Nenhuma resposta rápida. Cadastre em "Respostas Rápidas".</div>}
                  {rr.map(t => (
                    <div key={t.id} onClick={() => { setMensagem(t.texto); setShowRr(false); }} style={{ padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 13 }} onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{t.titulo}</div>
                      <div style={{ color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.texto}</div>
                    </div>
                  ))}
                </div>
              )}
              <input ref={fileRef} type="file" accept="image/*,video/*,application/pdf" style={{ display: 'none' }} onChange={onPickFile} />
              <Paperclip size={22} style={{ cursor: selectedContact ? 'pointer' : 'not-allowed', opacity: selectedContact ? 1 : 0.4 }} onClick={() => selectedContact && fileRef.current?.click()} />
              <Mic size={22} style={{ cursor: selectedContact ? 'pointer' : 'not-allowed', color: gravando ? '#ef4444' : '#64748b' }} onClick={() => selectedContact && toggleGravar()} />
              {gravando && <span style={{ fontSize: '12px', color: '#ef4444', fontWeight: 700 }}>● gravando… (clique no mic p/ enviar)</span>}
            </div>
            
            <form onSubmit={handleSend} style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
              <input 
                type="text" 
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Digite uma mensagem" 
                disabled={!selectedContact}
                style={{ width: '100%', padding: '16px 24px', borderRadius: '30px', border: 'none', outline: 'none', fontSize: '15px', backgroundColor: '#ffffff', color: '#0f172a', fontWeight: 500, boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}
              />
            </form>
            
            <button 
              onClick={handleSend}
              disabled={!mensagem.trim()}
              style={{ 
                width: '48px', height: '48px', borderRadius: '50%', 
                backgroundColor: '#f97316', 
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: mensagem.trim() ? 'pointer' : 'not-allowed', 
                color: '#fff', border: 'none', transition: 'all 0.2s',
                opacity: mensagem.trim() ? 1 : 0.7
              }}
            >
              <Send size={20} style={{ marginLeft: '2px' }} />
            </button>
          </div>
        </div>
      </div>

      {/* Estilos Globais Internos */}
      <style>{`
        .filter-select {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background-color: #ffffff;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          padding: 10px 16px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 700;
          color: #0f172a;
        }
        .filter-select:hover {
          border-color: #cbd5e1;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
          border-radius: 10px;
        }
      `}</style>

      {qrOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 360, textAlign: 'center', position: 'relative' }}>
            <button onClick={() => { setQrOpen(false); setQr(null); }} style={{ position: 'absolute', top: 14, right: 14, background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={22} /></button>
            <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800 }}>Conectar WhatsApp</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b' }}>Abra o WhatsApp → Aparelhos conectados → Conectar aparelho e escaneie:</p>
            {qr === 'loading' || !qr ? (
              <div style={{ padding: 40, color: '#94a3b8' }}>{qr === 'loading' ? 'Gerando QR Code…' : 'QR indisponível. Tente novamente.'}</div>
            ) : (
              <img src={qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`} alt="QR Code" style={{ width: 260, height: 260 }} />
            )}
            <button onClick={conectarWa} style={{ marginTop: 12, padding: '8px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontWeight: 600 }}>Gerar novo QR</button>
          </div>
        </div>
      )}
    </div>
  );
}
