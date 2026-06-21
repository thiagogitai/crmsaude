import React, { useEffect, useState } from 'react';
import { GitCompare, Search, Check, X, MapPin } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const AZUL = '#2563eb';
const BRL = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
const LOGO_ALIAS: Record<string, string> = { ameplan: 'ameplan-saude', amil: 'amil-saude', 'go-care': 'go-care-saude', hapvida: 'hapvida-notredame-intermedica', 'med-tour': 'med-tour-saude', onmed: 'onmed-saude', 'porto-seguro-saude': 'porto-seguro', 'santa-casa-maua': 'santa-casa-de-maua', 'sao-miguel': 'sao-miguel-saude', select: 'select-saude', unihosp: 'unihosp-saude' };
const Logo = ({ slug }: any) => <img src={`/seguros/logos/${LOGO_ALIAS[slug] || slug}.png`} alt="" style={{ maxHeight: 40, maxWidth: 110, objectFit: 'contain' }} />;

export default function CompararPlanosView() {
  const [cidades, setCidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [idades, setIdades] = useState('30');
  const [modalidade, setModalidade] = useState('pme');
  const [faixas, setFaixas] = useState<any[]>([]);
  const [resultados, setResultados] = useState<any[]>([]);
  const [sel, setSel] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`${API}/produtos/cidades`).then(r => r.ok ? r.json() : []).then((d: any[]) => { if (d.length) { setCidades(d); setCidadeId((d.find(c => c.id === 1) || d[0]).id); } }).catch(() => {});
    fetch(`${API}/tabelas-faixas`).then(r => r.json()).then(d => !d.error && setFaixas(d.faixas || [])).catch(() => {});
  }, []);

  const comparar = async () => {
    const arr = idades.split(/[^\d]+/).map(Number).filter(n => n >= 0 && n < 120);
    if (!arr.length || !cidadeId) { alert('Informe a cidade e ao menos uma idade.'); return; }
    // monta vidas por faixa (cada idade digitada vira 1 pessoa na faixa correspondente)
    const vidas: Record<string, number> = {};
    let semFaixa = 0;
    arr.forEach(a => { const f = faixas.find(x => a >= x.idade_min && a <= x.idade_max); if (f) vidas[f.id] = (vidas[f.id] || 0) + 1; else semFaixa++; });
    if (!Object.keys(vidas).length) { alert('Não consegui enquadrar as idades nas faixas etárias. Verifique os valores.'); return; }
    if (semFaixa) alert(`${semFaixa} idade(s) não se enquadraram em nenhuma faixa e foram ignoradas.`);
    setLoading(true); setSel([]);
    const r = await fetch(`${API}/cotacao`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vidas, filtros: { modalidade, cidade_id: cidadeId } }) });
    const d = await r.json().catch(() => []);
    setResultados(Array.isArray(d) ? d.slice(0, 30) : []); setLoading(false);
  };
  const toggle = (c: any) => setSel(s => s.find(x => x === c) ? s.filter(x => x !== c) : (s.length >= 4 ? s : [...s, c]));

  const inp: React.CSSProperties = { padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '18px' }}>
        <h1 className="view-title"><GitCompare className="lucide icon-lg" style={{ marginRight: '12px' }} />Compare os Planos</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Cote, selecione até 4 planos e compare lado a lado.</p>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ position: 'relative' }}><MapPin size={15} style={{ position: 'absolute', left: 10, top: 12, color: '#0ea5e9' }} /><select value={cidadeId ?? ''} onChange={e => setCidadeId(Number(e.target.value))} style={{ ...inp, paddingLeft: 32 }}>{cidades.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
        <input value={idades} onChange={e => setIdades(e.target.value)} placeholder="Idades (ex: 30, 28, 5)" style={{ ...inp, minWidth: 180 }} />
        <select value={modalidade} onChange={e => setModalidade(e.target.value)} style={inp}><option value="pme">PME</option><option value="pf">PF</option><option value="adesao">Adesão</option></select>
        <button onClick={comparar} disabled={loading} style={{ padding: '10px 22px', borderRadius: 8, border: 'none', background: '#334155', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Search size={16} />{loading ? 'Cotando...' : 'Cotar'}</button>
      </div>

      {/* Comparativo lado a lado */}
      {sel.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${sel.length}, 1fr)`, gap: '14px', marginBottom: '24px' }}>
          {sel.map((c, i) => (
            <div key={i} style={{ background: '#fff', border: `2px solid ${AZUL}`, borderRadius: '14px', padding: '18px', position: 'relative' }}>
              <button onClick={() => toggle(c)} style={{ position: 'absolute', top: 10, right: 10, background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={16} /></button>
              <Logo slug={c.plano?.operadoras?.slug} />
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginTop: 10 }}>{c.plano?.nome}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>{c.plano?.operadoras?.nome}</div>
              {[['Acomodação', c.plano?.acomodacao], ['Abrangência', c.plano?.abrangencia], ['Reembolso', c.plano?.reembolso || '—']].map(([k, v], j) => (
                <div key={j} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}><span style={{ color: '#64748b' }}>{k}</span><span style={{ fontWeight: 600, color: '#334155', textAlign: 'right' }}>{v || '—'}</span></div>
              ))}
              <div style={{ marginTop: 14, fontSize: 22, fontWeight: 800, color: AZUL }}>{BRL(c.total)}<span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>/mês</span></div>
            </div>
          ))}
        </div>
      )}

      {/* Resultados (selecionáveis) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {resultados.map((c, i) => {
          const on = sel.includes(c);
          return (
            <div key={i} onClick={() => toggle(c)} style={{ background: '#fff', border: on ? `2px solid ${AZUL}` : '1px solid #e2e8f0', borderRadius: 12, cursor: 'pointer', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 18px' }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, border: on ? 'none' : '1px solid #cbd5e1', background: on ? AZUL : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{on && <Check size={14} color="#fff" />}</div>
                <div style={{ width: 110, flexShrink: 0 }}><Logo slug={c.plano?.operadoras?.slug} /></div>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 700, color: '#0f172a' }}>{c.plano?.nome}</div><div style={{ fontSize: 12, color: '#64748b' }}>{c.plano?.acomodacao} · {c.plano?.abrangencia}</div></div>
                <div style={{ fontSize: 18, fontWeight: 800, color: AZUL }}>{BRL(c.total)}</div>
              </div>
              {/* Quebra do cálculo por faixa (Nx faixa = R$) */}
              {Array.isArray(c.detalhes) && c.detalhes.length > 0 && (
                <div style={{ borderTop: '1px solid #f1f5f9', padding: '10px 18px', background: '#f8fafc', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {c.detalhes.map((d: any, j: number) => (
                    <span key={j} style={{ fontSize: 12, color: '#475569', background: '#fff', padding: '5px 10px', borderRadius: 16, border: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
                      <b style={{ color: '#0f172a' }}>{d.quantidade}x</b> {d.faixa} <span style={{ color: '#94a3b8' }}>|</span> {BRL(d.valorUnitario)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {resultados.length === 0 && !loading && <div style={{ color: '#94a3b8', padding: '30px', textAlign: 'center' }}>Cote para ver os planos e selecionar até 4 para comparar.</div>}
      </div>
    </div>
  );
}
