import React, { useEffect, useState } from 'react';
import { Bot, Save, Sparkles, Power } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function RoboIAView() {
  const [cfg, setCfg] = useState({ ativo: false, provedor: 'claude', modelo: '', prompt: '', apiKey: '' });
  const [salvando, setSalvando] = useState(false);
  const [okMsg, setOkMsg] = useState('');

  useEffect(() => {
    fetch(`${API}/config/robo`).then(r => r.ok ? r.json() : {}).then(d => setCfg({ ativo: !!d.ativo, provedor: d.provedor || 'claude', modelo: d.modelo || '', prompt: d.prompt || '', apiKey: d.apiKey || '' })).catch(() => {});
  }, []);

  const salvar = async () => {
    setSalvando(true); setOkMsg('');
    const res = await fetch(`${API}/config/robo`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cfg) });
    setSalvando(false);
    if (res.ok) { setOkMsg('Configuração do robô salva!'); setTimeout(() => setOkMsg(''), 3000); }
    else { const e = await res.json().catch(() => ({})); alert(e.error || 'Erro ao salvar.'); }
  };

  const modelos: Record<string, string[]> = {
    claude: ['claude-opus-4-8', 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001'],
    openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
  };

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 820 }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Bot className="lucide icon-lg" style={{ marginRight: '12px', color: '#ec4899' }} />Robô & IA</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Treine o robô de atendimento do WhatsApp com um prompt e o modelo de IA da sua escolha.</p>
      </div>

      {/* Liga/desliga */}
      <div className="config-card" style={{ padding: '20px 24px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Power size={22} color={cfg.ativo ? '#10b981' : '#94a3b8'} />
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>Robô {cfg.ativo ? 'ativado' : 'desativado'}</div>
            <div style={{ fontSize: '13px', color: '#64748b' }}>Responde automaticamente as mensagens recebidas no WhatsApp.</div>
          </div>
        </div>
        <button onClick={() => setCfg({ ...cfg, ativo: !cfg.ativo })} style={{ width: 54, height: 30, borderRadius: 16, border: 'none', cursor: 'pointer', background: cfg.ativo ? '#10b981' : '#cbd5e1', position: 'relative', transition: 'all .2s' }}>
          <span style={{ position: 'absolute', top: 3, left: cfg.ativo ? 27 : 3, width: 24, height: 24, borderRadius: '50%', background: '#fff', transition: 'all .2s' }} />
        </button>
      </div>

      <div className="config-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Provedor de IA</label>
            <select style={inp} value={cfg.provedor} onChange={e => setCfg({ ...cfg, provedor: e.target.value, modelo: '' })}>
              <option value="claude">Claude (Anthropic)</option>
              <option value="openai">OpenAI</option>
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Modelo</label>
            <select style={inp} value={cfg.modelo} onChange={e => setCfg({ ...cfg, modelo: e.target.value })}>
              <option value="">Selecione…</option>
              {(modelos[cfg.provedor] || []).map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <label style={lbl}>Chave de API ({cfg.provedor === 'openai' ? 'OpenAI' : 'Anthropic/Claude'})</label>
        <input type="password" style={{ ...inp, marginBottom: '20px' }} value={cfg.apiKey} onChange={e => setCfg({ ...cfg, apiKey: e.target.value })} placeholder={cfg.provedor === 'openai' ? 'sk-...' : 'sk-ant-...'} />

        <label style={lbl}><Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />Prompt do robô (personalidade e instruções)</label>
        <textarea style={{ ...inp, minHeight: 220, fontFamily: 'inherit', lineHeight: 1.5 }} value={cfg.prompt} onChange={e => setCfg({ ...cfg, prompt: e.target.value })}
          placeholder={'Ex: Você é o assistente virtual da corretora X. Atenda os clientes com simpatia, tire dúvidas sobre planos de saúde, colete nome e telefone e ofereça uma cotação. Nunca informe valores sem confirmar com um corretor.'} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '20px' }}>
          <button onClick={salvar} disabled={salvando} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Save size={18} /> {salvando ? 'Salvando…' : 'Salvar treino'}</button>
          {okMsg && <span style={{ color: '#10b981', fontWeight: 600, fontSize: '14px' }}>{okMsg}</span>}
        </div>
      </div>
    </div>
  );
}

const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' };
