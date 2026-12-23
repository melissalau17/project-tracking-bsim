import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "../components/UiStateCards";
import Modal from "../components/Modal";
import ConfirmDialog from "../components/ConfirmDialog";
import Button from "../components/Button";
import Form from "../components/Form";
import FormField from "../components/FormField";
import PlaceholderSelect from "../components/PlaceholderSelect";
import InlineAlert from "../components/InlineAlert";
import StatusBadge from "../components/StatusBadge";
import {
  CHANNELS,
  channelLabel,
  formatDate,
  formatRupiah,
  hasAnyRole,
  isSuperAdmin,
  unitOptionLabel,
} from "../lib/hcd";
import "../styles/ops-pages.css";
import "../styles/disposisi-dbg.css";

function toDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function staffError(err, fallback) {
  const message = String(err?.message || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function parseAmount(value) {
  return Number(String(value ?? "").replace(/[^0-9]/g, ""));
}

export default function DisposisiDbgPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    submissions,
    units,
    patchApplication,
    addNote,
    dispatchUnit,
    loading,
    error,
    refresh,
  } = useHcd();

  const [search, setSearch] = useState("");
  const [chipFilter, setChipFilter] = useState("all");
  const [editingRow, setEditingRow] = useState(null);
  const [dispatchRow, setDispatchRow] = useState(null);
  const [dispatchUnitId, setDispatchUnitId] = useState("");
  const [dispatchError, setDispatchError] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [toast, setToast] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [leaveTarget, setLeaveTarget] = useState(null);
  const [editDirty, setEditDirty] = useState(false);

  const canDispatch = hasAnyRole(user, ["DBG_OFFICER"]);
  const canEdit = isSuperAdmin(user) || hasAnyRole(user, ["ADMIN_BSIM"]);
  const saving = Boolean(savingId);
  const filterActive = Boolean(search.trim()) || chipFilter !== "all";

  const rows = useMemo(() => {
    return submissions.filter((s) => {
      if (s.recordStatus === "REJECTED") return true;
      if (s.recordStatus === "DRAFT") return true;
      if (s.stage === 2) return true;
      if (s.stage >= 3 && s.stage <= 4) return true;
      return false;
    });
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (
        chipFilter === "pending" &&
        !(row.stage === 2 && row.recordStatus === "ACTIVE")
      )
        return false;
      if (chipFilter === "draft" && row.recordStatus !== "DRAFT") return false;
      if (
        chipFilter === "done" &&
        !(row.stage >= 3 && row.recordStatus === "ACTIVE")
      )
        return false;
      if (chipFilter === "overdue" && row.slaStatus !== "overdue") return false;
      if (!q) return true;
      const hay = `${row.displayNo} ${row.applicantName} ${row.unitCode || ""} ${row.subject}`;
      return hay.toLowerCase().includes(q);
    });
  }, [rows, search, chipFilter]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(message) {
    setToast({ message });
  }

  function openDispatch(row) {
    setActionError(null);
    setDispatchError(null);
    setDispatchUnitId("");
    setDispatchRow(row);
  }

  function requestDispatch() {
    if (!dispatchRow) return;
    if (!dispatchUnitId) {
      setDispatchError("Pilih unit tujuan sebelum mendisposisikan surat.");
      return;
    }
    const unit = units.find((item) => item.id === dispatchUnitId);
    setDispatchError(null);
    setPendingConfirm({
      title: `Disposisi ${dispatchRow.displayNo} ke ${unitOptionLabel(unit) || "unit tujuan"}?`,
      impact: `${dispatchRow.applicantName}, ${formatRupiah(dispatchRow.requestedAmount)}, pindah ke Tahap 3. Manager dan Asmen unit menerima notifikasi.`,
      confirmLabel: "Disposisi unit",
      tone: "primary",
      run: handleConfirmDispatch,
    });
  }

  async function handleConfirmDispatch() {
    if (!dispatchRow || !dispatchUnitId) return;
    setSavingId(dispatchRow.id);
    setActionError(null);
    try {
      await dispatchUnit(dispatchRow.id, dispatchUnitId);
      const unit = units.find((item) => item.id === dispatchUnitId);
      showToast(
        `${dispatchRow.displayNo} didisposisikan ke ${unit?.name || "unit tujuan"} (Tahap 3). Notifikasi terkirim.`,
      );
      setPendingConfirm(null);
      setDispatchRow(null);
      setDispatchUnitId("");
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Disposisi gagal disimpan. Surat tetap di Tahap 2. Coba lagi dari dialog disposisi.",
        ),
      );
    } finally {
      setSavingId(null);
    }
  }

  function requestEditSave(payload) {
    if (!editingRow) return;
    setPendingConfirm({
      title: `Simpan koreksi ${editingRow.displayNo}?`,
      impact: `${editingRow.applicantName}, ${formatRupiah(payload.values.requestedAmount)}, data surat diperbarui dan alasan tercatat di audit log.`,
      confirmLabel: "Simpan koreksi",
      tone: "primary",
      run: () => handleSaveEdit(payload),
    });
  }

  async function handleSaveEdit(payload) {
    if (!editingRow) return;
    setSavingId(editingRow.id);
    setActionError(null);
    try {
      await patchApplication(editingRow.id, payload.values);
      if (payload.reason) {
        await addNote(
          editingRow.id,
          `Koreksi data intake oleh ${user?.name || "staf"}: ${payload.reason}`,
        );
      }
      showToast(
        `Data surat ${editingRow.displayNo} diperbarui dan tercatat pada audit log.`,
      );
      setPendingConfirm(null);
      setEditingRow(null);
      setEditDirty(false);
    } catch (err) {
      setPendingConfirm(null);
      setActionError(
        staffError(
          err,
          "Koreksi gagal disimpan. Data surat tidak berubah. Coba lagi dari dialog koreksi.",
        ),
      );
    } finally {
      setSavingId(null);
    }
  }

  function closeDispatch() {
    if (saving) return;
    if (dispatchUnitId) {
      setLeaveTarget("dispatch");
      return;
    }
    setDispatchRow(null);
    setDispatchError(null);
  }

  function closeEdit() {
    if (saving) return;
    if (editDirty) {
      setLeaveTarget("edit");
      return;
    }
    setEditingRow(null);
  }

  function rowState(row) {
    if (row.recordStatus === "REJECTED")
      return { key: "rejected", label: "Ditolak", tone: "overdue" };
    if (row.recordStatus === "DRAFT")
      return { key: "draft", label: "Draft", tone: "warning" };
    if (row.stage === 2)
      return { key: "pending", label: "Menunggu disposisi", tone: "warning" };
    return {
      key: "done",
      label: `Sudah didisposisi (Unit ${row.unitCode || "—"})`,
      tone: "done",
    };
  }

  function slaTone(row) {
    if (row.slaStatus === "overdue") return "overdue";
    if (row.slaStatus === "warning") return "warning";
    if (row.slaStatus === "done") return "done";
    return "neutral";
  }

  function rowActions(row, state) {
    const busy = savingId === row.id;
    if (state.key === "pending") {
      return (
        <>
          <Button
            variant="primary"
            disabled={!canDispatch || busy}
            title={
              canDispatch
                ? "Disposisi ke unit CAG / CRG"
                : "Hanya Tim DBG yang dapat mendisposisikan surat"
            }
            onClick={() => openDispatch(row)}
          >
            Disposisi unit
          </Button>
          <Button
            variant="secondary"
            disabled={!canEdit || busy}
            title={
              canEdit
                ? "Koreksi data intake"
                : "Hanya Admin BSIM yang dapat mengoreksi data intake"
            }
            onClick={() => {
              setActionError(null);
              setEditDirty(false);
              setEditingRow(row);
            }}
          >
            Edit data
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate(`/pengajuan/${row.slug}`)}
          >
            Detail
          </Button>
        </>
      );
    }
    return (
      <Button
        variant="secondary"
        onClick={() => navigate(`/pengajuan/${row.slug}`)}
      >
        {state.key === "rejected"
          ? "Riwayat"
          : state.key === "draft"
            ? "Lengkapi draft"
            : "Detail"}
      </Button>
    );
  }

  return (
    <div className="ops-page disposisi-dbg-page">
      <div className="ops-back-row">
        <button
          type="button"
          className="ops-back-pill"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Kembali ke
          dashboard
        </button>
        <span className="ops-access-pill">Tim DBG, tahap 2</span>
      </div>

      <div className="ops-title-block">
        <h1 className="ops-title">Disposisi surat masuk</h1>
        <p className="ops-subtitle">
          Terima surat dari sekretariat, lalu teruskan ke unit CAG / CRG.
        </p>
        <p className="ops-access-pill ops-only-mobile">Tim DBG, tahap 2</p>
      </div>

      {actionError && !dispatchRow && !editingRow ? (
        <InlineAlert
          tone="error"
          title="Tindakan belum tersimpan"
          recovery="Periksa isian atau koneksi, lalu coba lagi. Status berkas tidak berubah."
        >
          {actionError}
        </InlineAlert>
      ) : null}

      <div className="ops-filter-bar">
        <div className="ops-search-box">
          <label className="disposisi-search-label" htmlFor="disposisi-search">
            Cari surat
          </label>
          <Search
            size={16}
            className="ops-search-icon"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id="disposisi-search"
            type="search"
            className="ops-search-input"
            placeholder="Cari nomor atau pemohon"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="ops-chip-row" role="group" aria-label="Filter antrean disposisi">
          <button
            type="button"
            className={`ops-chip ${chipFilter === "all" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "all"}
            onClick={() => setChipFilter("all")}
          >
            Semua ({rows.length})
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "pending" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "pending"}
            onClick={() => setChipFilter("pending")}
          >
            Menunggu disposisi (
            {
              rows.filter((r) => r.stage === 2 && r.recordStatus === "ACTIVE")
                .length
            }
            )
          </button>
          <button
            type="button"
            className={`ops-chip ${chipFilter === "draft" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "draft"}
            onClick={() => setChipFilter("draft")}
          >
            Draft ({rows.filter((r) => r.recordStatus === "DRAFT").length})
          </button>
          <button
            type="button"
            className={`ops-chip is-danger ${chipFilter === "overdue" ? "is-active" : ""}`}
            aria-pressed={chipFilter === "overdue"}
            onClick={() => setChipFilter("overdue")}
          >
            SLA overdue ({rows.filter((r) => r.slaStatus === "overdue").length})
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingStateCard
          title="Memuat surat masuk tahap 2…"
          description="Mengambil antrean disposisi dari server HCD."
          progress={40}
        />
      ) : error ? (
        <ErrorStateCard
          title="Antrean disposisi gagal dimuat"
          description={staffError(
            { message: error },
            "Antrean disposisi belum bisa dimuat.",
          )}
          actionLabel="Coba lagi"
          onRetry={refresh}
        />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title={
            rows.length === 0
              ? "Belum ada surat masuk"
              : "Tidak ada surat yang cocok"
          }
          description={
            rows.length === 0
              ? "Surat baru akan muncul di sini setelah Admin BSIM mencatat surat masuk pada Tahap 1."
              : "Filter yang dipilih belum menemukan berkas. Reset filter untuk melihat semua surat."
          }
          actionLabel={rows.length === 0 ? "Muat ulang" : "Reset filter"}
          onReset={
            rows.length === 0
              ? refresh
              : filterActive
                ? () => {
                    setSearch("");
                    setChipFilter("all");
                  }
                : undefined
          }
        />
      ) : (
        <>
          <div className="ops-table-card ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>No. surat dan pemohon</th>
                  <th>Tanggal masuk dan nominal</th>
                  <th>Unit tujuan</th>
                  <th>SLA tahap 2</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const state = rowState(row);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="ops-code">{row.displayNo}</div>
                        <div className="ops-strong disposisi-ellipsis" title={row.applicantName}>
                          {row.applicantName}
                        </div>
                        <div className="ops-subline">
                          Asal: {row.applicantLetterNo || "—"} ·{" "}
                          {channelLabel(row.receivedChannel)}
                        </div>
                      </td>
                      <td>
                        <div className="ops-subline">
                          Masuk {formatDate(row.receivedDate)}
                        </div>
                        <div className="ops-strong">
                          {formatRupiah(row.requestedAmount)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                        <div className="ops-subline">
                          {row.unitCode
                            ? `Manager & Asmen ${row.unitCode} terinfo`
                            : "Notif CC Manager otomatis saat disimpan"}
                        </div>
                      </td>
                      <td>
                        <StatusBadge tone={slaTone(row)}>
                          {row.slaBadge}
                        </StatusBadge>
                        <div className="ops-subline">{row.slaDetail}</div>
                      </td>
                      <td>
                        <div className="ops-actions-cell ui-table-actions">
                          {rowActions(row, state)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="ops-mobile-cards">
            {filtered.map((row) => {
              const state = rowState(row);
              return (
                <div
                  key={row.id}
                  className={`ops-mobile-card ${
                    state.key === "done"
                      ? "is-done-bg"
                      : state.key === "pending"
                        ? "is-amber"
                        : ""
                  }`}
                >
                  <div className="ops-mobile-top">
                    <div>
                      <div className="ops-code">
                        {row.displayNo} · {formatDate(row.receivedDate)}
                      </div>
                      <div className="ops-strong">
                        {row.applicantName} · {formatRupiah(row.requestedAmount)}
                      </div>
                    </div>
                    <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                  </div>
                  <div className="ops-mobile-meta">
                    <span>
                      {row.unitCode
                        ? `Unit ${row.unitCode}`
                        : "Unit belum ditentukan"}{" "}
                      · {row.slaBadge}
                    </span>
                    <span>{row.slaDetail}</span>
                  </div>
                  <div className="ops-mobile-actions">{rowActions(row, state)}</div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {editingRow && !pendingConfirm && leaveTarget !== "edit" ? (
        <EditLetterModal
          row={editingRow}
          units={units}
          canEdit={canEdit}
          saving={saving}
          actionError={actionError}
          onDirtyChange={setEditDirty}
          onClose={closeEdit}
          onSave={requestEditSave}
        />
      ) : null}

      {dispatchRow && !pendingConfirm && leaveTarget !== "dispatch" ? (
        <Modal
          title={`Disposisi unit pelaksana (${dispatchRow.displayNo})`}
          eyebrow="Tahap 2, distribusi"
          subtitle={
            <>
              Pilih unit tujuan untuk{" "}
              <strong>{dispatchRow.applicantName}</strong>. Manager &amp; Asmen
              unit terkait menerima notifikasi otomatis.
            </>
          }
          closeOnBackdrop={false}
          onClose={closeDispatch}
        >
          <Form
            errors={
              dispatchError
                ? [{ id: "disposisi-unit", message: dispatchError }]
                : []
            }
            summaryTitle="Periksa isian disposisi berikut"
            submitting={saving}
            onSubmit={requestDispatch}
          >
            {actionError ? (
              <InlineAlert
                tone="error"
                title="Tindakan belum tersimpan"
                recovery="Periksa koneksi, lalu coba lagi dari dialog ini. Surat tetap di Tahap 2."
              >
                {actionError}
              </InlineAlert>
            ) : null}
            <p className="disposisi-required-legend">
              Kolom bertanda * wajib diisi.
            </p>
            <div className="modal-summary">
              <div className="modal-summary-item">
                <dt>Pemohon</dt>
                <dd>{dispatchRow.applicantName}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Nominal usulan</dt>
                <dd>{formatRupiah(dispatchRow.requestedAmount)}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Perihal</dt>
                <dd>{dispatchRow.subject}</dd>
              </div>
              <div className="modal-summary-item">
                <dt>Jatuh tempo T2</dt>
                <dd>
                  {dispatchRow.stageDueDate
                    ? formatDate(dispatchRow.stageDueDate)
                    : "—"}
                </dd>
              </div>
            </div>

            <FormField
              id="disposisi-unit"
              label="Unit tujuan"
              required
              helper="Pilih unit CAG atau CRG. Unit tidak dipilih otomatis."
              error={dispatchError}
            >
              <div
                className="modal-choice-list"
                role="radiogroup"
                aria-labelledby="disposisi-unit"
              >
                {units.map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    className={`modal-choice ${dispatchUnitId === unit.id ? "is-selected" : ""}`}
                    aria-pressed={dispatchUnitId === unit.id}
                    onClick={() => {
                      setDispatchUnitId(unit.id);
                      if (dispatchError) setDispatchError(null);
                    }}
                  >
                    <span className="modal-choice-name">
                      <strong>{unitOptionLabel(unit)}</strong>
                    </span>
                    <span className="modal-choice-meta">
                      {dispatchUnitId === unit.id ? "Dipilih" : "Pilih"}
                    </span>
                  </button>
                ))}
              </div>
            </FormField>

            {!canDispatch ? (
              <InlineAlert
                tone="warning"
                title="Disposisi tidak tersedia"
                recovery="Masuk sebagai Tim DBG untuk mendisposisikan surat."
              >
                Peran Anda tidak memiliki aksi disposisi unit.
              </InlineAlert>
            ) : (
              <InlineAlert
                tone="info"
                title="Dampak disposisi"
                recovery="Konfirmasi berikutnya menyebut berkas, nominal, dan unit tujuan."
              >
                Surat pindah ke Tahap 3, terima unit, setelah Anda mengonfirmasi.
              </InlineAlert>
            )}

            <div className="modal-actions">
              <Button variant="secondary" onClick={closeDispatch} disabled={saving}>
                Batal
              </Button>
              <Button
                variant="primary"
                type="submit"
                loading={saving}
                pendingLabel="Menyimpan"
                disabled={!canDispatch}
              >
                Lanjut konfirmasi
              </Button>
            </div>
          </Form>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title}
        impact={pendingConfirm?.impact}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        busy={saving}
        onCancel={() => {
          if (!saving) setPendingConfirm(null);
        }}
        onConfirm={() => pendingConfirm?.run?.()}
      />

      <ConfirmDialog
        open={Boolean(leaveTarget)}
        title="Tinggalkan isian yang belum disimpan?"
        impact="Perubahan di dialog ini akan hilang jika Anda menutupnya sekarang."
        confirmLabel="Tinggalkan isian"
        cancelLabel="Tetap di dialog"
        tone="destructive"
        onCancel={() => setLeaveTarget(null)}
        onConfirm={() => {
          if (leaveTarget === "dispatch") {
            setDispatchRow(null);
            setDispatchUnitId("");
            setDispatchError(null);
          }
          if (leaveTarget === "edit") {
            setEditingRow(null);
            setEditDirty(false);
          }
          setLeaveTarget(null);
        }}
      />

      {toast ? (
        <div className="ui-toast" role="status">
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}

function EditLetterModal({
  row,
  units,
  canEdit,
  saving,
  actionError,
  onDirtyChange,
  onClose,
  onSave,
}) {
  const initial = {
    applicantName: row.applicantName || "",
    applicantLetterNo: row.applicantLetterNo || "",
    applicantPhone: row.applicantPhone || "",
    applicantAddress: row.applicantAddress || "",
    documentsComplete: Boolean(row.documentsComplete),
    applicantEmail: row.applicantEmail || "",
    subject: row.subject === "—" ? "" : row.subject || "",
    requestedAmount: row.requestedAmount || 0,
    letterDate: toDateInput(row.letterDate),
    receivedDate: toDateInput(row.receivedDate),
    receivedChannel: row.receivedChannel || "EMAIL",
    referenceName: row.referenceName || "",
    unitId: row.unitId || "",
  };
  const [form, setForm] = useState(initial);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});
  const [summary, setSummary] = useState([]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    onDirtyChange?.(true);
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
      setSummary((prev) => prev.filter((item) => item.id !== `edit-${field}`));
    }
  }

  function handleSubmit() {
    const next = {};
    const nextSummary = [];
    const add = (field, message) => {
      next[field] = message;
      nextSummary.push({ id: `edit-${field}`, message });
    };
    if (!form.applicantName.trim()) add("applicantName", "Nama pemohon wajib diisi.");
    if (!form.subject.trim()) add("subject", "Perihal wajib diisi.");
    if (!form.applicantEmail.trim()) add("applicantEmail", "Email pemohon wajib diisi.");
    const amount = parseAmount(form.requestedAmount);
    if (!amount) add("requestedAmount", "Nominal pengajuan wajib berupa angka lebih besar dari 0.");
    if (!form.unitId) add("unitId", "Unit tujuan wajib dipilih agar surat dapat disubmit.");
    if (!reason.trim()) {
      add("reason", "Alasan koreksi wajib diisi agar perubahan tercatat pada audit log.");
    }
    if (form.letterDate && form.receivedDate && form.letterDate > form.receivedDate) {
      add("letterDate", "Tanggal surat tidak boleh setelah tanggal diterima.");
    }
    setErrors(next);
    setSummary(nextSummary);
    if (nextSummary.length) return;

    onSave({
      values: {
        applicantName: form.applicantName.trim(),
        applicantLetterNo: form.applicantLetterNo.trim() || null,
        applicantPhone: form.applicantPhone.trim() || null,
        applicantAddress: form.applicantAddress.trim() || null,
        documentsComplete: Boolean(form.documentsComplete),
        applicantEmail: form.applicantEmail.trim(),
        subject: form.subject.trim(),
        requestedAmount: amount,
        letterDate: form.letterDate || null,
        receivedDate: form.receivedDate || null,
        receivedChannel: form.receivedChannel,
        referenceName: form.referenceName.trim() || null,
        unitId: form.unitId,
      },
      reason: reason.trim(),
    });
  }

  return (
    <Modal
      title={`Edit data surat ${row.displayNo}`}
      eyebrow="Koreksi intake, tahap 2"
      size="wide"
      subtitle="Perubahan dicatat pada audit log."
      closeOnBackdrop={false}
      onClose={onClose}
    >
      <Form
        className="modal-form-grid"
        errors={summary}
        summaryTitle="Periksa isian koreksi berikut"
        submitting={saving}
        onSubmit={handleSubmit}
      >
        {actionError ? (
          <InlineAlert
            tone="error"
            title="Tindakan belum tersimpan"
            recovery="Periksa koneksi, lalu coba lagi dari dialog koreksi. Data surat tidak berubah."
          >
            {actionError}
          </InlineAlert>
        ) : null}
        <p className="disposisi-required-legend">Kolom bertanda * wajib diisi.</p>
        <div className="modal-grid-2">
          <FormField
            id="edit-applicantName"
            label="Nama pemohon"
            required
            error={errors.applicantName}
          >
            <input
              className="ui-input"
              type="text"
              value={form.applicantName}
              onChange={(e) => update("applicantName", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
          <FormField
            id="edit-applicantLetterNo"
            label="Nomor surat asal"
            optional
            helper="Contoh: 024/SK-YYS/XI/2026"
            error={errors.applicantLetterNo}
          >
            <input
              className="ui-input"
              type="text"
              value={form.applicantLetterNo}
              onChange={(e) => update("applicantLetterNo", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
        </div>

        <FormField id="edit-subject" label="Perihal / program bantuan" required error={errors.subject}>
          <input
            className="ui-input"
            type="text"
            value={form.subject}
            onChange={(e) => update("subject", e.target.value)}
            disabled={!canEdit}
          />
        </FormField>

        <div className="modal-grid-2">
          <FormField
            id="edit-requestedAmount"
            label="Nominal usulan (Rp)"
            required
            helper={`Nominal terbaca ${formatRupiah(parseAmount(form.requestedAmount) || 0)}.`}
            error={errors.requestedAmount}
          >
            <input
              className="ui-input"
              type="text"
              inputMode="numeric"
              value={form.requestedAmount}
              onChange={(e) => update("requestedAmount", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
          <FormField
            id="edit-unitId"
            label="Unit tujuan"
            required
            helper="Pilih unit sebelum menyimpan koreksi."
            error={errors.unitId}
          >
            <PlaceholderSelect
              value={form.unitId}
              onChange={(unitId) => update("unitId", unitId)}
              disabled={!canEdit}
              required
              placeholder="Pilih unit"
              options={units.map((unit) => ({
                value: unit.id,
                label: unitOptionLabel(unit),
              }))}
            />
          </FormField>
        </div>

        <div className="modal-grid-2">
          <FormField
            id="edit-applicantPhone"
            label="Telepon pemohon"
            optional
            helper="Contoh: 08123456789"
          >
            <input
              className="ui-input"
              type="tel"
              value={form.applicantPhone}
              onChange={(e) => update("applicantPhone", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
          <FormField
            id="edit-applicantEmail"
            label="Email pemohon"
            required
            error={errors.applicantEmail}
          >
            <input
              className="ui-input"
              type="email"
              value={form.applicantEmail}
              onChange={(e) => update("applicantEmail", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
        </div>

        <div className="modal-grid-2">
          <FormField
            id="edit-letterDate"
            label="Tanggal surat"
            optional
            error={errors.letterDate}
          >
            <input
              className="ui-input"
              type="date"
              value={form.letterDate}
              onChange={(e) => update("letterDate", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
          <FormField id="edit-receivedDate" label="Tanggal diterima" optional>
            <input
              className="ui-input"
              type="date"
              value={form.receivedDate}
              onChange={(e) => update("receivedDate", e.target.value)}
              disabled={!canEdit}
            />
          </FormField>
        </div>

        <FormField id="edit-referenceName" label="Nama referensi" optional>
          <input
            className="ui-input"
            type="text"
            value={form.referenceName}
            onChange={(e) => update("referenceName", e.target.value)}
            disabled={!canEdit}
          />
        </FormField>

        <FormField id="edit-applicantAddress" label="Alamat pemohon" optional>
          <input
            className="ui-input"
            type="text"
            value={form.applicantAddress}
            onChange={(e) => update("applicantAddress", e.target.value)}
            disabled={!canEdit}
          />
        </FormField>

        <FormField id="edit-documentsComplete" label="Dokumen lengkap" optional>
          <select
            className="ui-select"
            value={form.documentsComplete ? "yes" : "no"}
            onChange={(e) => update("documentsComplete", e.target.value === "yes")}
            disabled={!canEdit}
          >
            <option value="no">Tidak</option>
            <option value="yes">Ya</option>
          </select>
        </FormField>

        <FormField id="edit-receivedChannel" label="Kanal surat masuk" optional>
          <select
            className="ui-select"
            value={form.receivedChannel}
            onChange={(e) => update("receivedChannel", e.target.value)}
            disabled={!canEdit}
          >
            {CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="edit-reason"
          label="Alasan koreksi"
          required
          helper="Wajib, masuk audit log."
          error={errors.reason}
        >
          <textarea
            className="ui-textarea"
            rows={2}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              onDirtyChange?.(true);
              if (errors.reason) {
                setErrors((prev) => ({ ...prev, reason: undefined }));
                setSummary((prev) => prev.filter((item) => item.id !== "edit-reason"));
              }
            }}
            disabled={!canEdit}
            placeholder="Contoh: Koreksi nominal sesuai RAB pada lampiran surat asli."
          />
        </FormField>

        {!canEdit ? (
          <InlineAlert
            tone="warning"
            title="Koreksi tidak tersedia"
            recovery="Hubungi Admin BSIM untuk perubahan data intake."
          >
            Hanya Admin BSIM atau Super Admin yang dapat mengoreksi data intake.
          </InlineAlert>
        ) : null}

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={saving}
            pendingLabel="Menyimpan"
            disabled={!canEdit}
          >
            Lanjut konfirmasi
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
