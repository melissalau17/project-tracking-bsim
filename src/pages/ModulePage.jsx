import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function ModulePage({ title, stageInfo, description, items = [] }) {
  return (
    <main className="dashboard-page">
      <div className="module-header">
        <div>
          <span className="module-badge">{stageInfo}</span>
          <h1 className="dash-title">{title}</h1>
          <p className="dash-subtitle">{description}</p>
        </div>
        <Link to="/dashboard" className="tracker-btn-outline">
          <ArrowLeft size={15} />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>

      <section className="panel-card">
        <h2 className="panel-title">Ringkasan Modul</h2>
        <div className="module-list">
          {items.map((item) => (
            <div key={item.title} className="module-item">
              <CheckCircle2 size={18} className="module-item-icon" />
              <div>
                <div className="module-item-title">{item.title}</div>
                <div className="module-item-desc">{item.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
