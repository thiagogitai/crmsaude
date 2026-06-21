import React, { useState } from 'react';
import { ShieldCheck, FileText, Cookie, AlertTriangle, Save } from 'lucide-react';

export default function LGPDView() {
  const [activeTab, setActiveTab] = useState('termos');

  return (
    <div className="tab-content active" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '32px' }}>
        <h1 className="view-title">
          <ShieldCheck className="lucide icon-lg" style={{ marginRight: '12px' }} />
          LGPD & Privacidade
        </h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>
          Gerencie a conformidade da sua corretora, políticas de privacidade e aviso de cookies no site.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '16px', borderBottom: '1px solid #e2e8f0', marginBottom: '32px' }}>
        <button 
          onClick={() => setActiveTab('termos')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'termos' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'termos' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer' }}
        >
          Termos e Condições
        </button>
        <button 
          onClick={() => setActiveTab('cookies')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'cookies' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'cookies' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer' }}
        >
          Gestão de Cookies (Site)
        </button>
        <button 
          onClick={() => setActiveTab('logs')}
          style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: activeTab === 'logs' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'logs' ? 'var(--primary-color)' : '#64748b', fontWeight: 600, fontSize: '15px', cursor: 'pointer' }}
        >
          Auditoria e Exclusão
        </button>
      </div>

      {/* Tab Termos */}
      {activeTab === 'termos' && (
        <div className="config-card" style={{ padding: '32px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} color="#3b82f6" /> Política de Privacidade do CRM
          </h2>
          <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
            Este texto será exibido no rodapé do sistema e nos e-mails enviados aos clientes. Ele define como você trata os dados médicos e pessoais.
          </p>
          <textarea 
            style={{ width: '100%', height: '300px', padding: '16px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', lineHeight: '1.5', fontFamily: 'monospace' }}
            defaultValue={`Política de Privacidade e Tratamento de Dados Médicos Sensíveis

A Corretora coleta e armazena os dados dos clientes estritamente para o propósito de simulação, cotação e contratação de Planos de Saúde ou Odontológicos. 

Toda a informação preenchida no formulário de saúde (DPS) é criptografada e trafegada de forma segura para as Operadoras (Ex: SulAmérica, Bradesco, Amil).
Não compartilhamos nem vendemos dados para terceiros. O cliente pode, a qualquer momento, solicitar a exclusão definitiva dos seus dados em nossa base (Direito ao Esquecimento).`}
          />
          <button className="btn btn-primary" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px' }}><Save size={18} /> Salvar Política</button>
        </div>
      )}

      {/* Tab Cookies */}
      {activeTab === 'cookies' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px' }}>
          <div className="config-card" style={{ padding: '32px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Cookie size={20} color="#f59e0b" /> Banner de Cookies
            </h2>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '24px' }}>
              Personalize o texto do aviso de cookies que aparecerá no site e nos formulários públicos de captura de leads.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Habilitar Banner no Site Público?</label>
                <select style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <option>Sim, exibir banner</option>
                  <option>Não</option>
                </select>
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Texto do Banner</label>
                <textarea 
                  style={{ width: '100%', height: '80px', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                  defaultValue="Nós utilizamos cookies para melhorar sua experiência. Ao prosseguir, você concorda com a nossa Política de Privacidade."
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Cor do Botão "Aceitar"</label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <input type="color" defaultValue="#10b981" style={{ width: '40px', height: '40px', padding: '0', cursor: 'pointer', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                  <span style={{ fontSize: '13px', color: '#64748b' }}>Recomendamos usar uma cor que chame atenção.</span>
                </div>
              </div>
              
              <button className="btn btn-primary" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '8px', width: 'fit-content' }}><Save size={18} /> Salvar Configuração de Cookies</button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Auditoria */}
      {activeTab === 'logs' && (
        <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
          <div style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fff' }}>
            <div>
              <h2 style={{ fontSize: '18px', margin: '0 0 4px 0' }}>Logs de Consentimento e Exclusão</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Histórico inalterável para comprovação em caso de auditoria.</p>
            </div>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: '#64748b' }}>Data/Hora</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: '#64748b' }}>IP do Usuário</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: '#64748b' }}>Ação Realizada</th>
                <th style={{ padding: '16px 24px', fontSize: '13px', color: '#64748b' }}>Motivo</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '16px 24px', fontSize: '13px' }}>05/06/2026 14:32:11</td>
                <td style={{ padding: '16px 24px', fontSize: '13px', fontFamily: 'monospace' }}>189.44.12.99</td>
                <td style={{ padding: '16px 24px', fontSize: '13px' }}><span style={{ color: '#10b981', fontWeight: 600 }}>Consentimento (Aceite de Cookies)</span></td>
                <td style={{ padding: '16px 24px', fontSize: '13px', color: '#475569' }}>Acesso ao Site Principal</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '16px 24px', fontSize: '13px' }}>04/06/2026 09:15:00</td>
                <td style={{ padding: '16px 24px', fontSize: '13px', fontFamily: 'monospace' }}>Solicitado via Suporte</td>
                <td style={{ padding: '16px 24px', fontSize: '13px' }}><span style={{ color: '#ef4444', fontWeight: 600 }}>Exclusão de Dados (Anomização)</span></td>
                <td style={{ padding: '16px 24px', fontSize: '13px', color: '#475569' }}>Cliente "Roberto Nunes" solicitou direito ao esquecimento</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
