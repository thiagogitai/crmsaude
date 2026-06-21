import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Search, Globe, MessageCircle, ArrowRight } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function AtendimentosBotView() {
  const navigate = useNavigate();
  const [conversas, setConversas] = useState<any[]>([]);
  const [sel, setSel] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    fetch(`${API}/bot/conversas`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setConversas(d)).catch(() => {});
  }, []);

  const abrir = (c: any) => {
    setSel(c);
    fetch(`${API}/bot/conversas/${c.chave}/mensagens`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setMsgs(d)).catch(() => {});
  };

  const lista = conversas.filter(c => !busca || (c.nome || '').toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '20px' }}>
        <h1 className="view-title"><Bot className="lucide icon-lg" style={{ marginRight: '12px' }} />Atendimentos do Robô</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Histórico das conversas dos clientes com o robô (widget e site) — separado do WhatsApp.</p>
      </div>

      <div style={{ display: 'flex', gap: '16px', height: 'calc(100vh - 200px)', minHeight: 460 }}>
        {/* Lista */}
        <div style={{ width: 340, flexShrink: 0, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 22, top: 21, color: '#94a3b8' }} />
            <input placeholder="Buscar cliente..." value={busca} onChange={e => setBusca(e.target.value)} style={{ width: '100%', padding: '9px 10px 9px 34px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {lista.length === 0 && <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Nenhuma conversa do robô ainda.</div>}
            {lista.map(c => (
              <div key={c.chave} onClick={() => abrir(c)} style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', background: sel?.chave === c.chave ? '#f0f9ff' : '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>{c.nome}</span>
                  <span style={{ fontSize: '10px', color: '#fff', background: c.canal === 'whatsapp' ? '#22c55e' : '#6366f1', padding: '2px 7px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    {c.canal === 'whatsapp' ? <MessageCircle size={10} /> : <Globe size={10} />}{c.canal === 'whatsapp' ? 'WhatsApp' : 'Site'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.ultima}</div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{c.cidade ? c.cidade + ' · ' : ''}{c.mensagens} msgs{c.lead_id ? ' · virou lead ✅' : ''}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Thread */}
        <div style={{ flex: 1, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {!sel ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
              <Bot size={48} style={{ opacity: 0.4, marginBottom: 12 }} />
              <p>Selecione uma conversa para ver o histórico.</p>
            </div>
          ) : (
            <>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div><div style={{ fontWeight: 700, color: '#0f172a' }}>{sel.nome}</div><div style={{ fontSize: '12px', color: '#64748b' }}>{sel.canal === 'whatsapp' ? 'WhatsApp' : 'Site / Widget'}{sel.cidade ? ' · ' + sel.cidade : ''}</div></div>
                {sel.lead_id && <button onClick={() => navigate(`/painel/crm/lead/${sel.lead_id}`)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--primary-color)', background: '#fff', color: 'var(--primary-color)', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>Abrir lead <ArrowRight size={14} /></button>}
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '18px', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {msgs.map(m => (
                  <div key={m.id} style={{ maxWidth: '78%', alignSelf: m.sender === 'bot' ? 'flex-start' : 'flex-end', background: m.sender === 'bot' ? '#fff' : '#2563eb', color: m.sender === 'bot' ? '#1e293b' : '#fff', border: m.sender === 'bot' ? '1px solid #e2e8f0' : 'none', borderRadius: '14px', padding: '10px 14px', fontSize: '14px', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {m.texto}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
