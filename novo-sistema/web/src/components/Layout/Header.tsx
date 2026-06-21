import React from 'react';
import { Bell, Search, User } from 'lucide-react';
import './Layout.css';

interface HeaderProps {
  title?: string;
  subtitle?: string;
}

export default function Header({ title = "Visão Geral", subtitle = "Acompanhe seus resultados." }: HeaderProps) {
  return (
    <header className="main-header">
      <div className="header-titles">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="header-actions">
        <div className="search-bar">
          <Search size={16} />
          <input type="text" placeholder="Buscar clientes ou leads..." />
        </div>
        
        <button className="icon-btn">
          <Bell size={20} />
          <span className="badge">3</span>
        </button>
        
        <div className="user-profile">
          <div className="avatar">
            <User size={20} />
          </div>
          <div className="user-info">
            <strong>Admin</strong>
            <span>Corretor</span>
          </div>
        </div>
      </div>
    </header>
  );
}
