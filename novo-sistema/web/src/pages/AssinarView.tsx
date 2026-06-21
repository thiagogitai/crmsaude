import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Check, Sparkles } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function AssinarView() {
  const navigate = useNavigate();
  const [planos, setPlanos] = useState<any[]>([]);
  const [assinando, setAssinando] = useState('');

  let status = 'ativo', role = 'corretor';
  try { const u = JSON.parse(localStorage.getItem('user') || '{}'); status = u.status || 'ativo'; role = u.role || 'corretor'; } catch { /* ignore */ }
  // Admin = corretora (equipe); demais = corretor individual
  const tipoUsuario = role === 'admin' ? 'corretora' : 'corretor';

  useEffect(() => {
    fetch(`${API}/planos-assinatura`).then(r => r.ok ? r.json() : []).then(d => setPlanos((d || []).filter((p: any) => p.ativo && (p.tipo || 'corretor') === tipoUsuario))).catch(() => {});
  }, []);

  const assinar = async (p: any) => {
    if (!window.confirm(`Assinar o plano ${p.nome} por R$ ${p.valor}/${p.ciclo}?`)) return;
    setAssinando(p.id);
    const res = await fetch(`${API}/assinar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plano_assinatura_id: p.id }) });
    setAssinando('');
    if (res.ok) {
      // atualiza o status local
      try { const u = JSON.parse(localStorage.getItem('user') || '{}'); u.status = 'ativo'; delete u.dias_trial; localStorage.setItem('user', JSON.stringify(u)); } catch { /* ignore */ }
      alert('Assinatura confirmada! 🎉 Sua conta está ativa.');
      navigate('/painel/workspace');
    } else { const e = await res.json().catch(() => ({})); alert(e.error || 'Erro ao assinar.'); }
  };

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '8px', textAlign: 'center' }}>
        <h1 className="view-title" style={{ justifyContent: 'center', display: 'flex' }}><Sparkles className="lucide icon-lg" style={{ marginRight: '12px', color: '#f59e0b' }} />Escolha seu plano</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>{status === 'trial' ? 'Continue usando o sistema sem interrupção — assine um plano.' : 'Assine para liberar todos os recursos.'}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', maxWidth: 900, margin: '32px auto 0' }}>
        {planos.length === 0 && <div style={{ textAlign: 'center', color: '#94a3b8', gridColumn: '1/-1' }}>Nenhum plano disponível no momento. Fale com o administrador.</div>}
        {planos.map((p, i) => (
          <div key={p.id} style={{ background: '#fff', border: i === 1 ? '2px solid #f59e0b' : '1px solid #e2e8f0', borderRadius: '18px', padding: '28px', position: 'relative', boxShadow: i === 1 ? '0 14px 30px -12px rgba(245,158,11,0.4)' : '0 1px 3px rgba(0,0,0,0.04)' }}>
            {i === 1 && <span style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: '#f59e0b', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '4px 14px', borderRadius: '20px' }}>MAIS POPULAR</span>}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}><Crown size={20} color="#f59e0b" /><h3 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>{p.nome}</h3></div>
            <div style={{ fontSize: '34px', fontWeight: 900, color: '#0f172a', margin: '8px 0' }}>R$ {Number(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}<span style={{ fontSize: '14px', fontWeight: 500, color: '#64748b' }}>/{p.ciclo}</span></div>
            {p.descricao && <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>{p.descricao}</p>}
            {p.recursos && <ul style={{ margin: '0 0 20px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {p.recursos.split('\n').filter(Boolean).map((r: string, k: number) => <li key={k} style={{ fontSize: '14px', color: '#334155', display: 'flex', alignItems: 'center', gap: '8px' }}><Check size={16} color="#10b981" /> {r}</li>)}
            </ul>}
            <button onClick={() => assinar(p)} disabled={assinando === p.id} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', background: i === 1 ? '#f59e0b' : undefined, border: 'none' }}>
              {assinando === p.id ? 'Processando…' : 'Assinar agora'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
