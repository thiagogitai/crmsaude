import React, { useState } from 'react';
import { User, MapPin, Building, Briefcase, Plus, Save, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function CadastroLeadView() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    whatsapp: '',
    email: '',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
    profissao: '',
    renda: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCepBlur = async () => {
    const cep = formData.cep.replace(/\D/g, '');
    if (cep.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const data = await res.json();
        if (!data.erro) {
          setFormData(prev => ({
            ...prev,
            logradouro: data.logradouro,
            bairro: data.bairro,
            cidade: data.localidade,
            uf: data.uf
          }));
        }
      } catch (error) {
        console.error("Erro ao buscar CEP", error);
      }
    }
  };

  const handleSave = async () => {
    if (!formData.nome || !formData.whatsapp) {
      alert("Nome e WhatsApp são obrigatórios!");
      return;
    }
    
    setLoading(true);
    // Simula salvamento
    setTimeout(() => {
      setLoading(false);
      alert('Lead cadastrado com sucesso! As coordenadas geográficas foram calculadas em segundo plano.');
      navigate('/painel/crm');
    }, 1500);
  };

  return (
    <div className="tab-content active" style={{ padding: '24px' }}>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
        <button 
          onClick={() => navigate('/painel/crm')}
          style={{ width: '40px', height: '40px', borderRadius: '50%', border: '1px solid #cbd5e1', backgroundColor: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
          <ChevronLeft size={20} color="#475569" />
        </button>
        <div>
          <h1 className="view-title" style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: 0 }}>
            Novo Cliente / Lead
          </h1>
          <p className="subtitle" style={{ margin: '4px 0 0 0' }}>Preencha os dados abaixo para iniciar um atendimento.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        
        {/* Bloco 1: Dados Pessoais */}
        <div className="config-card" style={{ padding: '32px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={20} color="var(--primary-color)" /> Dados Pessoais e Contato
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Nome Completo *</label>
              <input type="text" name="nome" value={formData.nome} onChange={handleChange} placeholder="Ex: João da Silva" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
            </div>
            
            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>WhatsApp *</label>
                <input type="text" name="whatsapp" value={formData.whatsapp} onChange={handleChange} placeholder="(11) 99999-9999" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>E-mail</label>
                <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="joao@email.com" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>CPF / CNPJ</label>
              <input type="text" name="cpf" value={formData.cpf} onChange={handleChange} placeholder="000.000.000-00" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
            </div>
            
            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Profissão</label>
                <input type="text" name="profissao" value={formData.profissao} onChange={handleChange} placeholder="Ex: Engenheiro" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Bloco 2: Endereço Inteligente */}
        <div className="config-card" style={{ padding: '32px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MapPin size={20} color="#10b981" /> Endereço Residencial/Comercial
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>Digite o CEP para buscar a rua automaticamente. A geolocalização da venda será feita em segundo plano sem que você precise digitar coordenadas.</p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>CEP</label>
                <input type="text" name="cep" value={formData.cep} onChange={handleChange} onBlur={handleCepBlur} placeholder="00000-000" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
              <div style={{ flex: 2 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Cidade</label>
                <input type="text" name="cidade" value={formData.cidade} onChange={handleChange} placeholder="São Paulo" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', backgroundColor: '#f8fafc' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Logradouro (Rua, Av)</label>
              <input type="text" name="logradouro" value={formData.logradouro} onChange={handleChange} placeholder="Rua das Flores" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', backgroundColor: '#f8fafc' }} />
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Número</label>
                <input type="text" name="numero" value={formData.numero} onChange={handleChange} placeholder="123" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }} />
              </div>
              <div style={{ flex: 2 }}>
                <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Bairro</label>
                <input type="text" name="bairro" value={formData.bairro} onChange={handleChange} placeholder="Centro" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', backgroundColor: '#f8fafc' }} />
              </div>
            </div>
          </div>
        </div>

      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
        <button 
          className="btn btn-primary" 
          style={{ padding: '16px 40px', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--primary-color)' }}
          onClick={handleSave}
          disabled={loading}
        >
          {loading ? 'Salvando...' : <><Save size={20} /> Salvar Cliente e Ir para o CRM</>}
        </button>
      </div>

    </div>
  );
}
