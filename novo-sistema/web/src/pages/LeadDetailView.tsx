import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { User, Phone, Mail, MapPin, Calendar, Clock, FileText, Upload, Download, Trash2, Activity, ArrowLeft, Send, Users, Edit3, Save, X, Plus, PhoneCall, PhoneOff, Eye, EyeOff, Database } from 'lucide-react';
import { Device } from '@twilio/voice-sdk';

export default function LeadDetailView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('info'); // ged, info, historico, dependentes
  const [lead, setLead] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [userRole, setUserRole] = useState('corretor');
  const [esconderTelefone, setEsconderTelefone] = useState(false);

  // Pagamentos / Financeiro
  const [pagamentos, setPagamentos] = useState<any[]>([]);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [payValor, setPayValor] = useState('');
  const [payDesc, setPayDesc] = useState('Serviços de Corretagem');
  const [payGateway, setPayGateway] = useState('asaas');
  const [payLoading, setPayLoading] = useState(false);
  const [payLink, setPayLink] = useState('');

  // Twilio WebRTC
  const [device, setDevice] = useState<Device | null>(null);
  const [callStatus, setCallStatus] = useState('idle'); // idle, ready, connecting, active
  const [currentCall, setCurrentCall] = useState<any>(null);
  const [chamadas, setChamadas] = useState<any[]>([]);

  // Inicializa o Twilio Device
  const initTwilio = async () => {
    try {
      const res = await fetch(`http://207.58.172.228:3001/api/twilio/token`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      if (data.token) {
        const newDevice = new Device(data.token, { codecPreferences: ['opus', 'pcmu'], fakeLocalDTMF: true });
        newDevice.on('ready', () => setCallStatus('ready'));
        newDevice.on('error', (err) => console.error('Twilio Error:', err));
        newDevice.register();
        setDevice(newDevice);
      }
    } catch (err) {
      console.error('Falha ao inicializar Twilio', err);
    }
  };

  useEffect(() => {
    initTwilio();
    return () => { if (device) device.destroy(); };
  }, []);

  const makeCall = async () => {
    if (!device || !lead?.whatsapp) return;
    setCallStatus('connecting');
    const call = await device.connect({ params: { To: lead.whatsapp } });
    
    call.on('accept', () => setCallStatus('active'));
    call.on('disconnect', () => setCallStatus('ready'));
    call.on('cancel', () => setCallStatus('ready'));
    call.on('reject', () => setCallStatus('ready'));
    setCurrentCall(call);
  };

  const hangupCall = () => {
    if (device) device.disconnectAll();
    setCallStatus('ready');
  };

  // GED — documentos do cliente
  const API = 'http://207.58.172.228:3001';
  const [docs, setDocs] = useState<any[]>([]);
  const [tipos, setTipos] = useState<any[]>([]);
  const [pend, setPend] = useState<any>({ pendentes: [], total: 0, enviados: 0 });
  const [tipoUpload, setTipoUpload] = useState('');
  const carregarDocs = () => {
    fetch(`${API}/leads/${id}/documentos`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setDocs(d)).catch(() => {});
    fetch(`${API}/leads/${id}/pendencias`).then(r => r.ok ? r.json() : null).then(d => d && setPend(d)).catch(() => {});
  };
  useEffect(() => {
    fetch(`${API}/tipos-documento`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setTipos(d)).catch(() => {});
    carregarDocs();
  }, [id]);
  const enviarDoc = async (file: File) => {
    const fd = new FormData(); fd.append('arquivo', file); if (tipoUpload) fd.append('tipo_documento_id', tipoUpload);
    const res = await fetch(`${API}/leads/${id}/documentos`, { method: 'POST', body: fd });
    if (res.ok) { setTipoUpload(''); carregarDocs(); } else alert('Erro ao enviar documento.');
  };
  const excluirDoc = async (docId: string) => {
    if (!window.confirm('Excluir este documento?')) return;
    await fetch(`${API}/documentos/${docId}`, { method: 'DELETE' });
    carregarDocs();
  };

  // Estados dos Dependentes
  const [dependentes, setDependentes] = useState<any[]>([]);
  const [novoDepNome, setNovoDepNome] = useState('');
  const [novoDepGrau, setNovoDepGrau] = useState('Cônjuge');
  const [novoDepNasc, setNovoDepNasc] = useState('');
  const [novoDepCpf, setNovoDepCpf] = useState('');

  const [formData, setFormData] = useState({
    cpf: '',
    nascimento: '',
    endereco: '',
    cep: '',
    profissao: '',
    nomeCompleto: ''
  });

  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      if (u && u.role) setUserRole(u.role);
    } catch {}

    fetch('http://207.58.172.228:3001/config/visual', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    .then(r => r.json())
    .then(d => {
      if (d && d.esconder_telefone) setEsconderTelefone(true);
    })
    .catch(() => {});

    // Busca do Lead (dados reais; sem mock)
    fetch(`http://207.58.172.228:3001/leads/${id}`)
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
         setLead(data);
         setFormData(prev => ({ ...prev, nomeCompleto: data.nome || '', cpf: '', nascimento: '', endereco: '', cep: '', profissao: '' }));
      })
      .catch(() => setLead({ id, nome: 'Lead não encontrado', _erro: true }));
      
    // Carregar pagamentos
    fetch(`http://207.58.172.228:3001/leads/${id}/pagamentos`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    }).then(r => r.json()).then(d => Array.isArray(d) && setPagamentos(d)).catch(()=>{});
    
    // Carregar chamadas
    fetch(`http://207.58.172.228:3001/leads/${id}/chamadas`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    }).then(r => r.json()).then(d => Array.isArray(d) && setChamadas(d)).catch(()=>{});
  }, [id]);

  const togglePrivacidade = async () => {
    if (userRole !== 'admin' && userRole !== 'superadmin') return;
    const novoStatus = !esconderTelefone;
    setEsconderTelefone(novoStatus);
    try {
      // Puxa as configurações atuais para não sobrescrever
      const res = await fetch(`http://207.58.172.228:3001/config/visual`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const dataAtual = await res.json();
      
      await fetch(`http://207.58.172.228:3001/config/visual`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ ...dataAtual, esconder_telefone: novoStatus })
      });
    } catch(err) {
      console.error('Erro ao salvar privacidade', err);
    }
  };

  const handleGerarCobranca = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayLoading(true);
    setPayLink('');
    try {
      const res = await fetch(`http://207.58.172.228:3001/pagamentos/gerar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ lead_id: id, valor: payValor, descricao: payDesc, gateway: payGateway })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setPayLink(data.link_pagamento);
      // Reload pagamentos
      fetch(`http://207.58.172.228:3001/leads/${id}/pagamentos`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      }).then(r => r.json()).then(d => Array.isArray(d) && setPagamentos(d)).catch(()=>{});
    } catch(err: any) {
      alert("Erro ao gerar: " + err.message);
    } finally {
      setPayLoading(false);
    }
  };
  const handleSaveInfo = () => {
    setIsEditing(false);
    alert('Dados salvos com sucesso!');
  };

  const maskPhone = (phone: string) => {
    if (!phone) return '';
    if (userRole === 'corretor' && esconderTelefone) {
      if (phone.length >= 8) {
        return phone.substring(0, 4) + '****' + phone.substring(phone.length - 4);
      }
      return '****';
    }
    return phone;
  };

  const handleAddDependente = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoDepNome) return;
    setDependentes([...dependentes, {
      id: Date.now(),
      nome: novoDepNome,
      grau: novoDepGrau,
      nascimento: novoDepNasc,
      cpf: novoDepCpf
    }]);
    setNovoDepNome(''); setNovoDepCpf(''); setNovoDepNasc('');
    alert('Dependente adicionado!');
  };

  if (!lead) return <div style={{ padding: '24px' }}>Carregando Dossiê...</div>;

  return (
    <div className="tab-content active" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      
      {/* Botão Voltar */}
      <div style={{ marginBottom: '24px' }}>
        <button 
          onClick={() => navigate('/painel/crm')}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontWeight: 600 }}
        >
          <ArrowLeft size={18} /> Voltar para o Funil
        </button>
      </div>

      {/* Cabeçalho do Perfil */}
      <div className="config-card" style={{ padding: '32px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', fontWeight: 800 }}>
            {formData.nomeCompleto.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 style={{ margin: '0 0 8px 0', fontSize: '24px', color: '#0f172a' }}>{formData.nomeCompleto}</h1>
            <div style={{ display: 'flex', gap: '16px', color: '#64748b', fontSize: '14px' }}>
              <button 
                onClick={callStatus === 'active' || callStatus === 'connecting' ? hangupCall : makeCall} 
                style={{ display: 'flex', alignItems: 'center', gap: '6px', background: callStatus === 'active' ? '#ef4444' : '#10b981', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}
                title={callStatus === 'ready' || callStatus === 'idle' ? 'Ligar via WebRTC' : 'Desligar'}
              >
                {callStatus === 'active' || callStatus === 'connecting' ? <PhoneOff size={14} /> : <PhoneCall size={14} />} 
                {callStatus === 'active' ? 'Em Chamada...' : callStatus === 'connecting' ? 'Chamando...' : maskPhone(lead.whatsapp)}
              </button>
              {(userRole === 'admin' || userRole === 'superadmin') && (
                <button 
                  onClick={togglePrivacidade}
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  title={esconderTelefone ? "Mostrar telefone para corretores" : "Ocultar telefone para corretores"}
                >
                  {esconderTelefone ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              )}
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Mail size={16} /> {lead.email || 'Sem email'}</span>
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px', textTransform: 'uppercase', fontWeight: 600 }}>Fase Atual</div>
          <span style={{ backgroundColor: '#f3e8ff', color: '#7e22ce', padding: '6px 12px', borderRadius: '8px', fontSize: '14px', fontWeight: 700 }}>
            Documentação
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '16px', borderBottom: '1px solid #e2e8f0', marginBottom: '32px', overflowX: 'auto' }}>
        <button 
          onClick={() => setActiveTab('info')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'info' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'info' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
        >
          <User size={18} /> Informações
        </button>
        <button 
          onClick={() => setActiveTab('dependentes')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'dependentes' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'dependentes' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
        >
          <Users size={18} /> Beneficiários / Dependentes
        </button>
        <button 
          onClick={() => setActiveTab('historico')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'historico' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'historico' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
        >
          <Activity size={18} /> Histórico (Timeline)
        </button>
        <button 
          onClick={() => setActiveTab('ged')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'ged' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'ged' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
        >
          <FileText size={18} /> Documentos (GED)
        </button>
      </div>

      {/* Aba de Informações */}
      {activeTab === 'info' && (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>
          <div className="config-card" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: '#0f172a' }}>Dados Pessoais</h2>
              {!isEditing ? (
                <button onClick={() => setIsEditing(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: 'var(--primary-color)', fontWeight: 600, cursor: 'pointer' }}>
                  <Edit3 size={16} /> Editar Dados
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => setIsEditing(false)} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '6px', color: '#64748b', fontWeight: 600, cursor: 'pointer' }}>
                    <X size={14} /> Cancelar
                  </button>
                  <button onClick={handleSaveInfo} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--primary-color)', border: 'none', padding: '6px 12px', borderRadius: '6px', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
                    <Save size={14} /> Salvar
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Nome Completo</label>
                {isEditing ? 
                  <input value={formData.nomeCompleto} onChange={e=>setFormData({...formData, nomeCompleto: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.nomeCompleto}</div>
                }
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>CPF / CNPJ</label>
                {isEditing ? 
                  <input value={formData.cpf} onChange={e=>setFormData({...formData, cpf: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.cpf}</div>
                }
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Data de Nascimento</label>
                {isEditing ? 
                  <input value={formData.nascimento} onChange={e=>setFormData({...formData, nascimento: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.nascimento}</div>
                }
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>CEP</label>
                {isEditing ? 
                  <input value={formData.cep} onChange={e=>setFormData({...formData, cep: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.cep}</div>
                }
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Endereço Completo</label>
                {isEditing ? 
                  <input value={formData.endereco} onChange={e=>setFormData({...formData, endereco: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.endereco}</div>
                }
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Profissão (Qualificação)</label>
                {isEditing ? 
                  <input value={formData.profissao} onChange={e=>setFormData({...formData, profissao: e.target.value})} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} /> : 
                  <div style={{ fontSize: '14px', fontWeight: 500, color: '#334155' }}>{formData.profissao}</div>
                }
              </div>
            </div>
          </div>

          <div className="config-card" style={{ padding: '32px', backgroundColor: '#f8fafc', height: 'fit-content' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 16px 0', color: '#0f172a' }}>Cotação Ativa</h2>
            <div style={{ padding: '16px', backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Valor Estimado</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#10b981' }}>R$ {lead.valor_estimado?.toLocaleString('pt-BR')}</div>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px' }}
              onClick={() => navigate('/painel/cotador')}
            >
              <FileText size={18} /> Gerar Nova Cotação
            </button>
          </div>
        </div>
      )}

      {/* Aba de Dependentes */}
      {activeTab === 'dependentes' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
          
          <div className="config-card" style={{ padding: '32px', backgroundColor: '#f8fafc' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 16px 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Plus size={18} color="var(--primary-color)" /> Adicionar Dependente
            </h2>
            <form onSubmit={handleAddDependente} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Nome Completo</label>
                <input required value={novoDepNome} onChange={e=>setNovoDepNome(e.target.value)} type="text" style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Grau de Parentesco</label>
                <select value={novoDepGrau} onChange={e=>setNovoDepGrau(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff' }}>
                  <option>Cônjuge</option>
                  <option>Filho(a)</option>
                  <option>Pai/Mãe</option>
                  <option>Funcionário (Empresarial)</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Data de Nascimento</label>
                <input required value={novoDepNasc} onChange={e=>setNovoDepNasc(e.target.value)} type="text" placeholder="DD/MM/AAAA" style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>CPF</label>
                <input value={novoDepCpf} onChange={e=>setNovoDepCpf(e.target.value)} type="text" style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
              </div>
              <button type="submit" className="btn btn-primary" style={{ marginTop: '8px', padding: '10px' }}>Adicionar</button>
            </form>
          </div>

          <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>Vidas Cadastradas ({dependentes.length})</h2>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Nome</th>
                  <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Parentesco</th>
                  <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Nascimento</th>
                  <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>CPF</th>
                  <th style={{ padding: '16px', fontSize: '13px', color: '#64748b', textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {dependentes.length === 0 ? (
                  <tr><td colSpan={5} style={{textAlign:'center', padding:'40px', color:'#94a3b8'}}>Nenhum dependente cadastrado.</td></tr>
                ) : (
                  dependentes.map(dep => (
                    <tr key={dep.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '16px', fontWeight: 600, color: '#334155' }}>{dep.nome}</td>
                      <td style={{ padding: '16px', color: '#64748b' }}><span style={{ backgroundColor: '#f1f5f9', padding: '4px 8px', borderRadius: '4px', fontSize: '12px' }}>{dep.grau}</span></td>
                      <td style={{ padding: '16px', color: '#64748b' }}>{dep.nascimento}</td>
                      <td style={{ padding: '16px', color: '#64748b' }}>{dep.cpf || 'Não informado'}</td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <button onClick={() => setDependentes(dependentes.filter(d => d.id !== dep.id))} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }} title="Remover"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Aba de GED (Documentos) */}
      {activeTab === 'ged' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Upload */}
            <div className="config-card" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}><Upload size={18} /> Enviar documento</h3>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Tipo (opcional)</label>
              <select value={tipoUpload} onChange={e => setTipoUpload(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '12px' }}>
                <option value="">Outro / não especificado</option>
                {tipos.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
              <label className="btn btn-primary" style={{ width: '100%', display: 'flex', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
                <Upload size={18} /> Selecionar arquivo
                <input type="file" style={{ display: 'none' }} onChange={e => e.target.files && enviarDoc(e.target.files[0])} />
              </label>
            </div>

            {/* Pendências (checklist) */}
            <div className="config-card" style={{ padding: '24px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px 0' }}>Pendências</h3>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 14px 0' }}>{pend.enviados}/{pend.total} documentos obrigatórios enviados</p>
              {pend.total === 0 && <span style={{ fontSize: '13px', color: '#94a3b8' }}>Nenhum documento obrigatório no catálogo.</span>}
              {(pend.pendentes || []).map((t: any) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 0', fontSize: '13px', color: '#b45309' }}>
                  <Clock size={15} /> {t.nome}
                </div>
              ))}
              {pend.total > 0 && (pend.pendentes || []).length === 0 && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontSize: '13px', fontWeight: 600 }}><Save size={15} /> Documentação completa!</div>}
            </div>
          </div>

          <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #e2e8f0' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>Cofre Digital do Cliente (GED)</h2>
            </div>
            {docs.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Nenhum documento enviado ainda.</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '14px 16px', fontSize: '13px', color: '#64748b' }}>Arquivo</th>
                    <th style={{ padding: '14px 16px', fontSize: '13px', color: '#64748b' }}>Data</th>
                    <th style={{ padding: '14px 16px', fontSize: '13px', color: '#64748b', textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map(d => (
                    <tr key={d.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 500, color: '#334155' }}>
                        <FileText size={16} color="#ef4444" /> {d.nome_arquivo}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#64748b', fontSize: '13px' }}>{new Date(d.created_at).toLocaleDateString('pt-BR')}</td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <a href={`${API}${d.arquivo_url}`} target="_blank" rel="noreferrer" style={{ color: '#3b82f6', marginRight: '12px' }} title="Baixar"><Download size={18} /></a>
                        <button onClick={() => excluirDoc(d.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }} title="Excluir"><Trash2 size={18} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Aba Histórico */}
      {activeTab === 'historico' && (
        <div style={{ maxWidth: '800px' }}>
          <div className="config-card" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={20} color="#3b82f6" /> Linha do Tempo e Chamadas
            </h2>
            
            {chamadas && chamadas.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {chamadas.map(c => (
                  <div key={c.id} style={{ display: 'flex', gap: '16px', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '8px', borderLeft: c.status === 'completed' ? '4px solid #10b981' : '4px solid #ef4444' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <PhoneCall size={18} color="#475569" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '14px', color: '#0f172a' }}>Ligação {c.direcao === 'inbound' ? 'Recebida' : 'Realizada'}</strong>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>{new Date(c.criado_em).toLocaleString('pt-BR')}</span>
                      </div>
                      <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#475569' }}>Status: {c.status} • Duração: {c.duracao} seg</p>
                      {c.gravacao_url && (
                        <audio controls style={{ height: '30px', width: '100%', maxWidth: '300px' }}>
                          <source src={c.gravacao_url} type="audio/mpeg" />
                        </audio>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: '14px' }}>Nenhuma chamada ou evento registrado ainda.</p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
