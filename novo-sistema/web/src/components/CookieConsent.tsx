import React, { useEffect, useState } from 'react';

export default function CookieConsent() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem('cookie_consent')) setShow(true); } catch { /* ignore */ }
  }, []);
  const aceitar = () => { try { localStorage.setItem('cookie_consent', '1'); } catch { /* ignore */ } setShow(false); };
  if (!show) return null;
  return (
    <div style={{ position: 'fixed', bottom: 16, left: 16, right: 16, maxWidth: 560, margin: '0 auto', background: '#0f172a', color: '#fff', borderRadius: '14px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', zIndex: 5000, boxShadow: '0 12px 30px -8px rgba(0,0,0,0.4)' }}>
      <span style={{ fontSize: '13px', lineHeight: 1.5, flex: 1, minWidth: 220 }}>
        🍪 Usamos cookies para melhorar sua experiência. Ao continuar, você concorda com nossa{' '}
        <a href="/seguros/painel/lgpd" style={{ color: '#7dd3fc', textDecoration: 'underline' }}>Política de Privacidade</a>.
      </span>
      <button onClick={aceitar} style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 18px', fontWeight: 700, cursor: 'pointer', fontSize: '13px' }}>Aceitar</button>
    </div>
  );
}
