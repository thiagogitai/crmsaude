import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, UserPlus, Mail, Lock, Phone, User, CheckCircle } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function CadastroPublicoView() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ nome: '', email: '', whatsapp: '', senha: '' });
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [erro, setErro] = useState('');

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(''); setEnviando(true);
    try {
      const res = await fetch(`${API}/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      setEnviando(false);
      if (res.ok) setSucesso(true);
      else setErro(d.error || 'Não foi possível concluir o cadastro.');
    } catch { setEnviando(false); setErro('Erro de conexão.'); }
  };

  const inp: React.CSSProperties = { width: '100%', padding: '12px 12px 12px 42px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '15px' };

  if (sucesso) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #0c4a6e, #0ea5e9)', padding: '24px' }}>
        <div style={{ background: '#fff', borderRadius: '20px', padding: '48px', maxWidth: 440, textAlign: 'center', boxShadow: '0 20px 50px -12px rgba(0,0,0,0.3)' }}>
          <CheckCircle size={64} color="#10b981" style={{ marginBottom: '16px' }} />
          <h2 style={{ margin: '0 0 8px 0', fontSize: '22px', color: '#0f172a' }}>Cadastro recebido! 🎉</h2>
          <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.5 }}>Sua conta foi criada e está <b>aguardando aprovação</b> do administrador. Assim que for aprovada, você terá <b>5 dias grátis</b> para testar o sistema.</p>
          <button onClick={() => navigate('/login')} className="btn btn-primary" style={{ marginTop: '24px', width: '100%' }}>Ir para o login</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #0c4a6e, #0ea5e9)', padding: '24px' }}>
      <div style={{ background: '#fff', borderRadius: '20px', padding: '40px', width: '100%', maxWidth: 440, boxShadow: '0 20px 50px -12px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <Stethoscope size={30} color="#0ea5e9" />
          <span style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>CRM Saúde</span>
        </div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', margin: '12px 0 4px 0' }}>Criar conta de corretor</h1>
        <p style={{ color: '#64748b', fontSize: '14px', margin: '0 0 24px 0' }}>Cadastre-se e ganhe <b>5 dias grátis</b> após a aprovação.</p>

        {erro && <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '14px', marginBottom: '16px' }}>{erro}</div>}

        <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ position: 'relative' }}><User size={18} style={ic} /><input style={inp} placeholder="Nome completo" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} required /></div>
          <div style={{ position: 'relative' }}><Mail size={18} style={ic} /><input type="email" style={inp} placeholder="Seu e-mail" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></div>
          <div style={{ position: 'relative' }}><Phone size={18} style={ic} /><input style={inp} placeholder="WhatsApp" value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} /></div>
          <div style={{ position: 'relative' }}><Lock size={18} style={ic} /><input type="password" style={inp} placeholder="Crie uma senha" value={form.senha} onChange={e => setForm({ ...form, senha: e.target.value })} required /></div>
          <button type="submit" className="btn btn-primary" disabled={enviando} style={{ marginTop: '8px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '16px' }}>
            <UserPlus size={18} /> {enviando ? 'Enviando…' : 'Criar minha conta'}
          </button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px', color: '#64748b' }}>Já tem conta? <a onClick={() => navigate('/login')} style={{ color: '#0ea5e9', fontWeight: 600, cursor: 'pointer' }}>Entrar</a></p>
      </div>
    </div>
  );
}

const ic: React.CSSProperties = { position: 'absolute', left: 14, top: 14, color: '#94a3b8' };
