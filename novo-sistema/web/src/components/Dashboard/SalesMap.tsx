import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { MapPin } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Componente para forçar o mapa a recalcular seu tamanho e remover as áreas cinzas
function MapRefresher() {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 400); // Dá um tempo para a div flex crescer e então re-renderiza os tiles
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

// Função para criar o ícone customizado com o avatar (iniciais)
const createAvatarIcon = (avatar: string, color: string) => {
  return L.divIcon({
    className: 'custom-avatar-pin',
    html: `
      <div style="
        background-color: ${color}; 
        color: white; 
        width: 36px; 
        height: 36px; 
        border-radius: 50%; 
        display: flex; 
        align-items: center; 
        justify-content: center; 
        font-weight: 800; 
        font-size: 14px;
        border: 3px solid white; 
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
      ">
        ${avatar}
      </div>
      <div style="
        width: 0;
        height: 0;
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-top: 8px solid ${color};
        position: absolute;
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
        filter: drop-shadow(0 2px 2px rgba(0,0,0,0.2));
      "></div>
    `,
    iconSize: [36, 44],
    iconAnchor: [18, 44], // Ponto que encosta no mapa
    popupAnchor: [0, -44] // Onde o balão de popup aparece
  });
};

export default function SalesMap() {
  const [vendas, setVendas] = useState([]);

  useEffect(() => {
    fetch('http://207.58.172.228:3001/vendas')
      .then(res => res.json())
      .then(data => setVendas(data))
      .catch(err => console.error('Erro ao buscar vendas:', err));
  }, []);

  return (
    <div className="config-card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MapPin className="lucide icon-md" /> Mapa de Vendas (SP)
      </h2>
      <p className="subtitle">Localização geográfica dos últimos contratos fechados</p>
      
      <div style={{ height: '420px', minHeight: '420px', borderRadius: '8px', overflow: 'hidden', marginTop: '8px', zIndex: 0 }}>
        <MapContainer center={[-23.5505, -46.6333]} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
          <MapRefresher />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {vendas.map(pin => (
            <Marker key={pin.id} position={[pin.lat, pin.lng]} icon={createAvatarIcon(pin.corretor?.avatar || '?', '#f59e0b')}>
              <Popup>
                <strong>{pin.titulo}</strong>
                <br/>
                Corretor: {pin.corretor?.nome}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
