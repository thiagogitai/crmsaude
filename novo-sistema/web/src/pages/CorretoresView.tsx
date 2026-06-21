import React, { useState, useEffect } from 'react';
import { ClipboardList, Trash2, X, Pencil, Camera, Eye, Lock, Play, Pause, Target, Key, RefreshCw, ShieldCheck, Headset, User } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

interface Corretor {
  id: string; nome: string; email?: string; whatsapp?: string;
  peso?: number; senha?: string; role?: string; status?: string;
  admin_id?: string | null; avatar?: string;
  cidade?: string; tipo?: string; pos_venda?: boolean; indicacoes_count?: number;
}

export default function CorretoresView() {
  const [corretores, setCorretores] = useState<Corretor[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState({ 
    nome: '', email: '', whatsapp: '', peso: '', senha: '', 
    role: 'corretor', admin_id: '', cidade: '', tipo: 'corretor', pos_venda: false 
  });

  const fetchCorretores = async () => {
    try {
      const res = await fetch(`${API}/corretores`);
      if (res.ok) setCorretores(await res.json());
    } catch (err) { console.error('Erro ao buscar corretores:', err); }
  };
  useEffect(() => { fetchCorretores(); }, []);

  const abrirNovo = () => {
    setEditId(null);
    setForm({ nome: '', email: '', whatsapp: '', peso: '', senha: '', role: 'corretor', admin_id: '', cidade: '', tipo: 'corretor', pos_venda: false });
    setIsModalOpen(true);
  };

  const abrirEdicao = (c: Corretor) => {
    setEditId(c.id);
    setForm({ 
      nome: c.nome || '', email: c.email || '', whatsapp: c.whatsapp || '', 
      peso: c.peso != null ? String(c.peso) : '', senha: '', role: c.role || 'corretor', 
      admin_id: c.admin_id || '', cidade: c.cidade || '', tipo: c.tipo || 'corretor', pos_venda: c.pos_venda || false 
    });
    setIsModalOpen(true);
  };

  const salvar = async () => {
    if (!form.nome || !form.whatsapp) return alert('Nome e WhatsApp são obrigatórios!');
    const body: any = { ...form };
    if (!body.senha) delete body.senha;
    try {
      const url = editId ? `${API}/corretores/${editId}` : `${API}/corretores`;
      const res = await fetch(url, { method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) return alert('Erro ao salvar.');
      setIsModalOpen(false);
      fetchCorretores();
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (c: Corretor) => {
    if (!window.confirm(`Remover ${c.nome}?`)) return;
    await fetch(`${API}/corretores/${c.id}`, { method: 'DELETE' });
    fetchCorretores();
  };

  const mudarStatus = async (c: Corretor, status: string) => {
    await fetch(`${API}/corretores/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    fetchCorretores();
  };

  const zerarContadores = async () => {
    if (!window.confirm("Zerar as indicações de todos os corretores?")) return;
    try {
      await fetch(`${API}/corretores/zerar-indicacoes`, { method: 'POST' });
      fetchCorretores();
    } catch(err) { console.error(err); }
  }

  const enviarFoto = async (id: string, file: File) => {
    const fd = new FormData();
    fd.append('foto', file);
    await fetch(`${API}/corretores/${id}/foto`, { method: 'POST', body: fd });
    fetchCorretores();
  };

  const getSupervisor = (admin_id: string | null | undefined) => {
    if (!admin_id) return '—';
    const sup = corretores.find(c => c.id === admin_id);
    return sup ? sup.nome : '—';
  }

  const totalAtivos = corretores.filter(c => c.status === 'ativo').length;
  const percAtivos = corretores.length > 0 ? Math.round((totalAtivos / corretores.length) * 100) : 0;

  const StatusBadge = ({ s }: { s?: string }) => {
    const map: Record<string, [string, string, string]> = {
      ativo: ['#dcfce7', '#166534', 'Ativo'], 
      inativo: ['#f1f5f9', '#475569', 'Inativo'], 
      pausado: ['#fef3c7', '#b45309', 'Pausado'],
    };
    const [bg, color, label] = map[s || 'ativo'] || map.ativo;
    return <span style={{ background: bg, color, padding: '4px 12px', borderRadius: '16px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' }}>{label}</span>;
  };

  return (
    <div className="tab-content active" style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      
      <div className="view-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', backgroundColor: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        <div>
          <h1 className="view-title" style={{ fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ClipboardList className="lucide icon-lg" color="#475569" /> Corretores Ativos
          </h1>
          <p className="subtitle" style={{ marginTop: '4px', fontSize: '13px', color: '#64748b' }}>Gerencie os corretores que recebem indicações do site</p>
        </div>
        <div style={{display: 'flex', gap: '12px'}}>
          <button onClick={zerarContadores} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', fontSize: '13px', color: '#ef4444', border: '1px solid #fca5a5', backgroundColor: '#fff', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>
            <RefreshCw size={16} /> Zerar contadores de distribuição
          </button>
          <button onClick={abrirNovo} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', fontSize: '13px', borderRadius: '8px' }}>
            + Adicionar
          </button>
        </div>
      </div>

      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              <th style={{ padding: '16px' }}>Corretor</th>
              <th style={{ padding: '16px' }}>WhatsApp</th>
              <th style={{ padding: '16px' }}>Cidade</th>
              <th style={{ padding: '16px' }}>Tipo</th>
              <th style={{ padding: '16px' }}>Supervisor</th>
              <th style={{ padding: '16px' }}>Pós-Venda</th>
              <th style={{ padding: '16px' }}>Peso (%)</th>
              <th style={{ padding: '16px' }}>Indicações</th>
              <th style={{ padding: '16px', textAlign: 'center' }}>Tel.</th>
              <th style={{ padding: '16px', textAlign: 'center' }}>Editar</th>
              <th style={{ padding: '16px', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '16px', textAlign: 'center' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {corretores.map(c => (
              <tr key={c.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                <td style={{ padding: '16px' }}>
                  <div style={{ fontWeight: 600, color: '#334155', fontSize: '14px' }}>{c.nome}</div>
                  <div style={{ color: '#94a3b8', fontSize: '12px' }}>{c.email || '—'}</div>
                </td>
                <td style={{ padding: '16px', color: '#334155', fontWeight: 600 }}>{c.whatsapp || '—'}</td>
                <td style={{ padding: '16px', color: '#64748b' }}>{c.cidade || '—'}</td>
                <td style={{ padding: '16px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {c.tipo === 'pos_venda' ? <Headset size={14} /> : <User size={14} />} 
                  {c.tipo === 'pos_venda' ? 'Pós-Venda' : 'Corretor'}
                </td>
                <td style={{ padding: '16px', color: '#64748b' }}>{getSupervisor(c.admin_id)}</td>
                <td style={{ padding: '16px', color: '#64748b' }}>{c.pos_venda ? 'Sim' : '—'}</td>
                <td style={{ padding: '16px', color: '#64748b' }}>{c.peso || 0}%</td>
                <td style={{ padding: '16px', color: '#334155', fontWeight: 600 }}>{c.indicacoes_count || 0}</td>
                
                <td style={{ padding: '16px', textAlign: 'center' }}>
                  <button style={{ border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                    {c.whatsapp_connected ? <Lock size={18} /> : <Eye size={18} />}
                  </button>
                </td>
                <td style={{ padding: '16px', textAlign: 'center' }}>
                  <button onClick={() => abrirEdicao(c)} style={{ border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                    <Pencil size={18} />
                  </button>
                </td>
                <td style={{ padding: '16px', textAlign: 'center' }}><StatusBadge s={c.status} /></td>
                <td style={{ padding: '16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                  <button onClick={() => abrirEdicao(c)} style={iconBtn('#64748b', '#f1f5f9')}><Pencil size={14} /></button>
                  <button onClick={() => mudarStatus(c, c.status === 'ativo' ? 'pausado' : 'ativo')} style={iconBtn(c.status === 'ativo' ? '#ef4444' : '#10b981', c.status === 'ativo' ? '#fee2e2' : '#dcfce7')}>
                    {c.status === 'ativo' ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <button style={iconBtn('#f59e0b', '#fef3c7')} title="Alvo de Distribuição"><Target size={14} /></button>
                  <button style={iconBtn('#f97316', '#ffedd5')} title="Senha"><Key size={14} /></button>
                  <button onClick={() => handleDelete(c)} style={iconBtn('#ef4444', '#fee2e2')}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Footer Barra de Progresso */}
        <div style={{ padding: '16px 24px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#10b981' }}>Total ativos:</span>
          <div style={{ flex: 1, height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${percAtivos}%`, height: '100%', backgroundColor: '#10b981' }}></div>
          </div>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#10b981' }}>{percAtivos}%</span>
        </div>
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '24px' }}>
          <div style={{ backgroundColor: '#fff', borderRadius: '16px', width: '100%', maxWidth: '480px', padding: '32px', position: 'relative' }}>
            <button onClick={() => setIsModalOpen(false)} style={{ position: 'absolute', top: '24px', right: '24px', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={24} /></button>
            <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', color: '#0f172a' }}>{editId ? 'Editar Corretor' : 'Novo Corretor'}</h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <Campo label="Nome"><input style={inp} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></Campo>
              <div style={{ display: 'flex', gap: '14px' }}>
                <Campo label="E-mail (login)"><input type="email" style={inp} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="corretor@empresa.com" /></Campo>
                <Campo label="WhatsApp"><input style={inp} value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} /></Campo>
              </div>
              <div style={{ display: 'flex', gap: '14px' }}>
                <Campo label="Papel">
                  <select style={inp} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                    <option value="corretor">Corretor</option>
                    <option value="admin">Admin (Corretora)</option>
                  </select>
                </Campo>
                <Campo label={editId ? 'Nova senha (opcional)' : 'Senha'}><input type="text" style={inp} value={form.senha} onChange={e => setForm({ ...form, senha: e.target.value })} placeholder={editId ? 'deixe em branco p/ manter' : '123456'} /></Campo>
              </div>
              <div style={{ display: 'flex', gap: '14px' }}>
                <Campo label="Cidade"><input style={inp} value={form.cidade} onChange={e => setForm({ ...form, cidade: e.target.value })} /></Campo>
                <Campo label="Peso (%)"><input type="number" style={inp} value={form.peso} onChange={e => setForm({ ...form, peso: e.target.value })} /></Campo>
              </div>
              <div style={{ display: 'flex', gap: '14px' }}>
                <Campo label="Tipo">
                  <select style={inp} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                    <option value="corretor">Corretor</option>
                    <option value="pos_venda">Pós-Venda</option>
                  </select>
                </Campo>
                <Campo label="Pós-venda Ativo">
                  <select style={inp} value={form.pos_venda ? 'true' : 'false'} onChange={e => setForm({ ...form, pos_venda: e.target.value === 'true' })}>
                    <option value="false">Não</option>
                    <option value="true">Sim</option>
                  </select>
                </Campo>
              </div>
              <Campo label="Supervisor (Admin)">
                <select style={inp} value={form.admin_id} onChange={e => setForm({ ...form, admin_id: e.target.value })}>
                  <option value="">Sem Supervisor</option>
                  {corretores.filter(c => c.role === 'admin' || c.role === 'superadmin').map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
              </Campo>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '28px' }}>
              <button onClick={() => setIsModalOpen(false)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvar} style={{ flex: 2, padding: '12px', borderRadius: '8px', border: 'none', backgroundColor: '#10b981', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' };
const iconBtn = (color: string, bg: string): React.CSSProperties => ({ background: bg, border: 'none', color, padding: '8px', borderRadius: '50%', cursor: 'pointer', marginLeft: '6px', display: 'inline-flex', alignItems: 'center' });

function Campo({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <div style={{ flex: 1 }}>
      <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>{label}</label>
      {children}
    </div>
  );
}
