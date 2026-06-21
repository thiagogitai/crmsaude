import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Webhook, Users, Copy, Check, MessageCircle, Code, ArrowRight } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function WorkspaceAdminView() {
  const navigate = useNavigate();
  const [ws, setWs] = useState<any>(null);
  const [form, setForm] = useState<any>({ nome_empresa: '', cnpj: '', telefone: '', email: '', endereco: '', plano_contrato: 'profissional', recompensa_indicacao: 0 });
  const [salvando, setSalvando] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    fetch(`${API}/workspace`).then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return;
      setWs(d);
      setForm({
        nome_empresa: d.nome_empresa || '', cnpj: d.cnpj || '', telefone: d.telefone || '',
        email: d.email || '', endereco: d.endereco || '', plano_contrato: d.plano_contrato || 'profissional',
        recompensa_indicacao: d.recompensa_indicacao || 0,
      });
    }).catch(() => {});
  }, []);

  const salvar = async () => {
    setSalvando(true);
    const r = await fetch(`${API}/workspace`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) setWs(await r.json());
    setSalvando(false);
  };
  const copiar = (txt: string, id: string) => { navigator.clipboard.writeText(txt); setCopied(id); setTimeout(() => setCopied(''), 1500); };

  const urlReceive = ws ? `${API}/api/leads/receive?token=${ws.token}` : '';
  const urlWhats = ws ? `${API}/api/leads/whatsapp?token=${ws.token}` : '';

  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };
  const card: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '24px', marginBottom: '24px' };

  const UrlBox = ({ url, id }: { url: string; id: string }) => (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px' }}>
      <code style={{ flex: 1, fontSize: '12.5px', color: '#0f172a', wordBreak: 'break-all' }}>{url}</code>
      <button onClick={() => copiar(url, id)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '6px', border: 'none', background: copied === id ? '#22c55e' : 'var(--primary-color)', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
        {copied === id ? <Check size={13} /> : <Copy size={13} />}{copied === id ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 920, margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Building2 className="lucide icon-lg" style={{ marginRight: '12px' }} />Workspace</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Dados da empresa, integrações com formulários do seu site e usuários.</p>
      </div>

      {/* Dados da Empresa */}
      <div style={card}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}><Building2 size={18} color="var(--primary-color)" /> Dados da Empresa</h2>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 8px 0' }}>Unidade de cobrança e gestão da corretora.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          <div><label style={lbl}>Nome da empresa</label><input style={inp} value={form.nome_empresa} onChange={e => setForm({ ...form, nome_empresa: e.target.value })} placeholder="Ex: FortPlanos" /></div>
          <div><label style={lbl}>CNPJ</label><input style={inp} value={form.cnpj} onChange={e => setForm({ ...form, cnpj: e.target.value })} placeholder="00.000.000/0001-00" /></div>
          <div><label style={lbl}>Telefone</label><input style={inp} value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} placeholder="(11) 99999-9999" /></div>
          <div><label style={lbl}>Email</label><input style={inp} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="contato@empresa.com.br" /></div>
          <div style={{ gridColumn: '1 / -1' }}><label style={lbl}>Endereço</label><input style={inp} value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} placeholder="Rua, número, bairro, cidade - UF" /></div>
          <div><label style={lbl}>Plano / Contrato</label>
            <select style={inp} value={form.plano_contrato} onChange={e => setForm({ ...form, plano_contrato: e.target.value })}>
              <option value="basico">básico</option><option value="profissional">profissional</option><option value="premium">premium</option>
            </select>
          </div>
          <div><label style={lbl}>Recompensa por indicação que vira venda (R$)</label><input type="number" step="0.01" style={inp} value={form.recompensa_indicacao} onChange={e => setForm({ ...form, recompensa_indicacao: e.target.value })} placeholder="Ex: 50.00" /></div>
        </div>
        <button onClick={salvar} disabled={salvando} style={{ marginTop: '18px', padding: '10px 20px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}>{salvando ? 'Salvando...' : 'Salvar dados do Workspace'}</button>
      </div>

      {/* Webhooks */}
      <div style={card}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}><Webhook size={18} color="var(--primary-color)" /> Integração com Formulários</h2>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0' }}>Use estas URLs no Elementor, Contact Form 7, WordPress ou qualquer formulário para enviar leads direto para esta corretora. Token único, distribui por peso entre os corretores.</p>

        <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#334155', margin: '0 0 8px 0' }}>1. Webhook do Formulário (POST)</h3>
        <UrlBox url={urlReceive} id="receive" />
        <p style={{ fontSize: '12px', color: '#64748b', margin: '8px 0 0 0' }}>Campos aceitos: <b>nome, telefone, email, cidade, plano, operadora, nota</b></p>

        <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#334155', margin: '20px 0 8px 0', display: 'flex', alignItems: 'center', gap: '6px' }}><MessageCircle size={15} color="#22c55e" /> 2. Link WhatsApp Inteligente</h3>
        <UrlBox url={urlWhats} id="whats" />
        <p style={{ fontSize: '12px', color: '#64748b', margin: '8px 0 0 0' }}>Cole no <code>href</code> do botão "Fale no WhatsApp". O sistema cria o lead, escolhe o corretor do canal e redireciona o visitante. ⚠️ Os corretores precisam ter o WhatsApp preenchido.</p>

        <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#334155', margin: '20px 0 8px 0', display: 'flex', alignItems: 'center', gap: '6px' }}><Code size={15} /> 3. Widget de atendimento (qualquer site)</h3>
        <UrlBox url={`<script src="${API.replace(':3001', '')}/seguros/widget.js" data-owner="${ws?.corretor_id || ''}"></script>`} id="widget" />
        <p style={{ fontSize: '12px', color: '#64748b', margin: '8px 0 0 0' }}>Cole antes do <code>&lt;/body&gt;</code>. Abre um chat que faz as perguntas e cria o lead no Kanban.</p>
      </div>

      {/* Usuários */}
      <div style={card}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}><Users size={18} color="var(--primary-color)" /> Usuários do Workspace</h2>
        <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 14px 0' }}>Gerencie os corretores da sua equipe e a distribuição de leads por peso.</p>
        <button onClick={() => navigate('/painel/corretores')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '8px', border: '1px solid var(--primary-color)', background: '#fff', color: 'var(--primary-color)', fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>
          Gerenciar Corretores <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
