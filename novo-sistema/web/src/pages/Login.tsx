import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, Activity, FileText, PhoneCall, Truck, ShieldCheck, Mail, Lock, LogIn } from 'lucide-react';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [alertMsg, setAlertMsg] = useState<{ type: 'error' | 'success', text: string } | null>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('http://207.58.172.228:3001/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      const data = await res.json();
      
      if (res.ok && data.token) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        setAlertMsg({ type: 'success', text: 'Login efetuado com sucesso! Redirecionando...' });
        setTimeout(() => {
          navigate('/painel');
        }, 1000);
      } else {
        setAlertMsg({ type: 'error', text: data.error || 'E-mail ou senha incorretos.' });
      }
    } catch (err) {
      setAlertMsg({ type: 'error', text: 'Erro de conexão com o servidor.' });
    }
  };

  return (
    <div className="lg-root">
      {/* ===== Lado Esquerdo (Banner) ===== */}
      <aside className="lg-hero">
        <div className="lg-logo">
          <Stethoscope size={42} strokeWidth={2} color="#fff" />
          CRM Saúde
        </div>
        
        <div className="lg-hero-mid">
          <span className="lg-eyebrow">
            <Activity size={14} style={{ marginRight: 6 }} /> 
            Portal Corporativo
          </span>
          
          <h1>Tudo da operação<br/><span>num só lugar.</span></h1>
          
          <p className="lead">
            A plataforma que centraliza BI, automações, atendimento e performance para operadoras e corretoras de saúde.
          </p>
          
          <div className="lg-feats">
            <div className="lg-feat">
              <span className="ic"><FileText size={18} /></span>
              <div>
                <b>Cotação Integrada</b>
                <span>Cálculo automático de planos</span>
              </div>
            </div>
            <div className="lg-feat">
              <span className="ic"><Activity size={18} /></span>
              <div>
                <b>Automações</b>
                <span>Processos que rodam sozinhos</span>
              </div>
            </div>
            <div className="lg-feat">
              <span className="ic"><PhoneCall size={18} /></span>
              <div>
                <b>Atendimento</b>
                <span>Central e relacionamento via IA</span>
              </div>
            </div>
            <div className="lg-feat">
              <span className="ic"><Truck size={18} /></span>
              <div>
                <b>Logística & Vendas</b>
                <span>Operação ponta a ponta</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="lg-hero-foot">
          Gestão de <b>Leads</b> e <b>Cotações</b> · Planos de Saúde
        </div>
      </aside>

      {/* ===== Lado Direito (Formulário) ===== */}
      <main className="lg-form-side">
        <section className="lg-card">
          <span className="lg-badge">
            <ShieldCheck size={14} style={{ marginRight: 6 }} /> 
            Acesso seguro
          </span>
          
          <h2>Bem-vindo de volta</h2>
          <p className="sub">Entre com seu e-mail corporativo para acessar o painel.</p>

          {alertMsg && (
            <div className={alertMsg.type === 'error' ? 'lg-err' : 'lg-success'}>
              {alertMsg.text}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label className="lg-field">
              <span>E-mail</span>
              <div className="lg-input">
                <Mail />
                <input 
                  type="email" 
                  placeholder="admin@admin.com" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required 
                />
              </div>
            </label>
            
            <label className="lg-field">
              <span>Senha</span>
              <div className="lg-input">
                <Lock />
                <input 
                  type="password" 
                  placeholder="••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required 
                />
              </div>
            </label>
            
            <button className="lg-btn lg-btn-primary" type="submit">
              <LogIn size={18} /> Entrar
            </button>

            <div className="lg-divider">ou acesse com</div>

            <button type="button" className="lg-btn lg-btn-ms">
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Google
            </button>
            
            <a href="#" className="lg-forgot">Esqueceu sua senha?</a>
            <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px', color: '#64748b' }}>
              Não tem conta?{' '}
              <a onClick={() => navigate('/cadastro')} style={{ color: 'var(--primary-color, #0ea5e9)', fontWeight: 600, cursor: 'pointer' }}>Cadastre-se grátis</a>
            </div>
          </form>
          
          <div className="lg-foot">© 2026 CRM Saúde · Todos os direitos reservados</div>
        </section>
      </main>
    </div>
  );
}
