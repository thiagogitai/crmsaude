import React, { useEffect, useState } from 'react';
import { Globe, Save, Camera, ExternalLink, Copy, Mail, Phone } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function MinhaLPView() {
  const [lp, setLp] = useState<any>(null);
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState('');

  const carregar = () => fetch(`${API}/minha-lp`).then(r => r.ok ? r.json() : null).then(setLp).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const set = (k: string, v: any) => setLp({ ...lp, [k]: v });

  const salvar = async () => {
    setSalvando(true); setOk('');
    const res = await fetch(`${API}/minha-lp`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lp) });
    setSalvando(false);
    if (res.ok) { const d = await res.json(); setLp(d); setOk('Página salva!'); setTimeout(() => setOk(''), 3000); }
    else { const e = await res.json().catch(() => ({})); alert(e.error || 'Erro ao salvar.'); }
  };
  const enviarLogo = async (file: File) => {
    const fd = new FormData(); fd.append('logo', file);
    const res = await fetch(`${API}/minha-lp/logo`, { method: 'POST', body: fd });
    if (res.ok) setLp(await res.json()); else alert('Erro ao enviar logo.');
  };

  if (!lp) return <div style={{ padding: '24px', color: '#94a3b8' }}>Carregando…</div>;

  const url = `${window.location.origin}/seguros/p/${lp.slug}`;

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 760 }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Globe className="lucide icon-lg" style={{ marginRight: '12px' }} />Minha Página</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Sua landing page pública para divulgar e captar clientes. O formulário vira lead no seu Kanban.</p>
      </div>

      {/* Link público */}
      <div className="config-card" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '14px', color: '#334155', wordBreak: 'break-all' }}><b>Seu link:</b> {url}</div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => { navigator.clipboard.writeText(url); setOk('Link copiado!'); setTimeout(() => setOk(''), 2000); }} className="btn" style={{ border: '1px solid #cbd5e1', background: '#fff', display: 'flex', gap: '6px' }}><Copy size={16} /> Copiar</button>
          <a href={url} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ display: 'flex', gap: '6px' }}><ExternalLink size={16} /> Abrir</a>
        </div>
      </div>

      <div className="config-card" style={{ padding: '24px' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
          <div style={{ position: 'relative' }}>
            {lp.logo_url ? <img src={`${API}${lp.logo_url}`} alt="logo" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }} />
              : <div style={{ width: 72, height: 72, borderRadius: '50%', background: lp.cor || '#0ea5e9', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', fontWeight: 800 }}>{(lp.titulo || '?')[0]}</div>}
            <label style={{ position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: '50%', background: '#fff', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Camera size={14} color="#475569" /><input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files && enviarLogo(e.target.files[0])} />
            </label>
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Endereço da página (slug)</label>
            <input style={inp} value={lp.slug || ''} onChange={e => set('slug', e.target.value)} />
          </div>
        </div>

        <label style={lbl}>Título / Nome</label>
        <input style={inp} value={lp.titulo || ''} onChange={e => set('titulo', e.target.value)} placeholder="Ex: João Silva — Corretor de Saúde" />

        <label style={{ ...lbl, marginTop: '16px' }}>Apresentação (bio)</label>
        <textarea style={{ ...inp, minHeight: 90, fontFamily: 'inherit' }} value={lp.bio || ''} onChange={e => set('bio', e.target.value)} placeholder="Fale um pouco sobre você e os planos que oferece." />

        <div style={{ display: 'flex', gap: '14px', marginTop: '16px' }}>
          <div style={{ flex: 1 }}><label style={lbl}><Phone size={13} /> WhatsApp</label><input style={inp} value={lp.whatsapp || ''} onChange={e => set('whatsapp', e.target.value)} placeholder="11999999999" /></div>
          <div style={{ flex: 1 }}><label style={lbl}><Phone size={13} /> Telefone</label><input style={inp} value={lp.telefone || ''} onChange={e => set('telefone', e.target.value)} /></div>
        </div>
        <div style={{ display: 'flex', gap: '14px', marginTop: '16px' }}>
          <div style={{ flex: 1 }}><label style={lbl}><Mail size={13} /> Email</label><input style={inp} value={lp.email || ''} onChange={e => set('email', e.target.value)} /></div>
          <div style={{ flex: 1 }}><label style={lbl}>Cor do tema</label><input type="color" style={{ ...inp, height: 44, padding: 4 }} value={lp.cor || '#0ea5e9'} onChange={e => set('cor', e.target.value)} /></div>
        </div>
        <div style={{ display: 'flex', gap: '14px', marginTop: '16px' }}>
          <div style={{ flex: 1 }}><label style={lbl}>Facebook</label><input style={inp} value={lp.facebook || ''} onChange={e => set('facebook', e.target.value)} placeholder="URL ou @usuario" /></div>
          <div style={{ flex: 1 }}><label style={lbl}>Instagram</label><input style={inp} value={lp.instagram || ''} onChange={e => set('instagram', e.target.value)} placeholder="@usuario" /></div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '24px' }}>
          <button onClick={salvar} disabled={salvando} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Save size={18} /> {salvando ? 'Salvando…' : 'Salvar página'}</button>
          {ok && <span style={{ color: '#10b981', fontWeight: 600, fontSize: '14px' }}>{ok}</span>}
        </div>
      </div>
    </div>
  );
}

const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' };
