import React, { useState, useEffect } from 'react';
import { DollarSign, Plus, MapPin, ClipboardList, TrendingUp, Search } from 'lucide-react';

export default function VendasView() {
  const [vendas, setVendas] = useState([]);
  const [corretores, setCorretores] = useState([]);
  
  // Estados do Form (Adição)
  const [valor, setValor] = useState('');
  const [titulo, setTitulo] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [corretorId, setCorretorId] = useState('');

  // Edição de venda
  const [editVenda, setEditVenda] = useState<any>(null);
  const salvarEdicao = async () => {
    if (!editVenda) return;
    const r = await fetch(`http://207.58.172.228:3001/vendas/${editVenda.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ titulo: editVenda.titulo, valor: editVenda.valor }) });
    if (r.ok) { setEditVenda(null); fetchData(); } else alert('Erro ao editar.');
  };

  // Estados dos Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroPeriodo, setFiltroPeriodo] = useState('todos');
  const [filtroCorretor, setFiltroCorretor] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  const fetchData = async () => {
    try {
      const [vendasRes, corretoresRes] = await Promise.all([
        fetch('http://207.58.172.228:3001/vendas'),
        fetch('http://207.58.172.228:3001/corretores')
      ]);
      const dataVendas = await vendasRes.json();
      setVendas(Array.isArray(dataVendas) ? dataVendas : []);
      setCorretores(await corretoresRes.json());
    } catch (err) {
      console.error('Erro ao buscar dados:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAdd = async () => {
    if (!valor || !titulo || !lat || !lng || !corretorId) return alert('Preencha todos os campos!');
    try {
      await fetch('http://207.58.172.228:3001/vendas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valor, titulo, lat, lng, corretorId })
      });
      setValor(''); setTitulo(''); setLat(''); setLng(''); setCorretorId('');
      fetchData();
    } catch (err) {
      console.error('Erro ao registrar venda:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja remover esta venda?')) return;
    try {
      await fetch(`http://207.58.172.228:3001/vendas/${id}`, { method: 'DELETE' });
      fetchData();
    } catch (err) {
      console.error('Erro ao deletar:', err);
    }
  };

  // Lógica de Filtro
  const vendasFiltradas = vendas.filter((v: any) => {
    // Filtro Texto
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const titulo = v.titulo?.toLowerCase() || '';
      if (!titulo.includes(term)) return false;
    }


    // Filtro Corretor
    if (filtroCorretor !== 'todos' && v.corretorId?.toString() !== filtroCorretor) return false;

    // Filtro Período (Simulação básica)
    if (filtroPeriodo !== 'todos') {
      const dataVenda = new Date(v.createdAt || Date.now());
      const hoje = new Date();
      if (filtroPeriodo === 'hoje' && dataVenda.toDateString() !== hoje.toDateString()) return false;
      if (filtroPeriodo === 'mes' && dataVenda.getMonth() !== hoje.getMonth()) return false;
    }

    return true;
  });

  return (
    <div className="tab-content active" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 className="view-title" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ClipboardList className="lucide icon-lg" color="var(--primary-color)" />
            Suas Vendas Fechadas
          </h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>
            Acompanhe o seu histórico financeiro de comissões e aplique filtros.
          </p>
        </div>
        <button 
          className="btn btn-primary" 
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px', fontSize: '16px' }}
          onClick={() => window.location.href = '/painel/cadastro-venda'}
        >
          <Plus size={20} /> Cadastrar Nova Venda
        </button>
      </div>

      <div className="stats-grid" style={{ marginBottom: '24px' }}>
        <div className="stat-card" style={{ borderLeft: '4px solid var(--primary-color)' }}>
            <div className="stat-icon" style={{ color: 'var(--primary-color)' }}><DollarSign className="lucide icon-stat" /></div>
            <div className="stat-value">{vendasFiltradas.length}</div>
            <div className="stat-label">Vendas Encontradas</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
            <div className="stat-icon" style={{ color: '#10b981' }}><TrendingUp className="lucide icon-stat" /></div>
            <div className="stat-value">
              R$ {vendasFiltradas.reduce((acc: any, v: any) => acc + (v.valor || 0), 0).toLocaleString('pt-BR')}
            </div>
            <div className="stat-label">Volume do Período/Filtro</div>
        </div>
      </div>

      {/* Barra de Filtros Avançados */}
      <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: '24px' }}>
        <div style={{ flex: '1', minWidth: '200px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Buscar Venda / Cliente</label>
          <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 12px' }}>
            <Search size={16} color="#94a3b8" />
            <input 
              type="text" 
              placeholder="Digite o nome..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px', backgroundColor: 'transparent' }}
            />
          </div>
        </div>

        <div style={{ flex: '1', minWidth: '150px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Período</label>
          <select value={filtroPeriodo} onChange={e => setFiltroPeriodo(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
            <option value="todos">Todo o período</option>
            <option value="hoje">Hoje</option>
            <option value="semana">Esta Semana</option>
            <option value="mes">Este Mês</option>
          </select>
        </div>

        <div style={{ flex: '1', minWidth: '150px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Corretor</label>
          <select value={filtroCorretor} onChange={e => setFiltroCorretor(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
            <option value="todos">Todos os Corretores</option>
            <option value="1">Roberto Nunes</option>
            <option value="2">Ana Costa</option>
            <option value="3">João Silva</option>
          </select>
        </div>

      </div>

      <div className="config-card">
          <div className="table-wrapper" style={{ overflowX: 'auto' }}>
              <table className="corretores-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                  <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Status</th>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Data</th>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Descrição do Negócio</th>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Corretor</th>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>Valor (R$)</th>
                      <th style={{ padding: '16px', fontSize: '13px', color: '#64748b', textAlign: 'right' }}>Ações</th>
                  </tr>
                  </thead>
                  <tbody>
                      {vendasFiltradas.length === 0 ? (
                        <tr><td colSpan={6} style={{textAlign:'center', padding:'40px', color:'#94a3b8', fontSize: '15px'}}>Nenhuma venda encontrada para estes filtros.</td></tr>
                      ) : (
                        vendasFiltradas.map((v: any) => (
                          <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '16px' }}><span style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 600 }}>PAGO</span></td>
                            <td style={{ padding: '16px', color: '#64748b' }}>{new Date(v.createdAt || Date.now()).toLocaleDateString('pt-BR')}</td>
                            <td style={{ padding: '16px', fontWeight: 600, color: '#334155' }}>{v.titulo}</td>
                            <td style={{ padding: '16px', color: '#64748b' }}>{v.corretor?.nome || '—'}</td>
                            <td style={{ padding: '16px', color: '#10b981', fontWeight: 800, fontSize: '15px' }}>R$ {(v.valor).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
                            <td style={{ padding: '16px', textAlign: 'right' }}>
                              <button onClick={() => setEditVenda({ id: v.id, titulo: v.titulo, valor: v.valor })} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', marginRight: '8px', padding: '6px' }} title="Editar Venda">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                              </button>
                              <button onClick={() => handleDelete(v.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '6px' }} title="Excluir Venda">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                  </tbody>
              </table>
          </div>
      </div>

      {editVenda && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 420, padding: 28 }}>
            <h2 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 800 }}>Editar Venda</h2>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Descrição</label>
            <input value={editVenda.titulo} onChange={e => setEditVenda({ ...editVenda, titulo: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', marginBottom: 14 }} />
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Valor (R$)</label>
            <input type="number" value={editVenda.valor} onChange={e => setEditVenda({ ...editVenda, valor: e.target.value })} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
              <button onClick={() => setEditVenda(null)} style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvarEdicao} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
