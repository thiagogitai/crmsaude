import React, { useState, useEffect, useRef } from 'react';
import { Upload, Settings, MessageSquare, Mail, Globe, Database, Save, Code, Bot, Palette, Phone } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function ConfiguracoesView() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('geral');
  const [userRole, setUserRole] = useState('corretor');

  // WhatsApp (Evolution)
  const [waConnected, setWaConnected] = useState(false);
  const [waQr, setWaQr] = useState('');
  const [waLoading, setWaLoading] = useState(false);
  const [waChecking, setWaChecking] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Configs globais (Visual, Email, IA)
  const [configVisual, setConfigVisual] = useState({ nome_empresa: '', cnpj: '', telefone: '', email: '', cor_principal: '#0ea5e9', esconder_telefone: false });
  const [configEmail, setConfigEmail] = useState({ host: '', porta: '', user: '', pass: '', secure: 'tls' });
  const [configIA, setConfigIA] = useState({ prompt: '', saudacao: '', ativo: true });
  const [configPagamentos, setConfigPagamentos] = useState({ asaas_token: '', stripe_secret: '', stripe_public: '', mercadopago_token: '' });
  const [configTwilio, setConfigTwilio] = useState({ accountSid: '', authToken: '', phoneNumber: '', twimlAppSid: '' });

  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      if (u && u.role) setUserRole(u.role);
    } catch {}

    // Load configs
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
    fetch(`${API}/config/visual`, { headers }).then(r => r.json()).then(d => d && Object.keys(d).length > 0 && setConfigVisual(d)).catch(()=>{});
    fetch(`${API}/config/smtp`, { headers }).then(r => r.json()).then(d => d && Object.keys(d).length > 0 && setConfigEmail(d)).catch(()=>{});
    fetch(`${API}/config/whatsapp_ai`, { headers }).then(r => r.json()).then(d => d && Object.keys(d).length > 0 && setConfigIA(d)).catch(()=>{});
    fetch(`${API}/config/pagamentos`, { headers }).then(r => r.json()).then(d => d && Object.keys(d).length > 0 && setConfigPagamentos(d)).catch(()=>{});
    fetch(`${API}/config/twilio`, { headers }).then(r => r.json()).then(d => d && Object.keys(d).length > 0 && setConfigTwilio(d)).catch(()=>{});

    // WhatsApp status
    fetch(`${API}/api/whatsapp/status?canal=notif`)
      .then((r) => r.json())
      .then((d) => setWaConnected(!!d.connected))
      .catch(() => {});
      
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const saveConfig = async (chave: string, valor: any) => {
    try {
      const r = await fetch(`${API}/config/${chave}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(valor)
      });
      if (r.ok) {
        alert('Configurações salvas com sucesso!');
      } else {
        alert('Erro ao salvar. Verifique se você tem permissão de administrador.');
      }
    } catch {
      alert('Erro de conexão ao salvar.');
    }
  };

  const gerarQrCode = async () => {
    setWaLoading(true);
    setWaQr('');
    try {
      const r = await fetch(`${API}/api/whatsapp/qrcode?canal=notif`);
      const d = await r.json();
      if (d.connected) {
        setWaConnected(true);
      } else if (d.qrcode) {
        setWaQr(d.qrcode);
        setWaChecking(true);
        if (pollRef.current) clearInterval(pollRef.current);
        let tries = 0;
        pollRef.current = setInterval(async () => {
          tries++;
          try {
            const s = await fetch(`${API}/api/whatsapp/status?canal=notif`).then((x) => x.json());
            if (s.connected) {
              setWaConnected(true); setWaQr(''); setWaChecking(false);
              if (pollRef.current) clearInterval(pollRef.current);
            }
          } catch {}
          if (tries >= 40 && pollRef.current) { clearInterval(pollRef.current); setWaChecking(false); }
        }, 3000);
      } else {
        alert('Não foi possível obter o QR Code. ' + (d.error || 'A Evolution API está rodando?'));
      }
    } catch {
      alert('Falha de conexão com a API.');
    } finally {
      setWaLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!file) {
      alert('Selecione um arquivo CSV primeiro.');
      return;
    }
    setLoading(true);
    const formData = new FormData();
    formData.append('planilha', file);
    try {
      const response = await fetch(`${API}/import/alice`, {
        method: 'POST',
        body: formData,
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await response.json();
      if (response.ok) alert('Importação concluída com sucesso!');
      else alert('Erro: ' + data.error);
    } catch (error) {
      alert('Erro na requisição.');
    } finally {
      setLoading(false);
    }
  };

  const widgetCode = `<script src="http://207.58.172.228/seguros/widget.js" data-crm="123" async></script>`;

  return (
    <div className="tab-content active" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title">
          <Settings className="lucide icon-lg" style={{ marginRight: '12px' }} />
          Configurações do Sistema
        </h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>
          Gerencie o robô de IA, as personalizações do site, envio de e-mails e integrações.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #e2e8f0', marginBottom: '24px', overflowX: 'auto' }}>
        <button onClick={() => setActiveTab('geral')} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'geral' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'geral' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Palette size={18} /> Visual e Dados
        </button>
        
        {(userRole === 'admin' || userRole === 'superadmin') && (
          <button onClick={() => setActiveTab('ia')} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'ia' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'ia' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bot size={18} /> WhatsApp e Inteligência IA
          </button>
        )}

        <button onClick={() => setActiveTab('email')} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'email' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'email' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Mail size={18} /> E-mail (SMTP)
        </button>
        
        <button onClick={() => setActiveTab('integracoes')} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'integracoes' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'integracoes' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Code size={18} /> Integrações / Widget
        </button>

        {userRole === 'superadmin' && (
          <button onClick={() => setActiveTab('banco')} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'banco' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'banco' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={18} /> Importador CSV
          </button>
        )}
      </div>

      {activeTab === 'geral' && (
        <div style={{ maxWidth: '800px' }}>
          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
              <Globe size={20} color="var(--primary-color)" /> Informações Públicas e White-label
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nome da Empresa</label>
                <input type="text" value={configVisual.nome_empresa} onChange={(e)=>setConfigVisual({...configVisual, nome_empresa: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>CNPJ do Rodapé</label>
                <input type="text" value={configVisual.cnpj} onChange={(e)=>setConfigVisual({...configVisual, cnpj: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Cor Principal (Hex)</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input type="color" value={configVisual.cor_principal} onChange={(e)=>setConfigVisual({...configVisual, cor_principal: e.target.value})} style={{ width: '40px', height: '40px', border: 'none', padding: 0 }} />
                  <input type="text" value={configVisual.cor_principal} onChange={(e)=>setConfigVisual({...configVisual, cor_principal: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Logotipo (URL no momento)</label>
                <input type="text" placeholder="https://exemplo.com/logo.png" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                  <input type="checkbox" checked={configVisual.esconder_telefone} onChange={(e) => setConfigVisual({...configVisual, esconder_telefone: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                  Ocultar número de telefone do Lead para os Corretores
                </label>
                <p style={{ margin: '4px 0 0 26px', fontSize: '12px', color: '#64748b' }}>Quando ativado, os corretores só verão parte do número (ex: 119****7777), mas ainda poderão usar o Click-to-call.</p>
              </div>
              <div style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                  <input type="checkbox" checked={configVisual.ocultar_produtos} onChange={(e) => setConfigVisual({...configVisual, ocultar_produtos: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                  Ocultar o link "Produtos" no menu esquerdo para os usuários
                </label>
                <p style={{ margin: '4px 0 0 26px', fontSize: '12px', color: '#64748b' }}>Quando ativado, o menu de cotações/produtos ficará visível apenas para os administradores.</p>
              </div>
              <div style={{ gridColumn: '1 / -1', marginTop: '16px' }}>
                <button onClick={() => saveConfig('visual', configVisual)} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Save size={18} /> Salvar Alterações Visuais</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ia' && (userRole === 'admin' || userRole === 'superadmin') && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <MessageSquare size={20} color="#10b981" /> Conexão do WhatsApp
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Conecte o WhatsApp escaneando o QR Code abaixo.</p>
              {waConnected ? (
                <div style={{ backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '20px', textAlign: 'center' }}>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>✓ WhatsApp Conectado</div>
                  <button className="btn" style={{ backgroundColor: '#fff', border: '1px solid #fca5a5', color: '#dc2626', padding: '8px 16px', marginTop: '12px' }}
                    onClick={async () => {
                      if (!window.confirm('Desconectar o WhatsApp do sistema?')) return;
                      await fetch(`${API}/api/whatsapp/logout?canal=notif`, { method: 'POST' });
                      setWaConnected(false); setWaQr('');
                    }}>Desconectar</button>
                </div>
              ) : (
                <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '20px', textAlign: 'center' }}>
                  {waQr ? (
                    <>
                      <img src={waQr} alt="QR Code WhatsApp" style={{ width: '220px', height: '220px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                      <p style={{ fontSize: '12px', color: '#64748b', marginTop: '12px' }}>Aguardando leitura...</p>
                    </>
                  ) : (
                    <button className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }} disabled={waLoading} onClick={gerarQrCode}>
                      <MessageSquare size={18} /> {waLoading ? 'Gerando...' : 'Gerar QR Code'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Bot size={20} color="#8b5cf6" /> Configuração do Robô IA
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                  <input type="checkbox" checked={configIA.ativo} onChange={(e) => setConfigIA({...configIA, ativo: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                  Robô Inteligente Ativado
                </label>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Prompt de Comando (Instruções da IA)</label>
                <textarea 
                  value={configIA.prompt}
                  onChange={(e) => setConfigIA({...configIA, prompt: e.target.value})}
                  rows={8}
                  placeholder="Você é um corretor empático. Realize cotações e atenda o cliente..." 
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', resize: 'vertical' }} 
                />
              </div>
              <button onClick={() => saveConfig('whatsapp_ai', configIA)} className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}><Save size={18} /> Salvar Instruções da IA</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'email' && (
        <div style={{ maxWidth: '600px' }}>
          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Mail size={20} color="#3b82f6" /> Configuração de E-mail (SMTP)
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Host SMTP</label>
                <input type="text" value={configEmail.host} onChange={(e)=>setConfigEmail({...configEmail, host: e.target.value})} placeholder="smtp.gmail.com" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Porta</label>
                  <input type="text" value={configEmail.porta} onChange={(e)=>setConfigEmail({...configEmail, porta: e.target.value})} placeholder="587" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Criptografia</label>
                  <select value={configEmail.secure} onChange={(e)=>setConfigEmail({...configEmail, secure: e.target.value})} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff' }}>
                    <option value="tls">TLS</option>
                    <option value="ssl">SSL</option>
                    <option value="none">Nenhuma</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Usuário / E-mail</label>
                <input type="text" value={configEmail.user} onChange={(e)=>setConfigEmail({...configEmail, user: e.target.value})} placeholder="contato@corretora.com" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Senha de Aplicativo</label>
                <input type="password" value={configEmail.pass} onChange={(e)=>setConfigEmail({...configEmail, pass: e.target.value})} placeholder="********" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <button onClick={() => saveConfig('smtp', configEmail)} className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}><Save size={18} /> Salvar SMTP</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'integracoes' && (
        <div style={{ maxWidth: '800px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Code size={20} color="#f59e0b" /> Widget de Atendimento no Site
            </h2>
            <p style={{ fontSize: '14px', color: '#475569', marginBottom: '16px' }}>
              Copie o código abaixo e cole dentro da tag <code>&lt;head&gt;</code> ou antes de fechar o <code>&lt;/body&gt;</code> na sua Landing Page. Isso irá criar o balãozinho de chat no canto da tela que envia mensagens direto para o robô.
            </p>
            <div style={{ position: 'relative' }}>
              <pre style={{ backgroundColor: '#1e293b', color: '#f8fafc', padding: '16px', borderRadius: '8px', overflowX: 'auto', fontSize: '13px' }}>
                {widgetCode}
              </pre>
              <button 
                onClick={() => { navigator.clipboard.writeText(widgetCode); alert('Copiado!'); }}
                style={{ position: 'absolute', top: '12px', right: '12px', padding: '4px 8px', backgroundColor: '#3b82f6', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
              >
                Copiar
              </button>
            </div>
          </div>

          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Database size={20} color="#10b981" /> Gateways de Pagamento (Fase 2)
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Asaas (API Token)</label>
                <input type="password" value={configPagamentos.asaas_token} onChange={(e)=>setConfigPagamentos({...configPagamentos, asaas_token: e.target.value})} placeholder="$aact_..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Stripe Public Key</label>
                  <input type="text" value={configPagamentos.stripe_public} onChange={(e)=>setConfigPagamentos({...configPagamentos, stripe_public: e.target.value})} placeholder="pk_test_..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Stripe Secret Key</label>
                  <input type="password" value={configPagamentos.stripe_secret} onChange={(e)=>setConfigPagamentos({...configPagamentos, stripe_secret: e.target.value})} placeholder="sk_test_..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Mercado Pago (Access Token)</label>
                <input type="password" value={configPagamentos.mercadopago_token} onChange={(e)=>setConfigPagamentos({...configPagamentos, mercadopago_token: e.target.value})} placeholder="APP_USR-..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <button onClick={() => saveConfig('pagamentos', configPagamentos)} className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}><Save size={18} /> Salvar Chaves de Pagamento</button>
            </div>
          </div>

          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Phone size={20} color="#ec4899" /> Telefonia (Twilio)
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Account SID</label>
                <input type="password" value={configTwilio.accountSid} onChange={(e)=>setConfigTwilio({...configTwilio, accountSid: e.target.value})} placeholder="AC..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Auth Token / API Secret</label>
                <input type="password" value={configTwilio.authToken} onChange={(e)=>setConfigTwilio({...configTwilio, authToken: e.target.value})} placeholder="********" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Phone Number (De)</label>
                <input type="text" value={configTwilio.phoneNumber} onChange={(e)=>setConfigTwilio({...configTwilio, phoneNumber: e.target.value})} placeholder="+1234567890" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>TwiML App SID</label>
                <input type="password" value={configTwilio.twimlAppSid} onChange={(e)=>setConfigTwilio({...configTwilio, twimlAppSid: e.target.value})} placeholder="AP..." style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <button onClick={() => saveConfig('twilio', configTwilio)} className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}><Save size={18} /> Salvar Chaves do Twilio</button>
              </div>
            </div>
          </div>

        </div>
      )}

      {activeTab === 'banco' && (
        <div style={{ maxWidth: '800px' }}>
          <div className="config-card" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
              <div style={{ backgroundColor: '#eff6ff', padding: '16px', borderRadius: '12px' }}>
                <Database size={32} color="var(--primary-color)" />
              </div>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: 0 }}>Importador Alice (CSV)</h2>
                <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>Injete as tabelas de preços e hospitais.</p>
              </div>
            </div>
            <div style={{ border: '2px dashed #cbd5e1', padding: '32px', borderRadius: '12px', backgroundColor: '#f8fafc', textAlign: 'center' }}>
              <input type="file" id="fileImport" accept=".csv" onChange={handleFileChange} style={{ display: 'none' }} />
              <label htmlFor="fileImport" style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer' }}>
                <Upload size={48} color="#94a3b8" style={{ marginBottom: '16px' }} />
                <span style={{ fontSize: '16px', fontWeight: 600, color: '#334155' }}>{file ? file.name : 'Selecionar a planilha CSV'}</span>
              </label>
            </div>
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={handleImport} disabled={loading || !file} style={{ padding: '12px 24px' }}>
                {loading ? 'Processando...' : 'Iniciar Importação'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
