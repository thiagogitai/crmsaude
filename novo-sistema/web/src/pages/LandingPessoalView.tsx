import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Phone, Mail, MessageCircle, Send, CheckCircle } from 'lucide-react';

const FbIcon = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.2c-1.2 0-1.6.8-1.6 1.5V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z" /></svg>);
const IgIcon = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>);

const API = 'http://207.58.172.228:3001';

export default function LandingPessoalView() {
  const { slug } = useParams();
  const [lp, setLp] = useState<any>(null);
  const [erro, setErro] = useState(false);
  const [form, setForm] = useState({ nome: '', whatsapp: '', email: '', mensagem: '' });
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch(`${API}/lp/${slug}`).then(r => r.ok ? r.json() : Promise.reject()).then(setLp).catch(() => setErro(true));
  }, [slug]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome) return;
    setEnviando(true);
    const res = await fetch(`${API}/lp/${slug}/contato`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    setEnviando(false);
    if (res.ok) setEnviado(true); else alert('Erro ao enviar. Tente novamente.');
  };

  if (erro) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>Página não encontrada.</div>;
  if (!lp) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>Carregando…</div>;

  const cor = lp.cor || '#0ea5e9';
  const zap = (lp.whatsapp || '').replace(/\D/g, '');

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9' }}>
      {/* Hero */}
      <div style={{ background: `linear-gradient(135deg, ${cor}, ${cor}cc)`, color: '#fff', padding: '56px 24px 80px', textAlign: 'center' }}>
        {lp.logo_url
          ? <img src={`${API}${lp.logo_url}`} alt={lp.titulo} style={{ width: 110, height: 110, borderRadius: '50%', objectFit: 'cover', border: '4px solid rgba(255,255,255,0.4)' }} />
          : <div style={{ width: 110, height: 110, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '44px', fontWeight: 800 }}>{(lp.titulo || '?')[0]}</div>}
        <h1 style={{ margin: '18px 0 8px 0', fontSize: '28px', fontWeight: 800 }}>{lp.titulo || 'Corretor de Saúde'}</h1>
        {lp.bio && <p style={{ margin: '0 auto', maxWidth: 520, opacity: 0.92, fontSize: '15px', lineHeight: 1.5 }}>{lp.bio}</p>}
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '22px', flexWrap: 'wrap' }}>
          {zap && <a href={`https://wa.me/55${zap}`} target="_blank" rel="noreferrer" style={btnHero}><MessageCircle size={18} /> WhatsApp</a>}
          {lp.facebook && <a href={lp.facebook.startsWith('http') ? lp.facebook : `https://facebook.com/${lp.facebook}`} target="_blank" rel="noreferrer" style={btnHeroGhost}><FbIcon /></a>}
          {lp.instagram && <a href={`https://instagram.com/${(lp.instagram || '').replace('@', '')}`} target="_blank" rel="noreferrer" style={btnHeroGhost}><IgIcon /></a>}
        </div>
      </div>

      {/* Card de contato */}
      <div style={{ maxWidth: 480, margin: '-48px auto 0', padding: '0 20px 48px' }}>
        <div style={{ background: '#fff', borderRadius: '18px', padding: '28px', boxShadow: '0 12px 30px -12px rgba(0,0,0,0.2)' }}>
          {enviado ? (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <CheckCircle size={56} color="#10b981" />
              <h3 style={{ margin: '12px 0 6px', color: '#0f172a' }}>Recebido! 🎉</h3>
              <p style={{ color: '#64748b', fontSize: '14px' }}>Obrigado pelo contato. Em breve retornaremos.</p>
            </div>
          ) : (
            <>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>Faça uma cotação</h3>
              <p style={{ margin: '0 0 18px 0', fontSize: '13px', color: '#64748b' }}>Deixe seus dados que eu preparo a melhor opção pra você.</p>
              <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <input style={inp} placeholder="Seu nome *" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} required />
                <input style={inp} placeholder="WhatsApp" value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} />
                <input style={inp} placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                <textarea style={{ ...inp, minHeight: 80, fontFamily: 'inherit' }} placeholder="Mensagem (opcional)" value={form.mensagem} onChange={e => setForm({ ...form, mensagem: e.target.value })} />
                <button type="submit" disabled={enviando} style={{ background: cor, color: '#fff', border: 'none', borderRadius: '10px', padding: '14px', fontWeight: 700, fontSize: '15px', cursor: 'pointer', display: 'flex', justifyContent: 'center', gap: '8px' }}>
                  <Send size={18} /> {enviando ? 'Enviando…' : 'Quero uma cotação'}
                </button>
              </form>
            </>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '20px', paddingTop: '18px', borderTop: '1px solid #f1f5f9' }}>
            {lp.telefone && <span style={contato}><Phone size={15} color={cor} /> {lp.telefone}</span>}
            {lp.email && <span style={contato}><Mail size={15} color={cor} /> {lp.email}</span>}
          </div>
        </div>
        <p style={{ textAlign: 'center', fontSize: '12px', color: '#94a3b8', marginTop: '20px' }}>Powered by CRM Saúde</p>
      </div>
    </div>
  );
}

const btnHero: React.CSSProperties = { background: '#fff', color: '#0f172a', padding: '10px 20px', borderRadius: '12px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' };
const btnHeroGhost: React.CSSProperties = { background: 'rgba(255,255,255,0.2)', color: '#fff', padding: '10px', borderRadius: '12px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' };
const contato: React.CSSProperties = { fontSize: '13px', color: '#475569', display: 'flex', alignItems: 'center', gap: '8px' };
