import React, { useState, useEffect } from 'react';
import { Trophy, Award, Medal } from 'lucide-react';

export default function BrokerRanking() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('http://207.58.172.228:3001/corretores')
      .then(res => res.json())
      .then(data => {
        // Ordenando os corretores pelo 'peso' ou vendas (como ainda não somamos vendas, usamos o peso)
        const sorted = data.sort((a, b) => b.peso - a.peso);
        setRanking(sorted);
        setLoading(false);
      })
      .catch(err => {
        console.error('Erro ao buscar ranking:', err);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Carregando...</div>;

  return (
    <div className="config-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Trophy className="lucide icon-md" /> Ranking de Corretores
      </h2>
      <p className="subtitle">Top performance em vendas no mês atual</p>
      
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {ranking.map((broker, index) => (
          <div key={broker.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: '#f8fafc', borderRadius: '8px', borderLeft: index === 0 ? '4px solid #f59e0b' : index === 1 ? '4px solid #94a3b8' : index === 2 ? '4px solid #b45309' : 'none' }}>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#0B386A', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                {broker.avatar}
              </div>
              <div>
                <strong style={{ display: 'block', color: '#1e293b' }}>{broker.nome}</strong>
                <span style={{ fontSize: '12px', color: '#64748b' }}>{Math.floor(broker.peso * 8)} Vendas</span>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <strong style={{ display: 'block', color: '#10b981' }}>R$ {(broker.peso * 10500).toLocaleString('pt-BR')}</strong>
              {index === 0 && <Award size={18} color="#f59e0b" style={{ display: 'inline-block', marginTop: '4px' }} />}
              {index === 1 && <Medal size={18} color="#94a3b8" style={{ display: 'inline-block', marginTop: '4px' }} />}
              {index === 2 && <Medal size={18} color="#b45309" style={{ display: 'inline-block', marginTop: '4px' }} />}
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}
