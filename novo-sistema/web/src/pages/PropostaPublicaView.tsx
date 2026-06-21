import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Building2, Check, Printer, FileText, User, Users, MapPin, CheckCircle, Stethoscope, Plus, Trash2, ChevronDown } from 'lucide-react';

const AZUL = '#2563eb';

export default function PropostaPublicaView() {
  const { id } = useParams();
  const [proposta, setProposta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [aprovando, setAprovando] = useState(false);
  const [aprovadoStatus, setAprovadoStatus] = useState(false);
  const [branding, setBranding] = useState<any>(null);
  const [meta, setMeta] = useState<any>({});
  const [assina, setAssina] = useState({ nome: '', cpf: '', whatsapp: '', email: '', endereco: '', nascimento: '', aceite: false });
  const [deps, setDeps] = useState<any[]>([]);
  const [planoIdx, setPlanoIdx] = useState(0);
  const [detalhe, setDetalhe] = useState<number | null>(null);
  const [assinando, setAssinando] = useState(false);

  const inpSt: React.CSSProperties = { padding: '11px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, width: '100%', boxSizing: 'border-box' };
  const inp = (ph: string, val: string, on: (v: string) => void, type = 'text') => (
    <input type={type} value={val} onChange={e => on(e.target.value)} placeholder={ph} style={inpSt} />
  );

  const addDep = () => setDeps(d => [...d, { nome: '', idade: '', parentesco: '', cpf: '' }]);
  const setDep = (i: number, k: string, v: string) => setDeps(d => d.map((x, j) => j === i ? { ...x, [k]: v } : x));
  const delDep = (i: number) => setDeps(d => d.filter((_, j) => j !== i));

  const [etapaAssina, setEtapaAssina] = useState<'form' | 'codigo'>('form');
  const [codigo, setCodigo] = useState('');
  const [loc, setLoc] = useState<any>(null);
  const [numMask, setNumMask] = useState('');

  const pegarLocalizacao = () => new Promise<any>(resolve => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, precisao: Math.round(pos.coords.accuracy) }),
      () => resolve(null), { timeout: 8000, enableHighAccuracy: true }
    );
  });

  // Etapa 1: valida, pega localização e envia o código no WhatsApp
  const enviarCodigo = async (cot: any[]) => {
    const cpfDigits = assina.cpf.replace(/\D/g, '');
    if (!assina.nome.trim()) { alert('Informe seu nome completo.'); return; }
    if (cpfDigits.length !== 11) { alert('Informe um CPF válido (11 dígitos).'); return; }
    if (assina.whatsapp.replace(/\D/g, '').length < 10) { alert('Informe seu WhatsApp com DDD.'); return; }
    if (!assina.aceite) { alert('Marque o aceite das condições.'); return; }
    if (cot.length && (planoIdx < 0 || planoIdx >= cot.length)) { alert('Escolha um plano.'); return; }
    for (let i = 0; i < deps.length; i++) {
      if (!String(deps[i].nome || '').trim()) { alert(`Informe o nome do ${i + 1}º dependente.`); return; }
      if (String(deps[i].cpf || '').replace(/\D/g, '').length !== 11) { alert(`Informe o CPF do ${i + 1}º dependente (11 dígitos) — é obrigatório.`); return; }
    }
    setAssinando(true);
    const l = await pegarLocalizacao(); setLoc(l);
    fetch(`http://207.58.172.228:3001/propostas/${id}/assinatura/enviar-codigo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ whatsapp: assina.whatsapp }) })
      .then(r => r.json()).then(d => { if (d.ok) { setNumMask(d.numero_mascarado || ''); setEtapaAssina('codigo'); } else alert(d.error || 'Erro ao enviar o código.'); setAssinando(false); })
      .catch(() => { alert('Erro de conexão.'); setAssinando(false); });
  };

  // Etapa 2: confirma com o código + grava horário/localização/número
  const confirmarAssinatura = (cot: any[]) => {
    if (codigo.replace(/\D/g, '').length < 6) { alert('Digite o código de 6 dígitos enviado no seu WhatsApp.'); return; }
    const escolhido = cot[planoIdx] ? { operadora: cot[planoIdx].operadora, plano: cot[planoIdx].plano, total: cot[planoIdx].total } : null;
    setAssinando(true);
    fetch(`http://207.58.172.228:3001/propostas/${id}/aprovar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      assinante_nome: assina.nome, assinante_cpf: assina.cpf, assinante_whatsapp: assina.whatsapp, assinante_email: assina.email,
      assinante_endereco: assina.endereco, assinante_nascimento: assina.nascimento, plano_escolhido: escolhido, dependentes: deps,
      codigo, localizacao: loc, aceite: true,
    }) })
      .then(r => r.json()).then(d => { if (d.success) { setAprovadoStatus(true); setProposta((p: any) => ({ ...p, aprovado: true })); } else alert(d.error || 'Erro ao assinar.'); setAssinando(false); })
      .catch(() => { alert('Erro de conexão.'); setAssinando(false); });
  };

  useEffect(() => {
    fetch(`http://207.58.172.228:3001/propostas/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setErro(data.error);
        } else {
          setProposta(data.dados);
          setBranding(data.branding || null);
          setMeta({ validade: data.validade, expirada: data.expirada });
          // pré-preenche os dados do titular e cria linhas de dependentes pelas idades informadas
          const d = data.dados || {};
          setAssina(a => ({ ...a, nome: d.nome || '', whatsapp: d.whatsapp || '' }));
          const idades = String(d.idades || '').split(/[^\d]+/).filter((x: string) => x !== '');
          if (idades.length > 1) setDeps(idades.slice(1).map((idade: string) => ({ nome: '', idade, parentesco: '', cpf: '' })));
          if (d.aprovado) setAprovadoStatus(true);
        }
        setLoading(false);
      })
      .catch(err => {
        setErro('Erro de conexão.');
        setLoading(false);
      });
  }, [id]);

  const handleAprovar = () => {
    if(!window.confirm('Tem certeza que deseja aprovar as condições desta cotação?')) return;
    setAprovando(true);
    fetch(`http://207.58.172.228:3001/propostas/${id}/aprovar`, { method: 'POST' })
      .then(res => res.json())
      .then(data => {
        if(data.success) {
          setAprovadoStatus(true);
          setProposta({...proposta, aprovado: true, aprovado_em: new Date().toISOString()});
        } else {
          alert('Erro ao aprovar proposta.');
        }
        setAprovando(false);
      })
      .catch(() => {
        alert('Erro de conexão ao tentar aprovar.');
        setAprovando(false);
      });
  };

  if (loading) return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>Carregando proposta...</div>;
  if (erro) return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', color: 'red' }}>{erro}</div>;
  if (!proposta) return null;

  const temBeneficiarios = proposta.dependentes && proposta.dependentes.length > 0;
  const clienteDetalhes = proposta.cliente_detalhes || {};
  const corretora = proposta.corretora || { nome: 'Corretora Vidas & Saúde', avatar: '' };

  // ===== Proposta gerada pelo ROBÔ (tem lista de cotação) =====
  if (Array.isArray(proposta.cotacao)) {
    const cot = proposta.cotacao;
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'Inter, sans-serif', paddingBottom: 60 }}>
        <div className="no-print" style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 50 }}>
          <div style={{ fontWeight: 800, color: 'var(--primary-color)' }}>{proposta.nome ? `Proposta de ${proposta.nome}` : 'Sua Proposta'}</div>
          <button onClick={() => window.open(`http://207.58.172.228:3001/propostas/${id}/pdf`, '_blank')} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', background: 'var(--primary-color)', border: 'none', color: '#fff', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
            <Printer size={18} /> Baixar PDF
          </button>
        </div>
        <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 24px' }} className="print-container">
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 32 }}>
            {/* Marca do corretor — ou a do CRM Saúde quando não houver */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 18, borderBottom: '2px solid #f1f5f9', marginBottom: 22 }}>
              {branding?.logo_url
                ? <img src={branding.logo_url} alt="" style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }} />
                : (branding?.corretor_nome
                  ? <div style={{ width: 56, height: 56, borderRadius: 12, background: branding.cor || AZUL, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 22 }}>{(branding.corretor_nome || '?').charAt(0)}</div>
                  : <div style={{ width: 56, height: 56, borderRadius: 12, background: '#0B386A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Stethoscope size={32} strokeWidth={2.5} /></div>)}
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                  {branding?.titulo || branding?.corretor_nome || <><span style={{ fontWeight: 800 }}>CRM</span><span style={{ fontWeight: 400 }}>Saúde</span></>}
                </div>
                <div style={{ fontSize: 13, color: '#64748b' }}>{[branding?.corretor_whatsapp, branding?.corretor_email].filter(Boolean).join(' · ') || 'Plataforma de planos de saúde'}</div>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{ display: 'inline-flex', width: 64, height: 64, borderRadius: 18, background: 'rgba(14,165,233,0.1)', color: 'var(--primary-color)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Building2 size={32} /></div>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0f172a' }}>Orçamento de Plano de Saúde</h1>
              <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 14 }}>{new Date().toLocaleDateString('pt-BR')}</p>
              {meta.validade && !proposta.aprovado && !aprovadoStatus && (
                <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, padding: '6px 12px', borderRadius: 20, background: meta.expirada ? '#fef2f2' : '#fffbeb', color: meta.expirada ? '#b91c1c' : '#b45309', border: `1px solid ${meta.expirada ? '#fecaca' : '#fde68a'}` }}>
                  ⏳ {meta.expirada ? 'Proposta expirada (válida por 24h)' : `Válida até ${new Date(meta.validade).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 28 }}>
              {proposta.nome && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f1f5f9', padding: '6px 14px', borderRadius: 20, fontSize: 13, color: '#475569' }}><User size={14} />{proposta.nome}</span>}
              {proposta.cidade && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f1f5f9', padding: '6px 14px', borderRadius: 20, fontSize: 13, color: '#475569' }}><MapPin size={14} />{proposta.cidade}</span>}
              {proposta.modalidade && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f1f5f9', padding: '6px 14px', borderRadius: 20, fontSize: 13, color: '#475569' }}><Users size={14} />{proposta.modalidade}</span>}
              {proposta.idades && <span style={{ background: '#f1f5f9', padding: '6px 14px', borderRadius: 20, fontSize: 13, color: '#475569' }}>Idades: {proposta.idades}</span>}
            </div>
            {cot.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#94a3b8' }}>Um corretor vai montar as melhores opções e te enviar em instantes.</p>
            ) : (
              <>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', margin: '0 0 12px' }}>Escolha o seu plano 👇</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {cot.map((c: any, i: number) => {
                    const sel = planoIdx === i;
                    const r = c.rede || {};
                    const aberto = detalhe === i;
                    return (
                      <div key={i} style={{ border: sel ? `2px solid ${AZUL}` : '1px solid #e2e8f0', background: sel ? 'rgba(37,99,235,0.04)' : '#fff', borderRadius: 12, overflow: 'hidden' }}>
                        <div onClick={() => setPlanoIdx(i)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', cursor: 'pointer' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span style={{ width: 20, height: 20, borderRadius: '50%', border: sel ? `6px solid ${AZUL}` : '2px solid #cbd5e1', flexShrink: 0 }} />
                            <div>
                              {i === 0 && <span style={{ fontSize: 11, fontWeight: 700, color: AZUL, textTransform: 'uppercase' }}>★ Melhor preço</span>}
                              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{c.operadora} — {c.plano}</div>
                              <div style={{ fontSize: 12, color: '#64748b' }}>{[c.acomodacao, c.abrangencia, c.tabela].filter(Boolean).join(' • ')}</div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 22, fontWeight: 800, color: AZUL }}>R$ {Number(c.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>por mês</div>
                          </div>
                        </div>
                        <div onClick={() => setDetalhe(aberto ? null : i)} style={{ borderTop: '1px solid #f1f5f9', padding: '10px 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, color: AZUL }}>
                          <span>{aberto ? 'Ocultar detalhes' : 'Ver detalhes do plano'}</span>
                          <ChevronDown size={16} style={{ transform: aberto ? 'rotate(180deg)' : 'none' }} />
                        </div>
                        {aberto && (
                          <div style={{ padding: '6px 20px 18px', fontSize: 13, color: '#475569' }}>
                            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
                              <span>🏥 <b>{r.hospitais || 0}</b> hospitais</span>
                              <span>🔬 <b>{r.laboratorios || 0}</b> laboratórios</span>
                              <span>📍 <b>{r.cidades || 0}</b> cidades</span>
                            </div>
                            {r.hospitais_destaque?.length > 0 && <div style={{ marginBottom: 6 }}><b>Hospitais:</b> {r.hospitais_destaque.join(', ')}</div>}
                            {r.laboratorios_destaque?.length > 0 && <div><b>Laboratórios:</b> {r.laboratorios_destaque.join(', ')}</div>}
                            {!r.hospitais && <div style={{ color: '#94a3b8' }}>Rede credenciada sob consulta — o corretor te envia a lista completa.</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {/* Assinatura digital */}
            <div style={{ marginTop: 24, borderTop: '2px solid #f1f5f9', paddingTop: 20 }}>
              {aprovadoStatus || proposta.aprovado ? (
                <div style={{ background: '#dcfce7', color: '#166534', borderRadius: 12, padding: 18 }}>
                  <div style={{ fontWeight: 700, textAlign: 'center' }}><CheckCircle size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} />Proposta assinada com sucesso ✅</div>
                  {proposta.assinatura && (
                    <div style={{ marginTop: 10, fontSize: 12.5, color: '#15803d', display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center' }}>
                      {proposta.assinatura.assinado_em && <div>🕒 {new Date(proposta.assinatura.assinado_em).toLocaleString('pt-BR')}</div>}
                      {proposta.assinatura.numero_confirmado && <div>📱 Confirmado pelo WhatsApp {String(proposta.assinatura.numero_confirmado).slice(0, 4)}****{String(proposta.assinatura.numero_confirmado).slice(-2)}</div>}
                      {proposta.assinatura.localizacao?.lat && <div>📍 Localização registrada ({Number(proposta.assinatura.localizacao.lat).toFixed(4)}, {Number(proposta.assinatura.localizacao.lng).toFixed(4)})</div>}
                    </div>
                  )}
                </div>
              ) : meta.expirada ? (
                <div style={{ textAlign: 'center', background: '#fef2f2', color: '#b91c1c', borderRadius: 12, padding: 18, fontWeight: 700 }}>
                  ⏳ Esta proposta expirou (válida por 24h). Peça uma nova ao seu corretor.
                </div>
              ) : (
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', margin: '0 0 4px' }}>✍️ Assinatura digital</h3>
                  <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748b' }}>Preencha os dados do titular para fechar a contratação. CPF é obrigatório.</p>

                  <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', margin: '0 0 8px' }}>Dados do titular</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {inp('Nome completo *', assina.nome, (v: string) => setAssina({ ...assina, nome: v }))}
                    {inp('CPF * (000.000.000-00)', assina.cpf, (v: string) => setAssina({ ...assina, cpf: v }))}
                    {inp('Telefone / WhatsApp *', assina.whatsapp, (v: string) => setAssina({ ...assina, whatsapp: v }))}
                    {inp('E-mail', assina.email, (v: string) => setAssina({ ...assina, email: v }))}
                    {inp('Data de nascimento', assina.nascimento, (v: string) => setAssina({ ...assina, nascimento: v }), 'date')}
                    {inp('Endereço completo', assina.endereco, (v: string) => setAssina({ ...assina, endereco: v }))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '18px 0 8px' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>Dependentes ({deps.length})</div>
                    <button onClick={addDep} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: AZUL, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}><Plus size={14} /> Adicionar</button>
                  </div>
                  {deps.map((d, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.2fr 1.4fr auto', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                      <input value={d.nome} onChange={e => setDep(i, 'nome', e.target.value)} placeholder={`Nome do ${i + 1}º dependente`} style={inpSt} />
                      <input value={d.idade} onChange={e => setDep(i, 'idade', e.target.value)} placeholder="Idade" style={inpSt} />
                      <input value={d.parentesco} onChange={e => setDep(i, 'parentesco', e.target.value)} placeholder="Parentesco" style={inpSt} />
                      <input value={d.cpf} onChange={e => setDep(i, 'cpf', e.target.value)} placeholder="CPF *" style={inpSt} />
                      <Trash2 size={18} onClick={() => delDep(i)} style={{ cursor: 'pointer', color: '#ef4444' }} />
                    </div>
                  ))}

                  {etapaAssina === 'form' ? (
                    <>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0', fontSize: 13, color: '#475569', cursor: 'pointer' }}>
                        <input type="checkbox" checked={assina.aceite} onChange={e => setAssina({ ...assina, aceite: e.target.checked })} /> Li e aceito as condições desta proposta e autorizo a contratação.
                      </label>
                      <button onClick={() => enviarCodigo(cot)} disabled={assinando} style={{ width: '100%', padding: 14, borderRadius: 10, border: 'none', background: AZUL, color: '#fff', fontWeight: 800, fontSize: 15, cursor: assinando ? 'wait' : 'pointer' }}>{assinando ? 'Enviando código…' : '📲 Enviar código no WhatsApp'}</button>
                      <p style={{ fontSize: 11.5, color: '#94a3b8', textAlign: 'center', marginTop: 8 }}>Para sua segurança, enviaremos um código ao seu WhatsApp para confirmar a assinatura.</p>
                    </>
                  ) : (
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18, marginTop: 8 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>🔐 Confirme o código</div>
                      <div style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>Enviamos um código de 6 dígitos para o WhatsApp <b>{numMask}</b>. Digite abaixo para concluir a assinatura.</div>
                      <input value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" inputMode="numeric" maxLength={6} style={{ ...inpSt, textAlign: 'center', fontSize: 26, letterSpacing: 10, fontWeight: 800 }} />
                      <button onClick={() => confirmarAssinatura(cot)} disabled={assinando} style={{ width: '100%', marginTop: 12, padding: 14, borderRadius: 10, border: 'none', background: AZUL, color: '#fff', fontWeight: 800, fontSize: 15, cursor: assinando ? 'wait' : 'pointer' }}>{assinando ? 'Confirmando…' : '✅ Confirmar e assinar'}</button>
                      <button onClick={() => { setEtapaAssina('form'); setCodigo(''); }} style={{ width: '100%', marginTop: 8, padding: 8, background: 'none', border: 'none', color: '#64748b', fontSize: 13, cursor: 'pointer' }}>‹ Voltar e reenviar o código</button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <p style={{ marginTop: 18, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>Valores estimados sujeitos a confirmação. Um corretor entrará em contato.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, sans-serif', paddingBottom: '100px' }}>
      {/* Header Print */}
      <div className="no-print" style={{ backgroundColor: '#fff', borderBottom: '1px solid #e2e8f0', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ fontWeight: 800, color: 'var(--primary-color)' }}>
          {proposta.cliente_nome ? `Proposta de ${proposta.cliente_nome}` : 'Sua Proposta'}
        </div>
        <button 
          onClick={() => window.print()}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#475569' }}
        >
          <Printer size={18} /> Imprimir / PDF
        </button>
      </div>

      <div style={{ maxWidth: '800px', margin: '0 auto', padding: '40px 24px' }} className="print-container">
        
        {/* Cabeçalho da Corretora */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', borderBottom: '2px solid #f1f5f9', paddingBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '56px', height: '56px', backgroundColor: '#1e293b', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', overflow: 'hidden' }}>
              {corretora.avatar ? <img src={corretora.avatar} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }}/> : <span style={{ fontWeight: 800, fontSize: '24px' }}>{corretora.nome.charAt(0)}</span>}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', color: '#0f172a', fontWeight: 800 }}>{corretora.nome}</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Sua corretora de confiança</p>
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '13px', color: '#64748b' }}>
            Data: {new Date().toLocaleDateString('pt-BR')}
          </div>
        </div>
        
        {/* Título Principal */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '80px', height: '80px', borderRadius: '24px', backgroundColor: 'rgba(14, 165, 233, 0.1)', color: 'var(--primary-color)', marginBottom: '16px' }}>
            <Building2 size={40} />
          </div>
          <p style={{ textTransform: 'uppercase', fontWeight: 700, color: '#64748b', margin: '0 0 8px 0', letterSpacing: '1px' }}>
            {proposta.plano.operadoras?.nome || 'Operadora'}
          </p>
          <h1 style={{ fontSize: '36px', fontWeight: 900, color: '#0f172a', margin: 0, lineHeight: 1.2 }}>
            {proposta.plano.nome}
          </h1>
        </div>

        {/* Informações do Cliente */}
        <div style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={18} color="var(--primary-color)" /> Dados do Titular / Empresa
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '14px' }}>
            <div><strong style={{ color: '#64748b' }}>Nome:</strong> {proposta.cliente_nome || 'Não informado'}</div>
            <div><strong style={{ color: '#64748b' }}>CPF/CNPJ:</strong> {clienteDetalhes.cpf || 'Não informado'}</div>
            <div><strong style={{ color: '#64748b' }}>WhatsApp:</strong> {proposta.cliente_whatsapp || 'Não informado'}</div>
            <div><strong style={{ color: '#64748b' }}>E-mail:</strong> {proposta.cliente_email || 'Não informado'}</div>
            <div style={{ gridColumn: 'span 2' }}>
              <strong style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={14}/> Endereço:</strong> {clienteDetalhes.endereco || 'Não informado'}
            </div>
          </div>
        </div>

        {/* Beneficiários */}
        {temBeneficiarios && (
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={18} color="var(--primary-color)" /> Beneficiários (Vidas)
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9' }}>
                  <th style={{ padding: '12px', color: '#475569', fontWeight: 600, borderTopLeftRadius: '8px', borderBottomLeftRadius: '8px' }}>Nome</th>
                  <th style={{ padding: '12px', color: '#475569', fontWeight: 600 }}>Grau / Parentesco</th>
                  <th style={{ padding: '12px', color: '#475569', fontWeight: 600, borderTopRightRadius: '8px', borderBottomRightRadius: '8px' }}>Idade</th>
                </tr>
              </thead>
              <tbody>
                {proposta.dependentes.map((dep: any, idx: number) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '12px', fontWeight: 500 }}>{dep.nome}</td>
                    <td style={{ padding: '12px', color: '#64748b' }}>{dep.grau}</td>
                    <td style={{ padding: '12px', color: '#64748b' }}>{dep.idade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Resumo do Plano */}
        <div style={{ backgroundColor: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', marginBottom: '40px' }}>
          <div style={{ padding: '24px 32px', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '14px', backgroundColor: '#fff', padding: '6px 12px', borderRadius: '6px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid #e2e8f0', fontWeight: 500 }}>
              <Check size={16} color="var(--primary-color)" /> Acomodação: {proposta.plano.acomodacao || 'Padrão'}
            </span>
            <span style={{ fontSize: '14px', backgroundColor: '#fff', padding: '6px 12px', borderRadius: '6px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid #e2e8f0', fontWeight: 500 }}>
              <Check size={16} color="var(--primary-color)" /> Abrangência: {proposta.plano.abrangencia || 'Nacional'}
            </span>
            <span style={{ fontSize: '14px', backgroundColor: '#fff', padding: '6px 12px', borderRadius: '6px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid #e2e8f0', fontWeight: 500 }}>
              <FileText size={16} color="var(--primary-color)" /> Tabela: {proposta.plano.tabela_referencia?.nome || 'Padrão'}
            </span>
          </div>

          <div style={{ padding: '32px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '16px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
              Composição de Preços por Faixa Etária
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' }}>
              {proposta.detalhes.map((det: any, i: number) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontWeight: 700, color: '#0f172a', width: '24px' }}>{det.quantidade}x</span>
                    <span style={{ color: '#64748b' }}>Faixa {det.faixa}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>R$ {det.valorUnitario.toFixed(2).replace('.',',')}</span>
                    <span style={{ fontWeight: 600, color: '#0f172a', minWidth: '80px', textAlign: 'right' }}>R$ {det.subtotal.toFixed(2).replace('.',',')}</span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ backgroundColor: '#f8fafc', borderRadius: '12px', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #e2e8f0' }}>
              <div>
                <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Investimento Mensal Total
                </span>
                <span style={{ fontSize: '13px', color: '#94a3b8' }}>Valores sujeitos a alteração sem aviso prévio.</span>
              </div>
              <div style={{ fontSize: '36px', fontWeight: 900, color: 'var(--success-color)' }}>
                <span style={{ fontSize: '20px', fontWeight: 700 }}>R$</span> {proposta.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé e Assinatura (Aparece no PDF) */}
        <div className="print-only" style={{ marginTop: '60px', display: 'none' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>Termo de Aceite</h3>
            <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '600px', margin: '0 auto' }}>Declaro que li, compreendi e concordo com os valores e condições detalhadas nesta cotação prévia.</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '60px' }}>
            <div style={{ width: '400px', textAlign: 'center', borderTop: '1px solid #0f172a', paddingTop: '8px' }}>
              <div style={{ fontWeight: 600, fontSize: '14px' }}>{proposta.cliente_nome || 'Assinatura do Cliente'}</div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>CPF: {clienteDetalhes.cpf || '_____________________'}</div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>Data: ____/____/________</div>
            </div>
          </div>
        </div>

      </div>

      {/* Barra de Aprovação Flutuante (Somente Tela) */}
      <div className="no-print" style={{ position: 'fixed', bottom: 0, left: 0, width: '100%', backgroundColor: '#fff', borderTop: '1px solid #e2e8f0', padding: '16px 24px', boxShadow: '0 -4px 20px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'center', zIndex: 100 }}>
        <div style={{ maxWidth: '800px', width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>Deseja seguir com esta proposta?</h4>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Aprove digitalmente para dar andamento no contrato.</p>
          </div>
          
          {aprovadoStatus ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: '8px', fontWeight: 700 }}>
              <CheckCircle size={20} /> Proposta Aprovada
            </div>
          ) : (
            <button 
              onClick={handleAprovar}
              disabled={aprovando}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 32px', backgroundColor: 'var(--primary-color)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: aprovando ? 'not-allowed' : 'pointer', fontSize: '16px', opacity: aprovando ? 0.7 : 1 }}
            >
              {aprovando ? 'Aprovando...' : 'Estou de Acordo - Aprovar'}
            </button>
          )}
        </div>
      </div>

      <style>
        {`
          @media print {
            body { background: #fff; }
            .no-print { display: none !important; }
            .print-only { display: block !important; }
            .print-container { padding: 0 !important; max-width: 100% !important; margin-bottom: 0 !important; }
            @page { margin: 2cm; }
          }
        `}
      </style>
    </div>
  );
}
