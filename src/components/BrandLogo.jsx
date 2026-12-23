import React from 'react';

export default function BrandLogo({ variant = 'default', centered = false, sublabel = null }) {
  return (
    <div
      className={`brand-logo brand-logo--${variant} ${centered ? 'brand-logo--centered' : ''}`}
      aria-label="BSI Maslahat, Amil Zakat dan Nazhir Wakaf Nasional"
    >
      <div className="brand-wordmark">
        <span className="brand-bsi">BSI</span>
        <span className="brand-maslahat">MASLAHAT</span>
      </div>
      <div className="brand-tagline">Amil Zakat &amp; Nazhir Wakaf Nasional</div>
      {sublabel ? <div className="brand-sublabel">{sublabel}</div> : null}
    </div>
  );
}
