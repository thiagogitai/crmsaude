import React, { useEffect, useState } from 'react';
import { Package, Building2, ClipboardList, Hospital, FlaskConical, Search, X, ChevronDown, Star, MapPin } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

const LOGO_ALIAS: Record<string, string> = {
  ameplan: 'ameplan-saude', amil: 'amil-saude', 'go-care': 'go-care-saude',
  hapvida: 'hapvida-notredame-intermedica', 'med-tour': 'med-tour-saude', onmed: 'onmed-saude',
  'porto-seguro-saude': 'porto-seguro', 'santa-casa-maua': 'santa-casa-de-maua',
  'sao-miguel': 'sao-miguel-saude', select: 'select-saude', unihosp: 'unihosp-saude',
};
const Logo = ({ slug, nome, h = 56 }: any) => (
  <div style={{ width: '100%', height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px' }}>
    <img src={`/seguros/logos/${LOGO_ALIAS[slug] || slug}.png`} alt={nome || ''} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
  </div>
);

const BRL = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function ProdutosView() {
  const [cidades, setCidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [ops, setOps] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<any>(null);
  const [tabelas, setTabelas] = useState<any[]>([]);
  const [tabSel, setTabSel] = useState<any>(null);
  const [matriz, setMatriz] = useState<any>(null);
  const [aba, setAba] = useState('precos'); // precos | planos | rede | info
  const [categoria, setCategoria] = useState('saude'); // saude | dental
  const [planosOp, setPlanosOp] = useState<any[]>([]);
  const [rede, setRede] = useState<any>(null);
  const [info, setInfo] = useState<any>(null);
  const [redeTipo, setRedeTipo] = useState<'hospitais' | 'laboratorios'>('hospitais');
  const [redeBusca, setRedeBusca] = useState('');
  const [redeCidade, setRedeCidade] = useState('');
  // Busca global na rede (hospital / laboratório → quais operadoras atendem)
  const [qHosp, setQHosp] = useState('');
  const [qLab, setQLab] = useState('');
  const [resHosp, setResHosp] = useState<any[]>([]);
  const [resLab, setResLab] = useState<any[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (qHosp.trim().length < 2) { setResHosp([]); return; }
      fetch(`${API}/produtos/rede/buscar?tipo=hospital&q=${encodeURIComponent(qHosp)}${cidadeId ? '&cidade_id=' + cidadeId : ''}`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setResHosp(d)).catch(() => {});
    }, 350); return () => clearTimeout(t);
  }, [qHosp, cidadeId]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (qLab.trim().length < 2) { setResLab([]); return; }
      fetch(`${API}/produtos/rede/buscar?tipo=laboratorio&q=${encodeURIComponent(qLab)}${cidadeId ? '&cidade_id=' + cidadeId : ''}`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setResLab(d)).catch(() => {});
    }, 350); return () => clearTimeout(t);
  }, [qLab, cidadeId]);

  // carrega cidades e escolhe São Paulo (id 1) ou a com mais operadoras
  useEffect(() => {
    fetch(`${API}/produtos/cidades`).then(r => r.ok ? r.json() : []).then((d: any[]) => {
      if (!Array.isArray(d) || !d.length) return;
      setCidades(d);
      const sp = d.find(c => c.id === 1) || d[0];
      setCidadeId(sp.id);
    }).catch(() => {});
  }, []);

  // carrega operadoras da cidade
  useEffect(() => {
    if (!cidadeId) return;
    setSel(null);
    fetch(`${API}/produtos/operadoras?cidade_id=${cidadeId}`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setOps(d)).catch(() => {});
  }, [cidadeId]);

  const abrirOperadora = (o: any) => {
    setSel(o); setTabSel(null); setMatriz(null); setTabelas([]); setAba('precos'); setPlanosOp([]); setRede(null); setInfo(null);
    fetch(`${API}/produtos/operadoras/${o.id}/tabelas`).then(r => r.ok ? r.json() : []).then((d: any[]) => {
      if (!Array.isArray(d)) return;
      setTabelas(d);
      if (d.length) abrirTabela(d[0]);
    }).catch(() => {});
  };
  // carrega o conteúdo da aba sob demanda
  useEffect(() => {
    if (!sel) return;
    if (aba === 'planos' && !planosOp.length) fetch(`${API}/produtos/operadoras/${sel.id}/planos`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setPlanosOp(d)).catch(() => {});
    if (aba === 'rede' && !rede) fetch(`${API}/produtos/operadoras/${sel.id}/rede`).then(r => r.ok ? r.json() : null).then(setRede).catch(() => {});
    if (aba === 'info') fetch(`${API}/produtos/operadoras/${sel.id}/info?categoria=${categoria}`).then(r => r.ok ? r.json() : null).then(setInfo).catch(() => {});
  }, [aba, sel, categoria]);
  const abrirTabela = (t: any) => {
    setTabSel(t); setMatriz(null);
    fetch(`${API}/produtos/tabelas/${t.id}/matriz`).then(r => r.ok ? r.json() : null).then(setMatriz).catch(() => {});
  };

  const redeAtiva = qHosp.trim().length >= 2 || qLab.trim().length >= 2;
  const setHosp = new Set<number>(); resHosp.forEach((r: any) => r.operadoras.forEach((o: any) => setHosp.add(o.id)));
  const setLab = new Set<number>(); resLab.forEach((r: any) => r.operadoras.forEach((o: any) => setLab.add(o.id)));
  const filtradas = ops.filter(o => {
    if (busca && !(o.nome || '').toLowerCase().includes(busca.toLowerCase())) return false;
    if (qHosp.trim().length >= 2 && !setHosp.has(o.id)) return false;
    if (qLab.trim().length >= 2 && !setLab.has(o.id)) return false;
    return true;
  });
  const tot = (k: string) => ops.reduce((s, o) => s + (o[k] || 0), 0);

  const Stat = ({ icon, n, label }: any) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '8px 16px', fontSize: '14px', fontWeight: 600, color: '#334155' }}>
      {icon} <b>{n}</b> {label}
    </div>
  );

  // chips derivados da tabela selecionada
  const chips = (t: any) => {
    if (!t) return [];
    const c: string[] = [];
    if (t.coparticipacao) c.push(t.coparticipacao); else c.push('parcial');
    if (t.tipo_adesao) c.push(t.tipo_adesao);
    if (t.abrangencia) c.push(t.abrangencia);
    if (t.vidas_min != null) c.push(`${t.vidas_min}-${t.vidas_max ?? '+'} vidas`);
    return c;
  };

  return (
    <div className="tab-content active" style={{ padding: '24px', background: '#f8fafc', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <h1 className="view-title" style={{ display: 'flex', alignItems: 'center', margin: 0 }}><Package className="lucide icon-lg" style={{ marginRight: '12px' }} />Produtos</h1>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Stat icon={<Building2 size={16} color="#6366f1" />} n={ops.length} label="operadoras" />
          <Stat icon={<ClipboardList size={16} color="#0ea5e9" />} n={tot('nPlanos')} label="planos" />
          <Stat icon={<Hospital size={16} color="#10b981" />} n={tot('nHospitais')} label="hospitais" />
          <Stat icon={<FlaskConical size={16} color="#8b5cf6" />} n={tot('nLabs')} label="laboratórios" />
        </div>
      </div>

      {/* Seletor de cidade + busca */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative' }}>
          <MapPin size={16} style={{ position: 'absolute', left: 12, top: 12, color: '#0ea5e9' }} />
          <select value={cidadeId ?? ''} onChange={e => setCidadeId(Number(e.target.value))}
            style={{ appearance: 'none', padding: '10px 36px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', fontWeight: 600, background: '#fff', cursor: 'pointer', color: '#0f172a' }}>
            {cidades.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.nOperadoras})</option>)}
          </select>
          <ChevronDown size={16} style={{ position: 'absolute', right: 12, top: 12, color: '#94a3b8', pointerEvents: 'none' }} />
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 13, color: '#94a3b8' }} />
          <input placeholder="Buscar operadora..." value={busca} onChange={e => setBusca(e.target.value)} style={{ width: '100%', padding: '10px 12px 10px 38px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <Hospital size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#10b981' }} />
          <input placeholder="Filtrar por hospital..." value={qHosp} onChange={e => setQHosp(e.target.value)} style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <FlaskConical size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8b5cf6' }} />
          <input placeholder="Filtrar por laboratório/clínica..." value={qLab} onChange={e => setQLab(e.target.value)} style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
        </div>
      </div>

      {redeAtiva && (
        <div style={{ marginBottom: 14, fontSize: 13, color: '#475569', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600 }}>Operadoras que atendem {qHosp ? `o hospital "${qHosp}"` : ''}{qHosp && qLab ? ' e ' : ''}{qLab ? `o laboratório "${qLab}"` : ''}:</span>
          <span style={{ color: '#94a3b8' }}>{filtradas.length} encontrada(s)</span>
          <button onClick={() => { setQHosp(''); setQLab(''); }} style={{ border: 'none', background: '#f1f5f9', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', color: '#475569' }}>limpar busca de rede</button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px' }}>
        {filtradas.map(o => (
          <div key={o.id} onClick={() => abrirOperadora(o)} style={{ cursor: 'pointer', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', textAlign: 'center', transition: 'all .15s' }}
            onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 10px 20px -8px rgba(0,0,0,0.15)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
            onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = 'none'; }}>
            <Logo slug={o.slug} nome={o.nome} />
            <div style={{ marginTop: '10px', fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{o.nome}</div>
            <div style={{ marginTop: '6px', fontSize: '12px', color: '#64748b' }}>{o.nPlanos} planos · {o.nTabelas} tabelas</div>
            <div style={{ marginTop: '4px', fontSize: '12px', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}><Hospital size={12} /> {o.nHospitais}</div>
          </div>
        ))}
        {filtradas.length === 0 && <div style={{ color: '#94a3b8', fontSize: '14px', padding: '20px' }}>Nenhuma operadora nesta cidade.</div>}
      </div>

      {/* Drawer da operadora */}
      {sel && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '24px' }} onClick={() => setSel(null)}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 980, maxHeight: '88vh', background: '#fff', borderRadius: '18px', overflowY: 'auto', boxShadow: '0 24px 70px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, background: '#fff', zIndex: 2, borderRadius: '18px 18px 0 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: 70, height: 70, border: '1px solid #e2e8f0', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Logo slug={sel.slug} nome={sel.nome} h={50} /></div>
                <div><h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{sel.nome}</h2><span style={{ fontSize: '13px', color: '#64748b' }}>{sel.nPlanos} planos · {sel.nTabelas} tabelas · {(sel.tipo_contratacao || '').toUpperCase()}</span></div>
              </div>
              <button onClick={() => setSel(null)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', color: '#64748b', borderRadius: '10px', width: 40, height: 40 }}><X size={22} /></button>
            </div>

            {/* Toggle Saúde / Dental */}
            <div style={{ padding: '12px 24px 0' }}>
              <div style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: '10px', padding: '3px' }}>
                {[['saude', 'Saúde'], ['dental', 'Dental']].map(([v, t]) => (
                  <button key={v} onClick={() => { setCategoria(v); setInfo(null); }} style={{ padding: '6px 22px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 700, background: categoria === v ? '#fff' : 'transparent', color: categoria === v ? '#2563eb' : '#64748b', boxShadow: categoria === v ? '0 1px 3px rgba(0,0,0,.12)' : 'none' }}>{t}</button>
                ))}
              </div>
            </div>

            {/* Abas */}
            <div style={{ display: 'flex', gap: '4px', padding: '0 24px', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 92, background: '#fff', zIndex: 1 }}>
              {[['precos', '$ Preços'], ['planos', 'Planos'], ['rede', 'Rede'], ['info', 'Mais Info']].map(([id, label]) => (
                <button key={id} onClick={() => setAba(id)} style={{ padding: '12px 16px', background: 'none', border: 'none', borderBottom: aba === id ? '3px solid var(--primary-color)' : '3px solid transparent', color: aba === id ? 'var(--primary-color)' : '#64748b', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}>{label}</button>
              ))}
            </div>

            <div style={{ padding: '24px' }}>
             {aba === 'precos' && (<>
              {/* Dropdown de tabela */}
              <div style={{ position: 'relative', marginBottom: '16px', maxWidth: 560 }}>
                <select value={tabSel?.id ?? ''} onChange={e => { const t = tabelas.find(x => x.id === Number(e.target.value)); if (t) abrirTabela(t); }}
                  style={{ width: '100%', appearance: 'none', padding: '14px 40px 14px 16px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '15px', fontWeight: 700, color: '#0f172a', background: '#fff', cursor: 'pointer' }}>
                  {tabelas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                </select>
                <ChevronDown size={18} style={{ position: 'absolute', right: 14, top: 16, color: '#94a3b8', pointerEvents: 'none' }} />
              </div>

              {/* Chips */}
              {tabSel && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
                  {chips(tabSel).map((c, i) => (
                    <span key={i} style={{ padding: '6px 14px', borderRadius: '20px', background: '#f1f5f9', color: '#475569', fontSize: '13px', fontWeight: 600, textTransform: 'capitalize' }}>{c}</span>
                  ))}
                </div>
              )}

              {/* Matriz */}
              {!matriz ? <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Carregando…</div> : matriz.planos.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Esta tabela não tem preços cadastrados.</div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '14px 16px', textAlign: 'left', color: '#64748b', fontWeight: 700, position: 'sticky', left: 0, background: '#f8fafc', whiteSpace: 'nowrap' }}>FAIXA ETÁRIA</th>
                        {matriz.planos.map((p: any, i: number) => (
                          <th key={p.id} style={{ padding: '14px 16px', textAlign: 'right', color: i === 0 ? '#0f172a' : '#334155', fontWeight: 700, whiteSpace: 'nowrap', textTransform: 'uppercase', fontSize: '12px', background: i === 0 ? '#fffbeb' : undefined }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{i === 0 && <Star size={13} color="#f59e0b" fill="#f59e0b" />}{p.nome}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matriz.faixas.map((f: any) => (
                        <tr key={f.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '13px 16px', fontWeight: 700, color: '#0f172a', position: 'sticky', left: 0, background: '#fff', whiteSpace: 'nowrap' }}>{f.descricao}</td>
                          {matriz.planos.map((p: any, i: number) => {
                            const v = matriz.matriz[p.id]?.[f.id];
                            return <td key={p.id} style={{ padding: '13px 16px', textAlign: 'right', color: i === 0 ? '#059669' : (v != null ? '#334155' : '#cbd5e1'), fontWeight: i === 0 ? 700 : 600, whiteSpace: 'nowrap', background: i === 0 ? '#fffbeb' : undefined }}>{v != null ? BRL(v) : '—'}</td>;
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
             </>)}

             {/* Aba PLANOS */}
             {aba === 'planos' && (
               <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '12px' }}>
                 {planosOp.length === 0 ? <div style={{ color: '#94a3b8', padding: '20px' }}>Carregando planos…</div> : planosOp.map(p => (
                   <div key={p.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
                     <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>{p.nome}</div>
                     <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                       {p.acomodacao && <span style={{ fontSize: '11px', background: '#eef2ff', color: '#3730a3', padding: '3px 8px', borderRadius: '6px' }}>{p.acomodacao}</span>}
                       {p.abrangencia && <span style={{ fontSize: '11px', background: '#ecfeff', color: '#0e7490', padding: '3px 8px', borderRadius: '6px' }}>{p.abrangencia}</span>}
                       {p.tem_coparticipacao && <span style={{ fontSize: '11px', background: '#fef3c7', color: '#92400e', padding: '3px 8px', borderRadius: '6px' }}>Coparticipação</span>}
                     </div>
                   </div>
                 ))}
               </div>
             )}

             {/* Aba REDE com filtros */}
             {aba === 'rede' && categoria === 'dental' && (
               <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                 <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}><Hospital size={28} color="#64748b" /></div>
                 <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>Rede Credenciada — Dental</h3>
                 {rede?.rede_link_dental
                   ? <p style={{ color: '#475569', fontSize: 14 }}>Para pesquisar a rede credenciada completa da Linha Dental — <a href={rede.rede_link_dental} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: 700 }}>Clique Aqui</a></p>
                   : <p style={{ color: '#94a3b8', fontSize: 14 }}>Link da rede dental ainda não cadastrado.</p>}
               </div>
             )}
             {aba === 'rede' && categoria !== 'dental' && (
               !rede ? <div style={{ color: '#94a3b8', padding: '20px' }}>Carregando rede…</div> : (() => {
                 const lista = redeTipo === 'hospitais' ? rede.hospitais : rede.laboratorios;
                 const cidadesRede = Array.from(new Set(lista.map((x: any) => x.cidade).filter(Boolean))).sort();
                 const filtrada = lista.filter((x: any) => (!redeBusca || (x.nome || '').toLowerCase().includes(redeBusca.toLowerCase())) && (!redeCidade || x.cidade === redeCidade));
                 return (
                   <div>
                     {/* Filtros */}
                     <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
                       <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 10, padding: 4 }}>
                         <button onClick={() => { setRedeTipo('hospitais'); setRedeCidade(''); }} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13, background: redeTipo === 'hospitais' ? '#fff' : 'transparent', color: redeTipo === 'hospitais' ? '#10b981' : '#64748b' }}><Hospital size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />Hospitais ({rede.hospitais.length})</button>
                         <button onClick={() => { setRedeTipo('laboratorios'); setRedeCidade(''); }} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13, background: redeTipo === 'laboratorios' ? '#fff' : 'transparent', color: redeTipo === 'laboratorios' ? '#8b5cf6' : '#64748b' }}><FlaskConical size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />Laboratórios ({rede.laboratorios.length})</button>
                       </div>
                       <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                         <Search size={15} style={{ position: 'absolute', left: 12, top: 11, color: '#94a3b8' }} />
                         <input placeholder="Buscar por nome..." value={redeBusca} onChange={e => setRedeBusca(e.target.value)} style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                       </div>
                       <select value={redeCidade} onChange={e => setRedeCidade(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
                         <option value="">Todas as cidades</option>{cidadesRede.map((c: any) => <option key={c} value={c}>{c}</option>)}
                       </select>
                     </div>
                     <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>{filtrada.length} resultado(s)</div>
                     <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                       {filtrada.length === 0 && <span style={{ color: '#94a3b8', fontSize: '13px' }}>Nada encontrado.</span>}
                       {filtrada.map((x: any) => (
                         <div key={x.id} style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                           <div style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>{x.nome}{(x.bairro || x.cidade) ? <span style={{ color: '#94a3b8', fontWeight: 400 }}> · {[x.bairro, x.cidade].filter(Boolean).join(', ')}</span> : null}</div>
                           {x.planos && x.planos.length > 0 && (
                             <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                               {x.planos.slice(0, 8).map((pn: string, i: number) => <span key={i} style={{ fontSize: 10, background: '#ecfdf5', color: '#047857', padding: '2px 7px', borderRadius: 6, fontWeight: 600 }}>{pn}</span>)}
                               {x.planos.length > 8 && <span style={{ fontSize: 10, color: '#94a3b8' }}>+{x.planos.length - 8}</span>}
                             </div>
                           )}
                         </div>
                       ))}
                     </div>
                   </div>
                 );
               })()
             )}

             {/* Aba MAIS INFO */}
             {aba === 'info' && (
               !info ? <div style={{ color: '#94a3b8', padding: '20px' }}>Carregando informações…</div> : (
                 <div style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6 }}>
                   <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                     {info.abrangencia && <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#475569', padding: '5px 12px', borderRadius: '8px' }}>Abrangência: {info.abrangencia}</span>}
                     {info.tipo_contratacao && <span style={{ fontSize: '12px', background: '#f1f5f9', color: '#475569', padding: '5px 12px', borderRadius: '8px' }}>{info.tipo_contratacao}</span>}
                   </div>
                   {info.resumo && <p>{info.resumo}</p>}
                   {Array.isArray(info.diferenciais) && info.diferenciais.length > 0 && (
                     <ul style={{ marginTop: '10px' }}>{info.diferenciais.map((d: string, i: number) => <li key={i}>{d}</li>)}</ul>
                   )}
                   {info.conteudo && <div style={{ marginTop: '14px', whiteSpace: 'pre-wrap', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px', fontSize: '13px' }}>{info.conteudo}</div>}
                   {!info.resumo && !info.conteudo && (!info.diferenciais || !info.diferenciais.length) && <span style={{ color: '#94a3b8' }}>Sem informações adicionais cadastradas.</span>}
                 </div>
               )
             )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
