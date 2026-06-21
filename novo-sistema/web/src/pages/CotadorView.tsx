import React, { useState, useEffect } from 'react';
import { Users, Calculator, Send, X, ChevronDown, RotateCcw, Tag, ClipboardList } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const AZUL = '#2563eb'; // azul do sistema (estado selecionado sempre visível)

const LOGO_ALIAS: Record<string, string> = {
  ameplan: 'ameplan-saude', amil: 'amil-saude', 'go-care': 'go-care-saude',
  hapvida: 'hapvida-notredame-intermedica', 'med-tour': 'med-tour-saude', onmed: 'onmed-saude',
  'porto-seguro-saude': 'porto-seguro', 'santa-casa-maua': 'santa-casa-de-maua',
  'sao-miguel': 'sao-miguel-saude', select: 'select-saude', unihosp: 'unihosp-saude',
};
function LogoOperadora({ slug, nome, h = 60 }: { slug?: string; nome?: string; h?: number }) {
  const base = slug ? (LOGO_ALIAS[slug] || slug) : '';
  return (
    <div style={{ width: '100%', height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px' }}>
      <img src={`/seguros/logos/${base}.png`} alt={nome || ''} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
    </div>
  );
}

// Chip de filtro (selecionável)
function Chip({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon?: React.ReactNode }) {
  return (
    <button onClick={onClick} style={{
      padding: '7px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
      border: active ? `1px solid ${AZUL}` : '1px solid #e2e8f0',
      background: active ? AZUL : '#fff', color: active ? '#fff' : '#475569',
      boxShadow: active ? '0 1px 4px rgba(37,99,235,.35)' : 'none',
      display: 'inline-flex', alignItems: 'center', gap: '6px', transition: 'all .15s',
    }}>{icon}{label}</button>
  );
}

// Campo de busca (autocomplete) de Hospital ou Laboratório na rede credenciada
function RedeAuto({ label, placeholder, q, setQ, sug, selected, onPick, onClear }: any) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', position: 'relative' }}>
      <span style={{ fontSize: '11px', fontWeight: 800, color: '#94a3b8', letterSpacing: '.4px', textTransform: 'uppercase' }}>{label}</span>
      {selected ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '20px', background: AZUL, color: '#fff', fontSize: '12px', fontWeight: 700, maxWidth: 200 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected}</span>
          <X size={13} style={{ cursor: 'pointer' }} onClick={onClear} />
        </span>
      ) : (
        <div style={{ position: 'relative' }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder}
            style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', width: 170, fontWeight: 500, background: '#fff' }} />
          {sug.length > 0 && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 50, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,.12)', width: 280, maxHeight: 240, overflowY: 'auto' }}>
              {sug.map((s: any, i: number) => (
                <div key={i} onClick={() => onPick(s.nome)} style={{ padding: '9px 12px', cursor: 'pointer', borderBottom: i < sug.length - 1 ? '1px solid #f1f5f9' : 'none' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')} onMouseLeave={e => (e.currentTarget.style.background = '#fff')}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{s.nome}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>{s.operadoras?.length || 0} operadora(s){s.cidades?.length ? ` · ${s.cidades.slice(0, 2).join(', ')}` : ''}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CotadorView() {
  const [operadoras, setOperadoras] = useState<any[]>([]);
  const [cidades, setCidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [faixas, setFaixas] = useState<any[]>([]);
  const [vidas, setVidas] = useState<Record<string, number>>({});
  const [cotacoes, setCotacoes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [filtros, setFiltros] = useState({
    categoria: 'saude', modalidade: 'pme', cidade: '', mei: false,
    acomodacao: '', coparticipacao: '', abrangencia: '', contratacao: '',
    operadorasSel: [] as string[], hospital: '', laboratorio: '',
  });
  const toggleOperadora = (id: string) => setFiltros(f => ({
    ...f, operadorasSel: f.operadorasSel.includes(id) ? f.operadorasSel.filter(x => x !== id) : [...f.operadorasSel, id],
  }));
  const setF = (k: string, v: any) => setFiltros(f => ({ ...f, [k]: v }));
  const toggleF = (k: string, v: string) => setFiltros(f => ({ ...f, [k]: (f as any)[k] === v ? '' : v }));

  // Autocomplete de Hospital / Laboratório (busca na rede credenciada)
  const [hospQ, setHospQ] = useState(''); const [hospSug, setHospSug] = useState<any[]>([]);
  const [labQ, setLabQ] = useState(''); const [labSug, setLabSug] = useState<any[]>([]);
  useEffect(() => {
    if (filtros.hospital || hospQ.trim().length < 2) { setHospSug([]); return; }
    const t = setTimeout(() => { fetch(`${API}/produtos/rede/buscar?tipo=hospital&q=${encodeURIComponent(hospQ)}${cidadeId ? `&cidade_id=${cidadeId}` : ''}`).then(r => r.ok ? r.json() : []).then(setHospSug).catch(() => setHospSug([])); }, 250);
    return () => clearTimeout(t);
  }, [hospQ, cidadeId, filtros.hospital]);
  useEffect(() => {
    if (filtros.laboratorio || labQ.trim().length < 2) { setLabSug([]); return; }
    const t = setTimeout(() => { fetch(`${API}/produtos/rede/buscar?tipo=laboratorio&q=${encodeURIComponent(labQ)}${cidadeId ? `&cidade_id=${cidadeId}` : ''}`).then(r => r.ok ? r.json() : []).then(setLabSug).catch(() => setLabSug([])); }, 250);
    return () => clearTimeout(t);
  }, [labQ, cidadeId, filtros.laboratorio]);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCotacao, setSelectedCotacao] = useState<any>(null);
  const [leadData, setLeadData] = useState({ nome: '', whatsapp: '', email: '' });
  const [savingProposta, setSavingProposta] = useState(false);

  useEffect(() => {
    fetch(`${API}/tabelas-faixas`).then(r => r.json()).then(data => {
      if (!data.error) {
        setOperadoras(data.operadoras || []);
        setFaixas(data.faixas || []);
        const v: Record<string, number> = {};
        (data.faixas || []).forEach((f: any) => v[f.id] = 0);
        setVidas(v);
      }
    }).catch(err => console.error('Falha de conexão:', err));
    fetch(`${API}/produtos/cidades`).then(r => r.ok ? r.json() : []).then((d: any[]) => {
      if (Array.isArray(d) && d.length) { setCidades(d); setCidadeId((d.find(c => c.id === 1) || d[0]).id); }
    }).catch(() => {});
  }, []);

  const totalVidas = Object.values(vidas).reduce((a, b) => a + b, 0);
  const setVida = (id: string, val: number) => setVidas(p => ({ ...p, [id]: val < 0 ? 0 : val }));

  const limpar = () => {
    setFiltros({ categoria: 'saude', modalidade: 'pme', cidade: '', mei: false, acomodacao: '', coparticipacao: '', abrangencia: '', contratacao: '', operadorasSel: [], hospital: '', laboratorio: '' });
    setHospQ(''); setHospSug([]); setLabQ(''); setLabSug([]);
    const v: Record<string, number> = {}; faixas.forEach((f: any) => v[f.id] = 0); setVidas(v);
    setCotacoes([]); setHasSearched(false);
  };

  const handleCalcular = async () => {
    if (totalVidas === 0) { alert('Informe a distribuição de vidas para cotar.'); return; }
    setLoading(true); setHasSearched(true);
    try {
      const res = await fetch(`${API}/cotacao`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vidas, filtros: {
          categoria: filtros.categoria, modalidade: filtros.modalidade, mei: filtros.mei,
          acomodacao: filtros.acomodacao, coparticipacao: filtros.coparticipacao,
          abrangencia: filtros.abrangencia, operadoras: filtros.operadorasSel,
          hospital: filtros.hospital, laboratorio: filtros.laboratorio,
          cidade_id: cidadeId || undefined,
        } }),
      });
      const data = await res.json();
      setCotacoes(Array.isArray(data) ? data : []);
    } catch (e) { console.error(e); alert('Erro ao calcular a cotação.'); }
    finally { setLoading(false); }
  };

  const handleSalvarProposta = async () => {
    if (!leadData.nome || !leadData.whatsapp) { alert('Nome e WhatsApp são obrigatórios.'); return; }
    setSavingProposta(true);
    try {
      const res = await fetch(`${API}/propostas`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dados: selectedCotacao, cliente_nome: leadData.nome, cliente_whatsapp: leadData.whatsapp, cliente_email: leadData.email }),
      });
      const data = await res.json();
      if (data.error) alert(data.error);
      else { alert('Proposta enviada para o Kanban!'); setModalOpen(false); setLeadData({ nome: '', whatsapp: '', email: '' }); }
    } catch (e) { alert('Erro ao salvar proposta'); } finally { setSavingProposta(false); }
  };

  const lbl: React.CSSProperties = { fontSize: '11px', fontWeight: 700, color: '#94a3b8', letterSpacing: '.5px', marginRight: '4px' };

  return (
    <div className="tab-content active" style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <style>{`
        .qty-no-spin::-webkit-outer-spin-button,
        .qty-no-spin::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .qty-no-spin { -moz-appearance: textfield; }
      `}</style>

      {/* TOGGLE Saúde / Dental */}
      <div style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: '10px', padding: '4px', marginBottom: '16px' }}>
        {[['saude', 'Saúde'], ['dental', 'Dental']].map(([v, t]) => (
          <button key={v} onClick={() => { setF('categoria', v); setCotacoes([]); setHasSearched(false); }} style={{
            padding: '8px 26px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: 700,
            background: filtros.categoria === v ? '#fff' : 'transparent', color: filtros.categoria === v ? AZUL : '#64748b',
            boxShadow: filtros.categoria === v ? '0 1px 3px rgba(0,0,0,.12)' : 'none', transition: 'all .15s',
          }}>{t}</button>
        ))}
      </div>

      {/* PAINEL DE FILTROS */}
      <div style={{ background: '#fff', borderRadius: '16px', padding: '18px 20px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>

        {/* Faixas etárias */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '13px', fontWeight: 800, color: '#64748b', letterSpacing: '.5px', display: 'flex', alignItems: 'center', gap: '8px', textTransform: 'uppercase' }}>
            <Users size={18} color="var(--primary-color)" /> Quantidade de pessoas por faixa etária
          </h3>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>({totalVidas} {totalVidas === 1 ? 'VIDA' : 'VIDAS'})</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(94px, 1fr))', gap: '8px', marginBottom: '16px' }}>
          {faixas.map(f => {
            const val = vidas[f.id] || 0;
            const on = val > 0;
            return (
              <div key={f.id} style={{
                display: 'flex', flexDirection: 'column', gap: '3px', borderRadius: '9px', padding: '7px 8px',
                background: on ? 'rgba(37,99,235,0.07)' : '#f8fafc',
                border: on ? `1.5px solid ${AZUL}` : '1px solid #e2e8f0', transition: 'all .15s',
              }}>
                <label style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748b', letterSpacing: '.2px', textAlign: 'center' }}>{f.descricao}</label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                  <button type="button" onClick={() => setVida(f.id, Math.max(0, val - 1))}
                    style={{ width: 24, height: 24, borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', color: '#64748b', cursor: 'pointer', fontSize: '16px', lineHeight: 1, flexShrink: 0, fontWeight: 700 }}>−</button>
                  <input type="number" min={0} value={val} onChange={e => setVida(f.id, parseInt(e.target.value) || 0)}
                    className="qty-no-spin"
                    style={{ width: '100%', minWidth: 0, border: 'none', background: 'transparent', fontSize: '17px', fontWeight: 800, color: on ? AZUL : '#0f172a', outline: 'none', textAlign: 'center', appearance: 'textfield' as any, MozAppearance: 'textfield' as any, WebkitAppearance: 'none' as any }} />
                  <button type="button" onClick={() => setVida(f.id, val + 1)}
                    style={{ width: 24, height: 24, borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', color: AZUL, cursor: 'pointer', fontSize: '16px', lineHeight: 1, flexShrink: 0, fontWeight: 700 }}>+</button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Linha de filtros — blocos uniformes (label em cima, controle embaixo) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 20px', alignItems: 'flex-end', borderTop: '1px solid #f1f5f9', paddingTop: '18px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>MODALIDADE</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Chip label="PF" active={filtros.modalidade === 'pf'} onClick={() => setF('modalidade', 'pf')} />
              <Chip label="PME" active={filtros.modalidade === 'pme'} onClick={() => setF('modalidade', 'pme')} />
              <Chip label="Adesão" active={filtros.modalidade === 'adesao'} onClick={() => setF('modalidade', 'adesao')} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>OPERADORAS</span>
            <button onClick={() => setPickerOpen(o => !o)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#475569', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', height: 36 }}>
              {filtros.operadorasSel.length > 0 ? `${filtros.operadorasSel.length} selecionada(s)` : 'Escolha'} <ChevronDown size={15} style={{ transform: pickerOpen ? 'rotate(180deg)' : 'none' }} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>CIDADE</span>
            <select value={cidadeId ?? ''} onChange={e => setCidadeId(Number(e.target.value))} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', minWidth: 180, fontWeight: 600, background: '#fff', cursor: 'pointer', height: 36 }}>
              {cidades.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.nOperadoras})</option>)}
            </select>
          </div>

          <RedeAuto label="Hospital" placeholder="Hospital de preferência…" q={hospQ} setQ={setHospQ} sug={hospSug}
            selected={filtros.hospital} onPick={(n: string) => { setF('hospital', n); setHospQ(n); setHospSug([]); }} onClear={() => { setF('hospital', ''); setHospQ(''); }} />

          <RedeAuto label="Laboratório" placeholder="Laboratório de preferência…" q={labQ} setQ={setLabQ} sug={labSug}
            selected={filtros.laboratorio} onPick={(n: string) => { setF('laboratorio', n); setLabQ(n); setLabSug([]); }} onClear={() => { setF('laboratorio', ''); setLabQ(''); }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>ACOMODAÇÃO</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Chip label="Enferm." active={filtros.acomodacao === 'enfermaria'} onClick={() => toggleF('acomodacao', 'enfermaria')} />
              <Chip label="Apart." active={filtros.acomodacao === 'apartamento'} onClick={() => toggleF('acomodacao', 'apartamento')} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>COPARTICIPAÇÃO</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Chip label="Com" active={filtros.coparticipacao === 'com'} onClick={() => toggleF('coparticipacao', 'com')} />
              <Chip label="Sem" active={filtros.coparticipacao === 'sem'} onClick={() => toggleF('coparticipacao', 'sem')} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>ABRANGÊNCIA</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Chip label="Regional" active={filtros.abrangencia === 'regional'} onClick={() => toggleF('abrangencia', 'regional')} />
              <Chip label="Nacional" active={filtros.abrangencia === 'nacional'} onClick={() => toggleF('abrangencia', 'nacional')} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>CONTRATAÇÃO</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Chip label="Opcional" active={filtros.contratacao === 'opcional'} onClick={() => toggleF('contratacao', 'opcional')} />
              <Chip label="Comp." active={filtros.contratacao === 'compulsoria'} onClick={() => toggleF('contratacao', 'compulsoria')} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={lbl}>OUTROS</span>
            <Chip label="MEI" icon={<Tag size={13} />} active={filtros.mei} onClick={() => setF('mei', !filtros.mei)} />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginLeft: 'auto' }}>
            <button onClick={handleCalcular} disabled={loading} style={{ padding: '10px 28px', borderRadius: '8px', border: 'none', background: '#334155', color: '#fff', fontSize: '15px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', height: 38 }}>
              <Calculator size={18} /> {loading ? 'Cotando...' : 'Cotar'}
            </button>
            <button onClick={limpar} style={{ padding: '10px 18px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontSize: '14px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', height: 38 }}>
              <RotateCcw size={15} /> Limpar filtros
            </button>
          </div>
        </div>

        {/* Seletor de operadoras (logos) */}
        {pickerOpen && (
          <div style={{ marginTop: '18px', borderTop: '1px solid #e2e8f0', paddingTop: '18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '10px' }}>
              {operadoras.map(o => {
                const sel = filtros.operadorasSel.includes(o.id.toString());
                return (
                  <div key={o.id} onClick={() => toggleOperadora(o.id.toString())} title={o.nome}
                    style={{ cursor: 'pointer', border: sel ? `2px solid ${AZUL}` : '1px solid #e2e8f0', background: sel ? 'rgba(37,99,235,0.07)' : '#fff', borderRadius: '10px', padding: '8px' }}>
                    <LogoOperadora slug={o.slug} nome={o.nome} h={48} />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* RESULTADOS */}
      {!hasSearched ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', color: '#94a3b8' }}>
          <ClipboardList size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p style={{ fontSize: '16px', color: '#64748b' }}>Informe a distribuição de vidas, ajuste os filtros e clique em <b>Cotar</b> para ver os planos.</p>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>{cotacoes.length} {cotacoes.length === 1 ? 'plano encontrado' : 'planos encontrados'}</h3>
            <span style={{ fontSize: '13px', color: '#64748b' }}>Ordenado pelo menor preço</span>
          </div>
          {cotacoes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b' }}>Nenhum plano encontrado. Ajuste os filtros ou as vidas.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {cotacoes.map((c, i) => (
                <div key={i} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                  <div style={{ padding: '20px', display: 'flex', gap: '24px', alignItems: 'center' }}>
                    <div style={{ width: '120px', flexShrink: 0, padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <LogoOperadora slug={c.plano?.operadoras?.slug} nome={c.plano?.operadoras?.nome} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'inline-block', background: '#eff6ff', color: '#2563eb', fontSize: '11px', fontWeight: 700, padding: '4px 8px', borderRadius: '4px', marginBottom: '8px', textTransform: 'uppercase' }}>{c.plano?.tabela_referencia?.nome || 'Tabela'}</div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>{c.plano?.nome || 'Plano'}</h4>
                      <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}><strong>Acomodação:</strong> {c.plano?.acomodacao || 'N/A'} &bull; <strong>Abrangência:</strong> {c.plano?.abrangencia || 'N/A'}</p>
                    </div>
                    <div style={{ textAlign: 'right', minWidth: '180px' }}>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Valor Total Mensal</p>
                      <p style={{ margin: 0, fontSize: '28px', fontWeight: 800, color: AZUL }}><span style={{ fontSize: '16px', fontWeight: 600, marginRight: '4px' }}>R$</span>{c.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                  <div style={{ borderTop: '1px solid #f1f5f9', padding: '12px 20px', background: '#f8fafc', display: 'flex', gap: '12px', overflowX: 'auto' }}>
                    {c.detalhes.map((det: any, idx: number) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#475569', background: '#fff', padding: '6px 12px', borderRadius: '20px', border: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{det.quantidade}x</span><span>{det.faixa}</span><span style={{ color: '#94a3b8' }}>|</span><span>R$ {det.valorUnitario.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ padding: '16px 20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
                    <button onClick={() => { setSelectedCotacao(c); setModalOpen(true); }} style={{ padding: '8px 16px', fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', background: AZUL, border: 'none', color: '#fff', borderRadius: '6px', cursor: 'pointer' }}><Send size={16} /> Gerar Proposta (CRM)</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal proposta */}
      {modalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: '#fff', width: '400px', borderRadius: '12px', padding: '24px', position: 'relative' }}>
            <button onClick={() => setModalOpen(false)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><X size={20} /></button>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>Salvar Proposta</h3>
            <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '20px' }}>Esta cotação será enviada para o seu Kanban de Vendas.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div><label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Nome do Cliente *</label><input value={leadData.nome} onChange={e => setLeadData({ ...leadData, nome: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }} placeholder="Ex: João da Silva" /></div>
              <div><label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>WhatsApp *</label><input value={leadData.whatsapp} onChange={e => setLeadData({ ...leadData, whatsapp: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }} placeholder="(11) 99999-9999" /></div>
              <div><label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>E-mail</label><input type="email" value={leadData.email} onChange={e => setLeadData({ ...leadData, email: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }} placeholder="joao@email.com" /></div>
            </div>
            <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button onClick={() => setModalOpen(false)} style={{ padding: '10px 16px', borderRadius: '6px', background: '#f1f5f9', color: '#475569', border: 'none', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={handleSalvarProposta} disabled={savingProposta} style={{ padding: '10px 16px', borderRadius: '6px', background: '#2563eb', color: '#fff', border: 'none', fontWeight: 600, cursor: 'pointer' }}>{savingProposta ? 'Salvando...' : 'Salvar no Kanban'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
