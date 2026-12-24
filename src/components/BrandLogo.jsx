import React from 'react';

export default function BrandLogo({ variant = 'default', centered = false, sublabel = null }) {
  return (
    <div
      className={`brand-logo brand-logo--${variant} ${centered ? 'brand-logo--centered' : ''}`}
      aria-label="BSI Maslahat, Amil Zakat dan Nazhir Wakaf Nasional"
    >
      <img
        className="brand-logo-image"
        src="/assets/bsi-maslahat-logo.webp"
        alt="BSI Maslahat, Amil Zakat dan Nazhir Wakaf Nasional"
      />
      {sublabel ? <div className="brand-sublabel">{sublabel}</div> : null}
    </div>
  );
}
