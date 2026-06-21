import React, { useEffect, useMemo, useState } from 'react';
import { Database, CheckCircle, AlertTriangle, XCircle, Search, Upload, FileJson, RefreshCw, FileSpreadsheet, Trash2, X } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

const STATUS = {
  ok: { label: 'OK', cor: '#16a34a', bg: '#dcfce7', icon: <CheckCircle size={14} /> },
  parcial: { label: 'Parcial', cor: '#d97706', bg: '#fef3c7', icon: <AlertTriangle size={14} /> },
  sem_dados: { label: 'Sem dados', cor: '#dc2626', bg: '#fee2e2', icon: <XCircle size={14} /> },
} as any;

export default function ConferenciaView() {
  const [aba, setAba] = useState('conferencia');
  const [rows, setRows] = useState<any[]>([]);
  const [cidades, setCidades] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [fCidade, setFCidade] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [gerenciar, setGerenciar] = useState<any>(null); // operadora cujas tabelas estamos gerenciando

  const carregar = () => {
    fetch(`${API}/catalogo/conferencia`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setRows(d)).catch(() => {});
    fetch(`${API}/produtos/cidades`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setCidades(d)).catch(() => {});
  };
  useEffect(() => { carregar(); }, []);

  const filtradas = rows.filter(r => {
    if (busca && !(r.nome || '').toLowerCase().includes(busca.toLowerCase())) return false;
    if (fCidade && String(r.cidade_id) !== fCidade) return false;
    if (fStatus && r.status !== fStatus) return false;
    return true;
  });
  const cont = (s: string) => rows.filter(r => r.status === s).length;

  const Tab = ({ id, label, icon }: any) => (
    <button onClick={() => setAba(id)} style={{ padding: '12px 18px', background: 'none', border: 'none', borderBottom: aba === id ? '3px solid var(--primary-color)' : '3px solid transparent', color: aba === id ? 'var(--primary-color)' : '#64748b', fontWeight: 700, fontSize: '14px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>{icon}{label}</button>
  );

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '18px' }}>
        <h1 className="view-title"><Database className="lucide icon-lg" style={{ marginRight: '12px' }} />Conferência & Importação do Catálogo</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Status das operadoras e importação de tabelas/preços (CSV ou JSON).</p>
      </div>

      <div style={{ display: 'flex', gap: '4px', borderBottom: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <Tab id="conferencia" label="Conferência" icon={<Database size={16} />} />
        <Tab id="csv" label="Preços (CSV)" icon={<FileSpreadsheet size={16} />} />
        <Tab id="planos" label="Planos" icon={<FileSpreadsheet size={16} />} />
        <Tab id="rede" label="Rede Credenciada" icon={<FileSpreadsheet size={16} />} />
        <Tab id="info" label="Mais Informações" icon={<FileSpreadsheet size={16} />} />
        <Tab id="pdf" label="Importar PDF (auto)" icon={<Upload size={16} />} />
        <Tab id="json" label="JSON" icon={<FileJson size={16} />} />
      </div>

      {aba === 'conferencia' && (
        <>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '20px' }}>
            {[{ s: 'ok', n: cont('ok') }, { s: 'parcial', n: cont('parcial') }, { s: 'sem_dados', n: cont('sem_dados') }].map(x => (
              <div key={x.s} style={{ flex: 1, minWidth: 180, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: STATUS[x.s].cor }}>{STATUS[x.s].icon}</span>
                <div><div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{x.n}</div><div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{STATUS[x.s].label}</div></div>
              </div>
            ))}
            <button onClick={carregar} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '0 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#475569' }}><RefreshCw size={16} /> Atualizar</button>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px', flex: 1, minWidth: 220 }}>
              <Search size={16} color="#94a3b8" /><input placeholder="Buscar operadora..." value={busca} onChange={e => setBusca(e.target.value)} style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px' }} />
            </div>
            <select value={fCidade} onChange={e => setFCidade(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
              <option value="">Todas as regiões</option>{cidades.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <select value={fStatus} onChange={e => setFStatus(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
              <option value="">Todos os status</option><option value="ok">OK</option><option value="parcial">Parcial</option><option value="sem_dados">Sem dados</option>
            </select>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead><tr style={{ background: '#f8fafc', textAlign: 'left', color: '#64748b' }}>
                  {['Operadora', 'Cidade', 'Planos', 'Tabelas', 'Tab. c/ preço', 'Hospitais', 'Labs', 'Status', 'Ações'].map(h => <th key={h} style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {filtradas.map(r => {
                    const st = STATUS[r.status];
                    return (
                      <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '11px 14px', fontWeight: 700, color: '#0f172a' }}>{r.nome}</td>
                        <td style={{ padding: '11px 14px', color: '#64748b' }}>{r.cidade}</td>
                        <td style={{ padding: '11px 14px', color: r.nPlanos ? '#0f172a' : '#dc2626' }}>{r.nPlanos}</td>
                        <td style={{ padding: '11px 14px', color: r.nTabelas ? '#0f172a' : '#dc2626' }}>{r.nTabelas}</td>
                        <td style={{ padding: '11px 14px', color: r.nPrecos ? '#0f172a' : '#dc2626' }}>{r.nPrecos}</td>
                        <td style={{ padding: '11px 14px', color: r.nHospitais ? '#0f172a' : '#94a3b8' }}>{r.nHospitais}</td>
                        <td style={{ padding: '11px 14px', color: r.nLabs ? '#0f172a' : '#94a3b8' }}>{r.nLabs}</td>
                        <td style={{ padding: '11px 14px' }}><span style={{ background: st.bg, color: st.cor, padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>{st.icon}{st.label}</span></td>
                        <td style={{ padding: '11px 14px' }}><button onClick={() => setGerenciar(r)} title="Gerenciar tabelas" style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}><FileSpreadsheet size={14} /> Tabelas</button></td>
                      </tr>
                    );
                  })}
                  {filtradas.length === 0 && <tr><td colSpan={9} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>Nada encontrado.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {aba === 'csv' && <ImportarCSV cidades={cidades} />}
      {aba === 'planos' && <ImportarArquivo cidades={cidades} endpoint="planos" titulo="Importar Planos (CSV)" dica="Colunas aceitas: plano/nome, acomodacao, abrangencia, segmento, linha, reembolso. Atualiza por nome (sem duplicar)." />}
      {aba === 'rede' && <ImportarArquivo cidades={cidades} endpoint="rede" titulo="Importar Rede Credenciada (CSV)" dica="Colunas: hospital/nome, cidade, bairro, regiao. Escolha Hospital ou Laboratório/Clínica." comTipo />}
      {aba === 'info' && <ImportarInfo cidades={cidades} />}
      {aba === 'pdf' && <ImportarPDF cidades={cidades} />}
      {aba === 'json' && <ImportarJSON />}

      {gerenciar && <GerenciarTabelas op={gerenciar} onClose={() => setGerenciar(null)} onChanged={carregar} />}
    </div>
  );
}

// Modal: lista as tabelas da operadora e permite excluir (individual ou em massa)
function GerenciarTabelas({ op, onClose, onChanged }: any) {
  const [tabs, setTabs] = useState<any[]>([]);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const carregar = () => { setLoading(true); fetch(`${API}/catalogo/operadoras/${op.id}/tabelas`).then(r => r.ok ? r.json() : []).then(d => { setTabs(Array.isArray(d) ? d : []); setSel(new Set()); }).finally(() => setLoading(false)); };
  useEffect(() => { carregar(); }, [op.id]);
  const toggle = (id: number) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const todos = () => setSel(s => s.size === tabs.length ? new Set() : new Set(tabs.map(t => t.id)));
  const excluir = async (ids: number[]) => {
    if (!ids.length) return;
    if (!confirm(`Excluir ${ids.length} tabela(s) de ${op.nome}? Os preços dessas tabelas serão apagados.`)) return;
    setBusy(true);
    try {
      const r = await fetch(`${API}/catalogo/tabelas/excluir`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
      const d = await r.json();
      if (d.error) alert(d.error); else { carregar(); onChanged && onChanged(); }
    } catch { alert('Erro ao excluir.'); } finally { setBusy(false); }
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: '#fff', width: 620, maxWidth: '94vw', maxHeight: '86vh', borderRadius: 14, padding: 22, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Tabelas — {op.nome}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><X size={20} /></button>
        </div>
        <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 12px' }}>{op.cidade} · {tabs.length} tabela(s). Selecione para excluir.</p>
        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
          <button onClick={todos} style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', color: '#475569' }}>{sel.size === tabs.length && tabs.length ? 'Limpar seleção' : 'Selecionar todas'}</button>
          <button disabled={!sel.size || busy} onClick={() => excluir([...sel])} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: sel.size ? '#dc2626' : '#fca5a5', color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: sel.size ? 'pointer' : 'default', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Trash2 size={14} /> Excluir selecionadas ({sel.size})</button>
        </div>
        <div style={{ overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
          {loading ? <div style={{ padding: 20, color: '#94a3b8' }}>Carregando…</div> :
            tabs.length === 0 ? <div style={{ padding: 20, color: '#94a3b8' }}>Sem tabelas.</div> :
              tabs.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                  <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{t.nome}</div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{t.nPrecos} preços · {t.categoria}</div>
                  </div>
                  <button onClick={() => excluir([t.id])} disabled={busy} title="Excluir esta tabela" style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: 8, padding: '6px 8px', cursor: 'pointer', color: '#dc2626' }}><Trash2 size={14} /></button>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
}

function ImportarCSV({ cidades }: any) {
  const [form, setForm] = useState<any>({ operadora_nome: '', operadora_slug: '', cidade_id: '', tabela_nome: '' });
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };

  const enviar = async () => {
    if (!file || !form.operadora_nome) { alert('Informe a operadora e o arquivo CSV.'); return; }
    setLoading(true); setRes(null);
    const fd = new FormData();
    fd.append('file', file);
    Object.entries(form).forEach(([k, v]) => v && fd.append(k, v as string));
    const r = await fetch(`${API}/catalogo/importar/csv`, { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    setRes(r.ok ? j : { erro: j.error || 'Falha' });
    setLoading(false);
  };

  return (
    <div style={{ maxWidth: 620, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: 24 }}>
      <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 8px' }}>CSV no formato matriz: 1ª coluna = faixa etária, demais colunas = planos (cabeçalho com nomes). Substitui os preços da tabela sem duplicar.</p>
      <label style={lbl}>Operadora (nome)</label><input style={inp} value={form.operadora_nome} onChange={e => setForm({ ...form, operadora_nome: e.target.value })} placeholder="Ex: Amil Saúde" />
      <label style={lbl}>Operadora (slug opcional)</label><input style={inp} value={form.operadora_slug} onChange={e => setForm({ ...form, operadora_slug: e.target.value })} placeholder="amil" />
      <label style={lbl}>Região</label>
      <select style={inp} value={form.cidade_id} onChange={e => setForm({ ...form, cidade_id: e.target.value })}><option value="">Selecione...</option>{cidades.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      <label style={lbl}>Nome da tabela</label><input style={inp} value={form.tabela_nome} onChange={e => setForm({ ...form, tabela_nome: e.target.value })} placeholder="Ex: PME 3 a 29 Compulsória" />
      <label style={lbl}>Arquivo CSV</label>
      <input type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)} style={{ ...inp, padding: '8px' }} />
      <button onClick={enviar} disabled={loading} style={{ marginTop: 18, padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Upload size={16} />{loading ? 'Importando...' : 'Importar CSV'}</button>
      {res && <ResultadoImport res={res} />}
    </div>
  );
}

function ImportarJSON() {
  const [texto, setTexto] = useState('');
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const onFile = (f: File) => { const reader = new FileReader(); reader.onload = () => setTexto(String(reader.result || '')); reader.readAsText(f); };
  const enviar = async () => {
    let body: any;
    try { body = JSON.parse(texto); } catch { alert('JSON inválido.'); return; }
    setLoading(true); setRes(null);
    const r = await fetch(`${API}/catalogo/importar/json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setRes(r.ok ? j : { erro: j.error || 'Falha' });
    setLoading(false);
  };

  return (
    <div style={{ maxWidth: 720, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: 24 }}>
      <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 12px' }}>Cole o JSON no formato <code>{'{ precos: [{ operadora_slug, operadora_nome, tabela_slug, tabela_nome, plano_slug, plano_nome, acomodacao, faixa_codigo, preco }] }'}</code> ou um array direto. Faz upsert por slug.</p>
      <input type="file" accept=".json,application/json" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} style={{ marginBottom: 12 }} />
      <textarea value={texto} onChange={e => setTexto(e.target.value)} placeholder='{ "precos": [ ... ] }' style={{ width: '100%', minHeight: 220, padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12, fontFamily: 'monospace' }} />
      <button onClick={enviar} disabled={loading} style={{ marginTop: 14, padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Upload size={16} />{loading ? 'Importando...' : 'Importar JSON'}</button>
      {res && <ResultadoImport res={res} />}
    </div>
  );
}

function ImportarArquivo({ cidades, endpoint, titulo, dica, comTipo }: any) {
  const [form, setForm] = useState<any>({ operadora_nome: '', operadora_slug: '', cidade_id: '', tipo: 'hospital' });
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };
  const enviar = async () => {
    if (!file || !form.operadora_nome) { alert('Informe a operadora e o arquivo.'); return; }
    setLoading(true); setRes(null);
    const fd = new FormData(); fd.append('file', file);
    Object.entries(form).forEach(([k, v]) => v && fd.append(k, v as string));
    if (!comTipo) fd.delete('tipo');
    const r = await fetch(`${API}/catalogo/importar/${endpoint}`, { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({})); setRes(r.ok ? j : { erro: j.error || 'Falha' }); setLoading(false);
  };
  return (
    <div style={{ maxWidth: 620, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: 24 }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 800 }}>{titulo}</h3>
      <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 8px' }}>{dica}</p>
      <label style={lbl}>Operadora (nome)</label><input style={inp} value={form.operadora_nome} onChange={e => setForm({ ...form, operadora_nome: e.target.value })} placeholder="Ex: Amil Saúde" />
      <label style={lbl}>Operadora (slug opcional)</label><input style={inp} value={form.operadora_slug} onChange={e => setForm({ ...form, operadora_slug: e.target.value })} placeholder="amil" />
      <label style={lbl}>Região</label><select style={inp} value={form.cidade_id} onChange={e => setForm({ ...form, cidade_id: e.target.value })}><option value="">Selecione a região...</option>{cidades.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
      {comTipo && <><label style={lbl}>Tipo</label><select style={inp} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}><option value="hospital">Hospital</option><option value="laboratorio">Laboratório / Clínica</option></select></>}
      <label style={lbl}>Arquivo CSV</label><input type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)} style={{ ...inp, padding: '8px' }} />
      <button onClick={enviar} disabled={loading} style={{ marginTop: 18, padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Upload size={16} />{loading ? 'Importando...' : 'Importar'}</button>
      {res && <ResultadoImport res={res} />}
    </div>
  );
}

function ImportarInfo({ cidades }: any) {
  const [form, setForm] = useState<any>({ operadora_nome: '', operadora_slug: '', cidade_id: '', titulo: '', resumo: '', conteudo: '' });
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };
  const enviar = async () => {
    if (!form.operadora_nome || !form.conteudo) { alert('Informe a operadora e o conteúdo.'); return; }
    setLoading(true); setRes(null);
    const r = await fetch(`${API}/catalogo/importar/info`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({})); setRes(r.ok ? j : { erro: j.error || 'Falha' }); setLoading(false);
  };
  return (
    <div style={{ maxWidth: 700, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: 24 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>Mais Informações da Operadora</h3>
      <label style={lbl}>Operadora (nome)</label><input style={inp} value={form.operadora_nome} onChange={e => setForm({ ...form, operadora_nome: e.target.value })} placeholder="Ex: Amil Saúde" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div><label style={lbl}>Slug (opcional)</label><input style={inp} value={form.operadora_slug} onChange={e => setForm({ ...form, operadora_slug: e.target.value })} placeholder="amil" /></div>
        <div><label style={lbl}>Cidade</label><select style={inp} value={form.cidade_id} onChange={e => setForm({ ...form, cidade_id: e.target.value })}><option value="">Selecione...</option>{cidades.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      </div>
      <label style={lbl}>Resumo (curto)</label><input style={inp} value={form.resumo} onChange={e => setForm({ ...form, resumo: e.target.value })} placeholder="Resumo da operadora" />
      <label style={lbl}>Conteúdo (texto / markdown)</label><textarea style={{ ...inp, minHeight: 180 }} value={form.conteudo} onChange={e => setForm({ ...form, conteudo: e.target.value })} placeholder="Regras de comercialização, abrangência, observações..." />
      <button onClick={enviar} disabled={loading} style={{ marginTop: 16, padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Upload size={16} />{loading ? 'Salvando...' : 'Salvar Informações'}</button>
      {res && <ResultadoImport res={res} />}
    </div>
  );
}

function ResultadoImport({ res }: any) {
  if (res.erro) return <div style={{ marginTop: 16, padding: 14, background: '#fee2e2', color: '#b91c1c', borderRadius: 8, fontSize: 14 }}>❌ {res.erro}</div>;
  const partes = [];
  if (res.operadora) partes.push(`operadora: ${res.operadora}`);
  if (res.novos != null) partes.push(`novos: ${res.novos}`);
  if (res.atualizados != null) partes.push(`atualizados: ${res.atualizados}`);
  if (res.inseridos != null) partes.push(`inseridos: ${res.inseridos}`);
  if (res.planos != null && res.tabela) partes.push(`planos: ${res.planos}`);
  if (res.tabelas != null) partes.push(`tabelas: ${res.tabelas}`);
  if (res.precos != null) partes.push(`preços: ${res.precos}`);
  if (res.operadoras != null) partes.push(`operadoras novas: ${res.operadoras}`);
  if (res.ignorados) partes.push(`ignorados: ${res.ignorados}`);
  if (res.hospitais != null) partes.push(`hospitais: ${res.hospitais}`);
  if (res.laboratorios != null) partes.push(`laboratórios: ${res.laboratorios}`);
  if (res.vinculos != null) partes.push(`vínculos plano↔hospital: ${res.vinculos}`);
  if (res.caracteres != null) partes.push(`${res.caracteres} caracteres`);
  if (res.tipo) partes.push(`(${res.tipo})`);
  return (
    <div style={{ marginTop: 16, padding: 14, background: '#dcfce7', color: '#166534', borderRadius: 8, fontSize: 14 }}>
      ✅ Importado! {res.tabela ? <b>{res.tabela} </b> : ''}{partes.join(' · ')}
    </div>
  );
}

// Importa os 3 tipos de PDF (preços / rede / mais-info) com PRÉ-VISUALIZAÇÃO e correção
function ImportarPDF({ cidades }: any) {
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };
  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box' };
  const [form, setForm] = useState<any>({ operadora_nome: '', operadora_slug: '', cidade_id: '', tipo: 'precos', categoria: 'saude' });
  const [operadoras, setOperadoras] = useState<any[]>([]);
  useEffect(() => {
    if (!form.cidade_id) { setOperadoras([]); return; }
    fetch(`${API}/produtos/operadoras?cidade_id=${form.cidade_id}`).then(r => r.ok ? r.json() : []).then(d => setOperadoras(Array.isArray(d) ? d : [])).catch(() => setOperadoras([]));
  }, [form.cidade_id]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [planos, setPlanos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<any>(null);
  const endpoint = form.tipo === 'precos' ? 'pdf-precos' : form.tipo === 'rede' ? 'pdf-rede' : 'pdf-info';

  const enviar = async (dry: boolean) => {
    if (!file || !form.operadora_nome) { alert('Informe a operadora e selecione o PDF.'); return; }
    setLoading(true); setRes(null);
    const fd = new FormData();
    fd.append('arquivo', file);
    fd.append('operadora_nome', form.operadora_nome);
    fd.append('operadora_slug', form.operadora_slug);
    fd.append('cidade_id', form.cidade_id);
    fd.append('categoria', form.categoria || 'saude');
    if (dry) fd.append('dry_run', '1');
    else if (form.tipo !== 'info') fd.append('planos', JSON.stringify(planos));
    try {
      const r = await fetch(`${API}/catalogo/importar/${endpoint}`, { method: 'POST', body: fd });
      const d = await r.json();
      if (!r.ok) { setRes({ erro: d.error }); setLoading(false); return; }
      if (dry) {
        setPreview(d);
        const n = d.num_colunas || 0;
        // usa o cabeçalho DETECTADO do PDF; se não detectou, deixa colunas em branco para preencher
        setPlanos((d.planos_detectados && d.planos_detectados.length === n)
          ? d.planos_detectados
          : Array.from({ length: n }, (_, i) => ({ nome: `Coluna ${i + 1}`, acomodacao: '' })));
      }
      else { setRes(d); setPreview(null); }
    } catch { setRes({ erro: 'Erro de conexão.' }); }
    setLoading(false);
  };
  const setPl = (i: number, k: string, v: string) => setPlanos(p => p.map((x, j) => j === i ? { ...x, [k]: v } : x));
  const salvarLinkDental = async () => {
    if (!form.operadora_nome) { alert('Informe a operadora.'); return; }
    setLoading(true); setRes(null);
    try {
      const r = await fetch(`${API}/catalogo/rede-link-dental`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operadora_nome: form.operadora_nome, operadora_slug: form.operadora_slug, cidade_id: form.cidade_id, link: form.linkDental || '' }) });
      const d = await r.json();
      setRes(r.ok ? { ok: true, msg: 'Link da rede dental salvo.' } : { erro: d.error });
    } catch { setRes({ erro: 'Erro de conexão.' }); }
    setLoading(false);
  };
  const ehRedeDental = form.tipo === 'rede' && form.categoria === 'dental';

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 24, maxWidth: 820 }}>
      <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 8px' }}>Suba o PDF da operadora. O sistema lê automaticamente e mostra uma <b>pré-visualização</b> para você conferir/corrigir antes de importar.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div><label style={lbl}>Região</label><select style={inp} value={form.cidade_id} onChange={e => setForm({ ...form, cidade_id: e.target.value, operadora_slug: '', operadora_nome: '' })}><option value="">— escolha a região —</option>{cidades.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
        <div>
          <label style={lbl}>Operadora</label>
          <select style={inp} value={form.operadora_slug || '__nova__'} onChange={e => { const v = e.target.value; if (v === '__nova__') setForm({ ...form, operadora_slug: '', operadora_nome: '' }); else { const o = operadoras.find((x: any) => x.slug === v); setForm({ ...form, operadora_slug: v, operadora_nome: o?.nome || '' }); } }}>
            <option value="__nova__">➕ Nova operadora…</option>
            {operadoras.map((o: any) => <option key={o.id} value={o.slug}>{o.nome} — substituir</option>)}
          </select>
        </div>
      </div>
      {!form.operadora_slug && <div><label style={lbl}>Nome da nova operadora</label><input style={inp} value={form.operadora_nome} onChange={e => setForm({ ...form, operadora_nome: e.target.value })} placeholder="Ex: Alice" /></div>}
      {form.operadora_slug && <div style={{ fontSize: 12.5, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginTop: 8 }}>⚠️ Vai <b>substituir</b> os dados de <b>{form.operadora_nome}</b> nesta região (snapshot: apaga os antigos do tipo escolhido e grava os do PDF).</div>}
      <label style={lbl}>Tipo de PDF</label>
      <div style={{ display: 'flex', gap: 8 }}>
        {[['precos', 'Preços'], ['rede', 'Rede credenciada'], ['info', 'Mais informações']].map(([v, t]) => (
          <button key={v} onClick={() => { setForm({ ...form, tipo: v }); setPreview(null); setRes(null); }} style={{ padding: '8px 14px', borderRadius: 20, border: form.tipo === v ? '1px solid #2563eb' : '1px solid #cbd5e1', background: form.tipo === v ? '#2563eb' : '#fff', color: form.tipo === v ? '#fff' : '#475569', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{t}</button>
        ))}
      </div>
      <label style={lbl}>Categoria</label>
      <div style={{ display: 'flex', gap: 8 }}>
        {[['saude', 'Saúde'], ['dental', 'Dental']].map(([v, t]) => (
          <button key={v} onClick={() => setForm({ ...form, categoria: v })} style={{ padding: '8px 16px', borderRadius: 20, border: form.categoria === v ? '1px solid #2563eb' : '1px solid #cbd5e1', background: form.categoria === v ? '#2563eb' : '#fff', color: form.categoria === v ? '#fff' : '#475569', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{t}</button>
        ))}
      </div>

      {ehRedeDental ? (
        <>
          <label style={lbl}>Link da rede credenciada (Dental)</label>
          <input style={inp} value={form.linkDental || ''} onChange={e => setForm({ ...form, linkDental: e.target.value })} placeholder="https://… (página de busca da rede dental)" />
          <div style={{ marginTop: 16 }}>
            <button onClick={salvarLinkDental} disabled={loading} style={{ padding: '11px 22px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{loading ? 'Salvando…' : 'Salvar link'}</button>
          </div>
        </>
      ) : (
        <>
          <label style={lbl}>{form.tipo === 'precos' ? 'Arquivo (PDF, CSV ou XLSX)' : form.tipo === 'info' ? 'Arquivo (PDF, MD ou TXT)' : 'Arquivo PDF'}</label>
          <input type="file"
            accept={form.tipo === 'precos' ? '.pdf,.csv,.xlsx,.xls' : form.tipo === 'info' ? '.pdf,.md,.txt' : 'application/pdf'}
            onChange={e => { setFile(e.target.files?.[0] || null); setPreview(null); setRes(null); }} />
          <div style={{ marginTop: 16 }}>
            <button onClick={() => enviar(true)} disabled={loading} style={{ padding: '11px 22px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{loading ? 'Lendo…' : '👁️ Pré-visualizar'}</button>
          </div>
        </>
      )}

      {preview && (
        <div style={{ marginTop: 18, padding: 16, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10 }}>
          {form.tipo === 'precos' && (
            <>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>📊 {preview.num_tabelas} tabela(s), {preview.num_colunas} coluna(s)</div>
              {(preview.tabelas || []).slice(0, 8).map((t: any, i: number) => (
                <div key={i} style={{ fontSize: 12.5, color: '#475569', marginTop: 6 }}><b>{t.nome}</b> — {t.faixas?.length} faixas {t.faixas?.[0] ? `· ex.: ${t.faixas[0].faixa} = ${t.faixas[0].valores.join(' / ')}` : ''}</div>
              ))}
            </>
          )}
          {form.tipo === 'rede' && (
            <>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>🏥 {preview.num_hospitais} hospitais · 🔬 {preview.num_laboratorios} labs · {preview.num_colunas} coluna(s)</div>
              {(preview.hospitais || []).slice(0, 6).map((h: any, i: number) => (
                <div key={i} style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>• {h.nome} ({h.cidade || '-'}) — {h.cobertura?.join(' ')}</div>
              ))}
            </>
          )}
          {form.tipo === 'info' && (
            <div style={{ fontSize: 13, color: '#475569' }}><b>{preview.caracteres} caracteres.</b><div style={{ marginTop: 6, whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto' }}>{preview.inicio}</div></div>
          )}

          {/* nomear/corrigir as colunas (preços e rede) */}
          {form.tipo !== 'info' && planos.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 6 }}>Nomeie as colunas (planos) na ordem do PDF:</div>
              {planos.map((p, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '24px 2fr 1.2fr', gap: 8, marginBottom: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>{i + 1}</span>
                  <input style={inp} value={p.nome} onChange={e => setPl(i, 'nome', e.target.value)} placeholder="Nome do plano" />
                  <select style={inp} value={p.acomodacao} onChange={e => setPl(i, 'acomodacao', e.target.value)}><option value="">Acomodação…</option><option value="Enfermaria">Enfermaria</option><option value="Quarto">Apartamento/Quarto</option></select>
                </div>
              ))}
            </div>
          )}

          <button onClick={() => enviar(false)} disabled={loading} style={{ marginTop: 14, padding: '12px 24px', borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>{loading ? 'Importando…' : '✅ Importar / Corrigir'}</button>
        </div>
      )}

      {res && <ResultadoImport res={res} />}
    </div>
  );
}
