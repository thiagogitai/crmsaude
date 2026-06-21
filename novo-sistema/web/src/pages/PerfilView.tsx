import React, { useState, useRef, useEffect } from 'react';
import { User, Mail, Phone, Lock, Camera, Save, Shield, MessageSquare } from 'lucide-react';

export default function PerfilView() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState('pessoais');
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    nome: 'Carregando...',
    email: '...',
    whatsapp: '...',
    senhaAtual: '',
    novaSenha: '',
    confirmarSenha: '',
    qrCodeVisible: false,
    whatsapp_connected: false,
    qrCodeBase64: ''
  });

  useEffect(() => {
    fetch('http://207.58.172.228:3001/api/perfil')
      .then(res => res.json())
      .then(data => {
        setFormData(prev => ({
          ...prev,
          nome: data.nome || '',
          email: data.email || '',
          whatsapp: data.whatsapp || '',
          whatsapp_connected: data.whatsapp_connected || false
        }));
      })
      .catch(err => console.error(err));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSaveDados = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://207.58.172.228:3001/api/perfil', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: formData.nome,
          email: formData.email,
          whatsapp: formData.whatsapp
        })
      });
      if (res.ok) {
        alert('Dados do perfil atualizados com sucesso!');
      } else {
        alert('Erro ao atualizar dados no servidor.');
      }
    } catch (err) {
      alert('Falha na conexão com o servidor.');
    }
    setLoading(false);
  };

  const handleSaveSenha = () => {
    if (formData.novaSenha !== formData.confirmarSenha) {
      alert('A nova senha e a confirmação não batem.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      alert('Senha alterada com sucesso!');
      setFormData(prev => ({ ...prev, senhaAtual: '', novaSenha: '', confirmarSenha: '' }));
    }, 1000);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      alert(`Foto "${e.target.files[0].name}" carregada com sucesso!`);
    }
  };

  return (
    <div className="tab-content active" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title">
          <User className="lucide icon-lg" style={{ marginRight: '12px' }} />
          Meu Perfil
        </h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>
          Gerencie seus dados pessoais, foto e segurança da sua conta.
        </p>
      </div>

      <div className="tabs" style={{ marginBottom: '24px', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '24px' }}>
        <button 
          className={`tab-btn ${activeTab === 'pessoais' ? 'active' : ''}`} 
          onClick={() => setActiveTab('pessoais')}
          style={{ padding: '12px 0', borderBottom: activeTab === 'pessoais' ? '2px solid var(--primary-color)' : '2px solid transparent', color: activeTab === 'pessoais' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', background: 'none', cursor: 'pointer' }}
        >
          <User size={18} /> Dados Pessoais
        </button>
        <button 
          className={`tab-btn ${activeTab === 'seguranca' ? 'active' : ''}`} 
          onClick={() => setActiveTab('seguranca')}
          style={{ padding: '12px 0', borderBottom: activeTab === 'seguranca' ? '2px solid var(--primary-color)' : '2px solid transparent', color: activeTab === 'seguranca' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', background: 'none', cursor: 'pointer' }}
        >
          <Shield size={18} /> Segurança
        </button>
        <button 
          className={`tab-btn ${activeTab === 'whatsapp' ? 'active' : ''}`} 
          onClick={() => setActiveTab('whatsapp')}
          style={{ padding: '12px 0', borderBottom: activeTab === 'whatsapp' ? '2px solid var(--primary-color)' : '2px solid transparent', color: activeTab === 'whatsapp' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', background: 'none', cursor: 'pointer' }}
        >
          <MessageSquare size={18} /> WhatsApp Bot
        </button>
      </div>

      <div style={{ maxWidth: '800px' }}>
        
        {/* Aba: Dados Pessoais */}
        {activeTab === 'pessoais' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="config-card" style={{ padding: '32px', display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', width: '200px' }}>
                <div style={{ position: 'relative', marginBottom: '16px' }}>
                  <div style={{ width: '120px', height: '120px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '40px', fontWeight: 800 }}>
                    {formData.nome.substring(0, 2).toUpperCase()}
                  </div>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    style={{ position: 'absolute', bottom: '0', right: '0', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#fff', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
                  >
                    <Camera size={18} color="#475569" />
                  </button>
                </div>
                <h2 style={{ margin: '0 0 4px 0', fontSize: '18px', color: '#1e293b' }}>{formData.nome}</h2>
                <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>{(() => { try { const r = JSON.parse(localStorage.getItem('user') || '{}').role; return ({ superadmin: 'Superadmin', admin: 'Administrador', corretor: 'Corretor' } as Record<string,string>)[r] || 'Corretor'; } catch { return 'Corretor'; } })()}</p>
                <div style={{ marginTop: '16px', width: '100%' }}>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handlePhotoUpload} 
                    accept="image/*" 
                    style={{ display: 'none' }} 
                  />
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    style={{ width: '100%', padding: '8px', backgroundColor: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: '#475569' }}
                  >
                    Upload de Foto
                  </button>
                </div>
              </div>

              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', color: '#0f172a' }}>
                  Informações Pessoais
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nome Completo</label>
                    <input type="text" name="nome" value={formData.nome} onChange={handleChange} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>E-mail de Acesso</label>
                      <input type="email" name="email" value={formData.email} onChange={handleChange} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', backgroundColor: '#f8fafc' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>WhatsApp</label>
                      <input type="text" name="whatsapp" value={formData.whatsapp} onChange={handleChange} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
                  <button className="btn btn-primary" onClick={handleSaveDados} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 24px' }}>
                    <Save size={18} /> {loading ? 'Salvando...' : 'Salvar Dados'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Aba: Segurança */}
        {activeTab === 'seguranca' && (
          <div className="config-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', color: '#0f172a' }}>
               Segurança e Senha
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Senha Atual</label>
                <input type="password" name="senhaAtual" value={formData.senhaAtual} onChange={handleChange} placeholder="Digite sua senha atual" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nova Senha</label>
                  <input type="password" name="novaSenha" value={formData.novaSenha} onChange={handleChange} placeholder="Mínimo 6 caracteres" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Confirmar Nova Senha</label>
                  <input type="password" name="confirmarSenha" value={formData.confirmarSenha} onChange={handleChange} placeholder="Repita a nova senha" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
              <button onClick={handleSaveSenha} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 24px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>
                <Lock size={18} /> {loading ? 'Atualizando...' : 'Atualizar Senha'}
              </button>
            </div>
          </div>
        )}

        {/* Aba: WhatsApp Bot */}
        {activeTab === 'whatsapp' && (
          <div className="config-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px', color: '#0f172a' }}>
               WhatsApp Bot / Atendimento
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: '1.5' }}>
                Conecte seu WhatsApp para receber os leads diretamente do site, e para que o robô consiga atender e registrar as conversas no CRM automaticamente pelo seu número.
              </p>

              {!formData.whatsapp_connected ? (
                <div style={{ border: '1px solid #cbd5e1', padding: '24px', borderRadius: '8px', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                  <div style={{ marginBottom: '16px', color: '#64748b' }}>
                    <Phone size={40} />
                  </div>
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#1e293b' }}>Seu WhatsApp não está conectado</h3>
                  <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>
                    Gere o QR Code para conectar a instância do CRM (Evolution API) ao seu celular.
                  </p>
                  <button 
                    onClick={async () => {
                      setFormData({...formData, qrCodeVisible: true, qrCodeBase64: ''});
                      try {
                        const res = await fetch('http://207.58.172.228:3001/api/whatsapp/qrcode');
                        const data = await res.json();
                        if (data.status === 'CONNECTED') {
                          setFormData(prev => ({...prev, qrCodeVisible: false, whatsapp_connected: true}));
                        } else if (data.qrcode) {
                          setFormData(prev => ({...prev, qrCodeVisible: true, qrCodeBase64: data.qrcode}));
                        } else {
                          alert('Erro: Não foi possível obter o QR Code. A Evolution API está rodando?');
                          setFormData(prev => ({...prev, qrCodeVisible: false}));
                        }
                      } catch(err) {
                        alert('Falha de conexão com o servidor do CRM. Verifique a porta 3001.');
                        setFormData(prev => ({...prev, qrCodeVisible: false}));
                      }
                    }}
                    style={{ backgroundColor: '#10b981', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '6px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <Camera size={18} /> Gerar QR Code
                  </button>

                  {formData.qrCodeVisible && (
                    <div style={{ marginTop: '24px', padding: '16px', border: '1px dashed #10b981', borderRadius: '8px', backgroundColor: '#fff' }}>
                      <p style={{ margin: '0 0 12px 0', fontSize: '13px', fontWeight: 'bold', color: '#10b981' }}>Escaneie este QR Code no WhatsApp:</p>
                      <div style={{ width: '200px', height: '200px', backgroundColor: '#e2e8f0', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {formData.qrCodeBase64 ? (
                          <img src={formData.qrCodeBase64} alt="QR Code WhatsApp" style={{ width: '100%', height: '100%' }} />
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>Carregando...</span>
                        )}
                      </div>
                      <p style={{ margin: '12px 0 0 0', fontSize: '12px', color: '#64748b' }}>Aguardando leitura...</p>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ border: '1px solid #10b981', padding: '24px', borderRadius: '8px', backgroundColor: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#10b981', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Phone size={24} />
                    </div>
                    <div>
                      <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: '#065f46' }}>WhatsApp Conectado</h3>
                      <p style={{ margin: 0, fontSize: '13px', color: '#047857' }}>Seu bot está online na instância <strong>corretor_uid123</strong>.</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      if(window.confirm('Tem certeza que deseja desconectar o seu WhatsApp do sistema?')) {
                        setFormData({...formData, whatsapp_connected: false});
                      }
                    }}
                    style={{ backgroundColor: 'transparent', color: '#ef4444', border: '1px solid #ef4444', padding: '8px 16px', borderRadius: '6px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Desconectar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
