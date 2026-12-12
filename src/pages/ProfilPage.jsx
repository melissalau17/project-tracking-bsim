import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { adminApi, getAccessToken } from '../services/api';
import '../styles/ops-pages.css';

export default function ProfilPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { appendAudit } = useHcd();

  const [startDate, setStartDate] = useState('20 Nov 2026');
  const [endDate, setEndDate] = useState('22 Nov 2026');
  const [delegateTo, setDelegateTo] = useState('Amil Citra Sari (Asmen Cadangan CRG)');
  const [onLeave, setOnLeave] = useState(false);
  const [photoLabel, setPhotoLabel] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const handlePhotoUpload = () => {
    setPhotoLabel('Foto profil diperbarui (avatar-amil.png)');
    showToast('Foto profil berhasil dipilih dan siap disimpan.');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const nextLeave = !onLeave;
    if (getAccessToken() && user?.id && user.id !== 'demo-user-1') {
      try {
        await adminApi.updateUserLeave(user.id, {
          availabilityStatus: nextLeave ? 'ON_LEAVE' : 'ACTIVE',
          leaveUntil: nextLeave ? '2026-11-22' : null,
          delegateUserId: null
        });
      } catch (err) {
        showToast(err?.message || 'Gagal memperbarui status cuti ke server.');
        return;
      }
    }
    setOnLeave(nextLeave);
    appendAudit({
      actor: user?.name || 'Amil Erawan',
      module: 'Profil & Alih Tugas',
      category: 'USER',
      detail: `${user?.name || 'Amil Erawan'} mengaktifkan delegasi tugas cuti (${startDate} – ${endDate}) ke ${delegateTo}.`,
      result: 'Sukses',
      tone: 'mint',
    });
    showToast(
      `Perubahan profil & delegasi ke ${delegateTo} disimpan (${startDate} - ${endDate}).`
    );
  };

  const handleResetForm = () => {
    setStartDate('20 Nov 2026');
    setEndDate('22 Nov 2026');
    setDelegateTo('Amil Citra Sari (Asmen Cadangan CRG)');
    setOnLeave(false);
    setPhotoLabel('');
    showToast('Perubahan belum disimpan dibatalkan.');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Kembali ke Dashboard
        </button>
      </div>

      <h1 className="ops-title ops-only-tablet-desktop">Profil Staff &amp; Alih Tugas</h1>

      {toastMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '9px',
            backgroundColor: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#0f766e',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          {toastMsg}
        </div>
      )}

      <div>
        <h1 className="ops-title ops-only-tablet-desktop" style={{ display: 'none' }}>
          Profil
        </h1>
      </div>

      <div className="prof-grid">
        <section className="prof-card">
          <div className="prof-identity">
            <div className="prof-avatar" aria-hidden="true">
              {user?.initials || 'AE'}
            </div>
            <div>
              <h2 className="prof-name">{user?.name || 'Amil Erawan'}</h2>
              <div className="prof-role">Asisten Manager Unit CRG</div>
              <div className="prof-email">{user?.email || 'amil.erawan@bsimaslahat.or.id'}</div>
            </div>
          </div>

          <button type="button" className="ops-btn-outline" onClick={handlePhotoUpload}>
            Ganti Foto Profil (JPG / PNG Maks. 2MB)
          </button>
          {photoLabel && (
            <div style={{ fontSize: 11.5, color: '#0d9488', fontWeight: 600 }}>{photoLabel}</div>
          )}

          <div className="prof-meta-list">
            <div className="prof-meta-row">
              <span>Unit Kerja</span>
              <strong>Care &amp; Rescue Group (CRG)</strong>
            </div>
            <div className="prof-meta-row">
              <span>Peran RBAC</span>
              <strong>Asmen Unit (T3, T4, T6, T8, T9)</strong>
            </div>
            <div className="prof-meta-row">
              <span>Autentikasi</span>
              <strong className="is-teal">Microsoft 365 SSO Aktif</strong>
            </div>
          </div>

          <div className="prof-btn-row">
            <button
              type="button"
              className="ops-btn-outline"
              style={{ gridColumn: '1 / -1' }}
              onClick={() => navigate('/reset-password')}
            >
              Ubah Password
            </button>
            <button
              type="button"
              className="ops-btn-danger-outline ops-only-tablet-desktop"
              style={{ gridColumn: '1 / -1', justifyContent: 'center' }}
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </section>

        <section className="prof-card">
          <h2 className="rep-panel-title">Status Kehadiran &amp; Delegasi Tugas (Cuti)</h2>

          <div className={`prof-status-banner ${onLeave ? 'is-leave' : ''}`}>
            <div>
              <div className="ops-strong" style={{ color: onLeave ? '#b45309' : '#0f766e' }}>
                {onLeave
                  ? `Status Saat Ini: Mode Cuti (${startDate} – ${endDate})`
                  : 'Status Saat Ini: Aktif Bekerja'}
              </div>
              <div className="ops-subline" style={{ color: onLeave ? '#b45309' : '#0f766e' }}>
                {onLeave
                  ? `Disposisi & pengingat SLA dialihkan otomatis ke ${delegateTo}`
                  : 'Siap menerima disposisi & review berkas harian'}
              </div>
            </div>
            <span className={`ops-pill ${onLeave ? 'is-amber' : 'is-teal'}`}>
              {onLeave ? 'Alih Tugas' : 'Aktif'}
            </span>
          </div>

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="prof-date-grid">
              <div className="ops-field">
                <label className="ops-field-label">Tanggal Mulai Cuti</label>
                <input
                  type="text"
                  className="ops-field-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="ops-field">
                <label className="ops-field-label">Tanggal Selesai Cuti</label>
                <input
                  type="text"
                  className="ops-field-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="ops-field">
              <label className="ops-field-label">Delegasikan Tugas Otomatis saat Cuti ke</label>
              <select
                className="ops-field-select"
                value={delegateTo}
                onChange={(e) => setDelegateTo(e.target.value)}
              >
                <option value="Amil Citra Sari (Asmen Cadangan CRG)">
                  Amil Citra Sari (Asmen Cadangan CRG)
                </option>
                <option value="Amil Raka (Asmen Unit CAG)">
                  Amil Raka (Asmen Unit CAG)
                </option>
                <option value="Pak Hendra (Manager Tim DBG)">
                  Pak Hendra (Manager Tim DBG)
                </option>
              </select>
            </div>

            <div className="prof-info-box">
              Selama Mode Cuti aktif, seluruh disposisi baru dan pengingat SLA Overdue dialihkan
              otomatis ke staf pengganti dan tercatat di Audit Log.
            </div>

            <div className="prof-actions-footer">
              <button
                type="submit"
                className="ops-btn-primary"
                style={{ flex: 1, minWidth: 220, height: 40 }}
              >
                Simpan Perubahan Profil &amp; Cuti
              </button>
              <button
                type="button"
                className="ops-btn-outline"
                style={{ height: 40, padding: '0 20px' }}
                onClick={handleResetForm}
              >
                Batal
              </button>
            </div>
          </form>
        </section>

        <button
          type="button"
          className="ops-btn-danger-outline ops-only-mobile"
          style={{ width: '100%', height: 42, justifyContent: 'center' }}
          onClick={handleLogout}
        >
          Logout Akun Staff BSIM
        </button>
      </div>
    </div>
  );
}
