import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHcd } from '../context/HcdContext';
import { adminApi } from '../services/api';
import { ROLE_LABELS, formatDate, hasAnyRole, roleLabelOf } from '../lib/hcd';
import { rolesNeedHomeUnit } from '../lib/staffAccount';
import '../styles/ops-pages.css';

export default function ProfilPage() {
  const navigate = useNavigate();
  const { user, logout, updatePrefillEmail } = useAuth();
  const { users, usersById, unitsById, refresh } = useHcd();

  const record = user?.id ? usersById.get(user.id) : null;

  const [form, setForm] = useState({
    availabilityStatus: 'ACTIVE',
    leaveUntil: '',
    delegateUserId: ''
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    setForm({
      availabilityStatus: record?.availabilityStatus || 'ACTIVE',
      leaveUntil: record?.leaveUntil || '',
      delegateUserId: record?.delegateUserId || ''
    });
  }, [record?.availabilityStatus, record?.leaveUntil, record?.delegateUserId]);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  const unitName = useMemo(() => {
    if (record?.unitId && unitsById.get(record.unitId)) {
      return unitsById.get(record.unitId).name;
    }
    if (user?.unit) return user.unit.name || user.unit.code || '—';
    return rolesNeedHomeUnit(user?.roleCodes) ? 'Unit belum diatur' : 'Lintas unit';
  }, [record?.unitId, unitsById, user?.unit, user?.roleCodes]);

  const roleText = useMemo(() => {
    const codes = user?.roleCodes || [];
    if (codes.length === 0) return 'Belum ada peran';
    return codes.map((code) => ROLE_LABELS[code] || code).join(' · ');
  }, [user?.roleCodes]);

  const delegates = useMemo(
    () =>
      users.filter(
        (row) =>
          row.id !== user?.id &&
          row.isActive !== false &&
          (row.roleCodes || []).some((code) => (user?.roleCodes || []).includes(code))
      ),
    [users, user?.id, user?.roleCodes]
  );

  const onLeave = form.availabilityStatus === 'ON_LEAVE';

  async function handleSave(event) {
    event.preventDefault();
    if (!user?.id) return;
    if (onLeave && !form.leaveUntil) {
      setActionError('Tanggal berakhir cuti wajib diisi.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await adminApi.updateUserLeave(user.id, {
        availabilityStatus: form.availabilityStatus,
        leaveUntil: form.leaveUntil || null,
        delegateUserId: form.delegateUserId || null
      });
      await refresh({ silent: true });
      showToast(
        onLeave
          ? `Mode cuti aktif sampai ${formatDate(form.leaveUntil)}. Disposisi baru dialihkan.`
          : 'Status kehadiran kembali aktif.'
      );
    } catch (err) {
      setActionError(err?.message || 'Gagal menyimpan status kehadiran.');
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    // Auth enabled: session cleared, ProtectedShell redirects to /login.
    // Auth disabled: provider shows the signed-out screen in place.
    logout();
  }

  return (
    <div className="ops-page">
      <div className="ops-back-row">
        <button type="button" className="ops-back-pill" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke dashboard
        </button>
        <span className="ops-access-pill">Profil staf</span>
      </div>

      <div className="ops-header-row">
        <div className="ops-title-block">
          <h1 className="ops-title">Profil staf dan status kehadiran</h1>
          <p className="ops-subtitle">
            Petugas yang cuti tidak dapat menerima disposisi baru.
          </p>
          <p className="ops-access-pill ops-only-mobile">Profil staf</p>
        </div>
        <div className="ops-header-actions">
          <button type="button" className="ops-btn-danger-outline" onClick={handleLogout}>
            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" /> Logout
          </button>
        </div>
      </div>

      {toast ? (
        <div className={`ops-toast ${toast.tone === 'error' ? 'is-error' : ''}`} role="status">
          {toast.tone === 'error' ? <AlertTriangle size={16} strokeWidth={1.5} /> : <CheckCircle2 size={16} strokeWidth={1.5} />}
          <span>{toast.message}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className="ops-toast is-error" role="alert">
          <AlertTriangle size={16} strokeWidth={1.5} />
          <span>{actionError}</span>
        </div>
      ) : null}

      <div className="prof-grid">
        <section className="prof-card">
          <div className="prof-identity">
            <div className="prof-avatar" aria-hidden="true">
              {user?.initials || 'SH'}
            </div>
            <div>
              <h2 className="prof-name">{user?.name || 'Staf HCD'}</h2>
              <div className="prof-role">{roleLabelOf(user)}</div>
              <div className="prof-email">{user?.email || '—'}</div>
            </div>
          </div>

          <div className="prof-meta-list">
            <div className="prof-meta-row">
              <span>Unit kerja</span>
              <strong>{unitName}</strong>
            </div>
            <div className="prof-meta-row">
              <span>Peran</span>
              <strong>{roleText}</strong>
            </div>
            <div className="prof-meta-row">
              <span>Status kehadiran</span>
              <strong className={onLeave ? 'is-amber' : 'is-teal'}>
                {onLeave ? `Cuti sampai ${formatDate(form.leaveUntil)}` : 'Aktif'}
              </strong>
            </div>
            <div className="prof-meta-row">
              <span>Autentikasi</span>
              <strong className="prof-auth">
                <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" /> Sesi masuk aktif
              </strong>
            </div>
          </div>

          <div className="prof-btn-row">
            <button
              type="button"
              className="ops-btn-outline prof-pwd-btn"
              onClick={() => {
                if (user?.email) updatePrefillEmail(user.email);
                navigate('/reset-password');
              }}
            >
              Ubah kata sandi
            </button>
          </div>
        </section>

        <section className="prof-card">
          <h2 className="rep-panel-title">Status kehadiran dan delegasi tugas</h2>

          <div className={`prof-status-banner ${onLeave ? 'is-leave' : ''}`}>
            <div>
              <div className="ops-strong">
                {onLeave
                  ? `Mode cuti sampai ${formatDate(form.leaveUntil)}`
                  : 'Aktif menerima penugasan'}
              </div>
              <div className="ops-subline">
                {onLeave
                  ? form.delegateUserId
                    ? `Tugas dialihkan ke ${usersById.get(form.delegateUserId)?.fullName || 'petugas pengganti'}`
                    : 'Belum ada petugas pengganti yang dipilih'
                  : 'Siap menerima disposisi dan review berkas harian'}
              </div>
            </div>
            <span className={`ops-pill ${onLeave ? 'is-amber' : 'is-teal'}`}>
              {onLeave ? 'Alih tugas' : 'Aktif'}
            </span>
          </div>

          <form className="prof-form" onSubmit={handleSave}>
            <div className="ops-field">
              <label className="ops-field-label" htmlFor="prof-status">Status</label>
              <select
                id="prof-status"
                className="ops-field-select"
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, availabilityStatus: e.target.value }))
                }
              >
                <option value="ACTIVE">Aktif, dapat menerima penugasan</option>
                <option value="ON_LEAVE">Cuti, tidak dapat menerima penugasan</option>
              </select>
            </div>

            {onLeave ? (
              <div className="prof-date-grid">
                <div className="ops-field">
                  <label className="ops-field-label" htmlFor="prof-leave-until">Cuti sampai</label>
                  <input
                    id="prof-leave-until"
                    type="date"
                    className="ops-field-input"
                    value={form.leaveUntil || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, leaveUntil: e.target.value }))}
                    required
                  />
                </div>
                <div className="ops-field">
                  <label className="ops-field-label" htmlFor="prof-delegate">Delegasi tugas ke</label>
                  <select
                    id="prof-delegate"
                    className="ops-field-select"
                    value={form.delegateUserId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, delegateUserId: e.target.value }))
                    }
                  >
                    <option value="">Tanpa delegasi</option>
                    {delegates.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.fullName}, {(row.roleCodes || []).map((c) => ROLE_LABELS[c] || c).join(', ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            <div className="prof-info-box">
              Perubahan status tercatat di audit log. Petugas yang cuti dilewati saat
              pemilihan PIC pada tahap 3 sampai 4.
              {hasAnyRole(user, ['SUPER_ADMIN', 'ADMIN_BSIM'])
                ? ' Sebagai admin, Anda juga dapat mengubah status staf lain dari halaman pengguna.'
                : ''}
            </div>

            <div className="prof-actions-footer">
              <button
                type="submit"
                className="ops-btn-primary"
                disabled={saving}
              >
                {saving ? 'Menyimpan…' : 'Simpan status kehadiran'}
              </button>
              <button
                type="button"
                className="ops-btn-outline"
                onClick={() =>
                  setForm({
                    availabilityStatus: record?.availabilityStatus || 'ACTIVE',
                    leaveUntil: record?.leaveUntil || '',
                    delegateUserId: record?.delegateUserId || ''
                  })
                }
              >
                Reset
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
