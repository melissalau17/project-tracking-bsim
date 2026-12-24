import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Send } from "lucide-react";
import { notificationsApi } from "../services/api";
import { formatDateTime } from "../lib/hcd";
import {
  eventLabel,
  KNOWN_VARIABLES,
  renderEmailPreviewHtml,
  renderPreview,
  unknownVariables,
} from "../lib/notificationTemplate";
import Button from "./Button";
import ConfirmDialog from "./ConfirmDialog";
import Form from "./Form";
import FormField from "./FormField";
import InlineAlert from "./InlineAlert";
import StatusPill from "./StatusPill";
import DenseDataTable, { TableCell } from "./DenseDataTable";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingStateCard,
} from "./UiStateCards";

const EMPTY_TEMPLATE = { subject: "", body: "", isActive: true };

function staffError(err, fallback) {
  const message = String(err?.message || err || "").trim();
  if (!message || /\/api\/|https?:\/\//i.test(message)) return fallback;
  return message;
}

function templateFieldErrors(template) {
  const errors = {};
  if (!template.subject.trim()) {
    errors["sla-template-subject"] = "Subjek email wajib diisi.";
  } else if (template.subject.trim().length > 200) {
    errors["sla-template-subject"] = "Subjek maksimal 200 karakter.";
  }
  if (!template.body.trim()) {
    errors["sla-template-body"] = "Isi email wajib diisi.";
  }
  return errors;
}

export default function NotificationTemplatePanel({
  canManage,
  userEmail,
  onToast,
  onDirtyChange,
}) {
  const [rows, setRows] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);
  const [eventCode, setEventCode] = useState("");
  const [template, setTemplate] = useState(EMPTY_TEMPLATE);
  const [baseline, setBaseline] = useState(EMPTY_TEMPLATE);
  const [templateMeta, setTemplateMeta] = useState({
    audience: null,
    updatedAt: null,
  });
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [templateError, setTemplateError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [summary, setSummary] = useState([]);
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmTest, setConfirmTest] = useState(null);
  const [pendingEvent, setPendingEvent] = useState(null);
  const lastField = useRef("body");
  const testLock = useRef(false);

  const dirty =
    template.subject !== baseline.subject ||
    template.body !== baseline.body ||
    template.isActive !== baseline.isActive;

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    setSummary(
      Object.entries(fieldErrors).map(([id, message]) => ({ id, message })),
    );
  }, [fieldErrors]);

  const loadList = useCallback(async () => {
    if (!canManage) return;
    setListLoading(true);
    setListError(null);
    try {
      const list = await notificationsApi.listTemplates();
      const next = Array.isArray(list) ? list : [];
      setRows(next);
      setEventCode((current) => current || next[0]?.eventCode || "");
    } catch (err) {
      setRows([]);
      setListError(staffError(err, "Daftar template belum bisa diambil."));
    } finally {
      setListLoading(false);
    }
  }, [canManage]);

  const loadTemplate = useCallback(async (code) => {
    if (!code) return;
    setTemplateLoading(true);
    setTemplateError(null);
    try {
      const res = await notificationsApi.getTemplate(code);
      const next = {
        subject: res?.subject || "",
        body: res?.body || "",
        isActive: res?.isActive !== false,
      };
      setTemplate(next);
      setBaseline(next);
      setFieldErrors({});
      setSummary([]);
      setTemplateMeta({
        audience: res?.audience || null,
        updatedAt: res?.updatedAt || null,
      });
    } catch (err) {
      setTemplate(EMPTY_TEMPLATE);
      setBaseline(EMPTY_TEMPLATE);
      setTemplateMeta({ audience: null, updatedAt: null });
      setTemplateError(staffError(err, "Template event ini belum bisa diambil."));
    } finally {
      setTemplateLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (eventCode) loadTemplate(eventCode);
  }, [eventCode, loadTemplate]);

  const previewSubject = useMemo(
    () => renderPreview(template.subject),
    [template.subject],
  );
  const previewBody = useMemo(
    () => renderPreview(template.body),
    [template.body],
  );
  const previewHtml = useMemo(
    () => renderEmailPreviewHtml(previewSubject, previewBody),
    [previewSubject, previewBody],
  );
  const unknown = useMemo(
    () => unknownVariables(template.subject, template.body),
    [template.subject, template.body],
  );

  function insertVariable(key) {
    const token = `{{${key}}}`;
    const field = lastField.current === "subject" ? "subject" : "body";
    setTemplate((prev) => ({ ...prev, [field]: `${prev[field] || ""}${token}` }));
  }

  function requestEventChange(nextCode) {
    if (!nextCode || nextCode === eventCode) return;
    if (dirty) {
      setPendingEvent(nextCode);
      return;
    }
    setEventCode(nextCode);
  }

  function requestSaveTemplate() {
    const nextErrors = templateFieldErrors(template);
    setFieldErrors(nextErrors);
    setSummary(
      Object.entries(nextErrors).map(([id, message]) => ({ id, message })),
    );
    if (Object.keys(nextErrors).length > 0) return;
    setTemplateError(null);
    setConfirmSave(true);
  }

  async function handleSaveTemplate() {
    setTemplateSaving(true);
    setTemplateError(null);
    try {
      await notificationsApi.saveTemplate(eventCode, {
        subject: template.subject.trim(),
        body: template.body.trim(),
        isActive: Boolean(template.isActive),
      });
      await Promise.all([loadTemplate(eventCode), loadList()]);
      setConfirmSave(false);
      onToast?.(`Template ${eventCode} tersimpan.`);
    } catch (err) {
      setConfirmSave(false);
      setTemplateError(
        staffError(err, "Gagal menyimpan template. Subjek dan isi tetap ada."),
      );
    } finally {
      setTemplateSaving(false);
    }
  }

  function requestTestSend(code = eventCode) {
    if (!code || testLock.current) return;
    setConfirmTest(code);
  }

  async function handleTestSend() {
    const code = confirmTest;
    if (!code || testLock.current) return;
    testLock.current = true;
    setTestSending(true);
    setTemplateError(null);
    try {
      const res = await notificationsApi.testSend(code);
      const to = res?.to || userEmail || "akun Anda";
      setConfirmTest(null);
      onToast?.(`Email uji dikirim ke ${to}.`);
    } catch (err) {
      setConfirmTest(null);
      setTemplateError(staffError(err, "Gagal mengirim email uji."));
    } finally {
      testLock.current = false;
      setTestSending(false);
    }
  }

  if (!canManage) {
    return (
      <section className="sla-card" aria-label="Template email notifikasi">
        <h2 className="sla-section-title">4. Template email notifikasi</h2>
        <p className="sla-subtitle">
          Hanya Super Admin yang dapat melihat dan mengubah template email serta
          Microsoft Teams.
        </p>
      </section>
    );
  }

  return (
    <section className="sla-card" aria-label="Template email notifikasi">
      <h2 className="sla-section-title">4. Template email dan Microsoft Teams</h2>
      <p className="sla-subtitle">
        Setiap event memakai teks yang sama untuk email dan Microsoft Teams. Uji
        kirim hanya ke alamat Super Admin yang sedang masuk.
      </p>

      {listLoading ? (
        <LoadingStateCard
          title="Memuat daftar template"
          description="Teks email tiap event sedang diambil dari server."
          progress={42}
        />
      ) : listError ? (
        <ErrorStateCard
          title="Daftar template gagal dimuat"
          description={listError}
          recovery="Periksa koneksi, lalu muat ulang daftar template."
          actionLabel="Coba lagi"
          onRetry={loadList}
        />
      ) : rows.length === 0 ? (
        <EmptyStateCard
          title="Belum ada template notifikasi"
          description="Server belum menyimpan teks email untuk event portal."
          recovery="Muat ulang halaman setelah template tersedia di server."
        />
      ) : (
        <>
          <div className="sla-template-cards only-mobile-flex">
            {rows.map((row) => (
              <article
                key={row.eventCode}
                className={`sla-template-card-item ${
                  row.eventCode === eventCode ? "is-selected" : ""
                }`}
              >
                <h3 className="sla-stage-name">{eventLabel(row.eventCode)}</h3>
                <p className="sla-td-muted ui-tabular">{row.eventCode}</p>
                <p className="sla-td-muted">
                  Email, Microsoft Teams. Diperbarui{" "}
                  <span className="ui-tabular">{formatDateTime(row.updatedAt)}</span>.
                </p>
                <StatusPill tone={row.isActive ? "done" : "neutral"}>
                  {row.isActive ? "Aktif" : "Nonaktif"}
                </StatusPill>
                <div className="sla-row-actions">
                  <Button
                    variant="secondary"
                    onClick={() => requestEventChange(row.eventCode)}
                  >
                    Ubah
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={testSending}
                    onClick={() => requestTestSend(row.eventCode)}
                  >
                    <Send size={16} strokeWidth={1.5} aria-hidden="true" />
                    Uji kirim
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className="sla-template-table-wrap only-tablet-desktop-block">
            <DenseDataTable
              columns={[
                {
                  key: "event",
                  header: "Event",
                  render: (row) => (
                    <TableCell
                      primary={eventLabel(row.eventCode)}
                      caption={
                        <span className="ui-tabular">{row.eventCode}</span>
                      }
                    />
                  ),
                },
                {
                  key: "kanal",
                  header: "Kanal",
                  render: () => (
                    <TableCell primary="Email, Microsoft Teams" />
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => (
                    <StatusPill tone={row.isActive ? "done" : "neutral"}>
                      {row.isActive ? "Aktif" : "Nonaktif"}
                    </StatusPill>
                  ),
                },
                {
                  key: "updated",
                  header: "Diperbarui",
                  render: (row) => (
                    <span className="ui-tabular sla-td-muted">
                      {formatDateTime(row.updatedAt)}
                    </span>
                  ),
                },
                {
                  key: "aksi",
                  header: "Aksi",
                  render: (row) => (
                    <div className="sla-row-actions">
                      <Button
                        variant="secondary"
                        onClick={() => requestEventChange(row.eventCode)}
                      >
                        Ubah
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={testSending}
                        onClick={() => requestTestSend(row.eventCode)}
                      >
                        <Send size={16} strokeWidth={1.5} aria-hidden="true" />
                        Uji kirim
                      </Button>
                    </div>
                  ),
                },
              ]}
              rows={rows}
              getRowId={(row) => row.eventCode}
              selectedId={eventCode}
              summary={`Menampilkan ${rows.length} template notifikasi`}
            />
          </div>
        </>
      )}

      {eventCode ? (
        <Form
          className="sla-template-editor"
          errors={summary}
          summaryTitle="Periksa template berikut"
          submitting={templateSaving}
          onSubmit={requestSaveTemplate}
        >
          <div className="modal-grid-2">
            <FormField id="sla-template-event" label="Event terpilih">
              <input
                type="text"
                className="ui-input"
                value={`${eventLabel(eventCode)} (${eventCode})`}
                readOnly
              />
            </FormField>
            <FormField
              id="sla-template-status"
              label="Status template"
              helper="Nonaktif melewati email. Notifikasi bel staf tetap dibuat."
            >
              <select
                className="ui-select"
                value={template.isActive ? "AKTIF" : "NONAKTIF"}
                onChange={(e) =>
                  setTemplate((prev) => ({
                    ...prev,
                    isActive: e.target.value === "AKTIF",
                  }))
                }
                disabled={templateLoading}
              >
                <option value="AKTIF">Aktif, email dan Teams dikirim</option>
                <option value="NONAKTIF">Nonaktif, email dilewati</option>
              </select>
            </FormField>
          </div>

          {!template.isActive ? (
            <InlineAlert
              tone="info"
              title="Template nonaktif"
              recovery="Aktifkan template jika email dan Teams perlu dikirim lagi."
            >
              Pengiriman email dilewati. Notifikasi bel staf tetap dibuat.
            </InlineAlert>
          ) : null}

          <div className="sla-variable-box">
            <div className="sla-card-title">Variabel dinamis</div>
            <p className="sla-subtitle">
              Klik untuk menyisipkan ke subjek atau isi. Variabel yang tidak
              dikenali dibiarkan apa adanya dan tidak menghalangi penyimpanan.
            </p>
            <div className="sla-variable-row">
              {KNOWN_VARIABLES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="sla-outline-btn"
                  onClick={() => insertVariable(item.key)}
                >
                  {`{{${item.key}}}`}
                  <span className="sla-td-muted">{item.label}</span>
                </button>
              ))}
            </div>
            {unknown.length > 0 ? (
              <p className="sla-unknown-note" role="status">
                Variabel tidak dikenali,{" "}
                {unknown.map((key) => `{{${key}}}`).join(", ")}, akan dibiarkan
                apa adanya.
              </p>
            ) : (
              <p className="sla-subtitle">
                Variabel yang tidak dikenali akan dibiarkan apa adanya.
              </p>
            )}
          </div>

          <FormField
            id="sla-template-subject"
            label="Subjek"
            required
            helper="1 sampai 200 karakter."
            error={fieldErrors["sla-template-subject"]}
          >
            <input
              type="text"
              maxLength={200}
              className="ui-input"
              value={template.subject}
              onFocus={() => {
                lastField.current = "subject";
              }}
              onChange={(e) => {
                setTemplate((prev) => ({ ...prev, subject: e.target.value }));
                setFieldErrors((prev) => {
                  if (!prev["sla-template-subject"]) return prev;
                  const next = { ...prev };
                  delete next["sla-template-subject"];
                  return next;
                });
              }}
              onBlur={() => {
                if (!template.subject.trim()) return;
                const nextErrors = templateFieldErrors(template);
                setFieldErrors((prev) => ({
                  ...prev,
                  ...(nextErrors["sla-template-subject"]
                    ? { "sla-template-subject": nextErrors["sla-template-subject"] }
                    : {}),
                }));
              }}
              disabled={templateLoading}
            />
          </FormField>

          <FormField
            id="sla-template-body"
            label="Isi teks biasa"
            required
            helper="Isi disimpan sebagai teks. Server membungkusnya menjadi email HTML dengan logo BSI Maslahat."
            error={fieldErrors["sla-template-body"]}
          >
            <textarea
              rows={6}
              className="ui-textarea"
              value={template.body}
              onFocus={() => {
                lastField.current = "body";
              }}
              onChange={(e) => {
                setTemplate((prev) => ({ ...prev, body: e.target.value }));
                setFieldErrors((prev) => {
                  if (!prev["sla-template-body"]) return prev;
                  const next = { ...prev };
                  delete next["sla-template-body"];
                  return next;
                });
              }}
              disabled={templateLoading}
            />
          </FormField>
          <p className="sla-subtitle">
            {templateMeta.audience ? `Audiens ${templateMeta.audience}. ` : ""}
            {templateMeta.updatedAt ? (
              <>
                Diperbarui{" "}
                <span className="ui-tabular">
                  {formatDateTime(templateMeta.updatedAt)}
                </span>
                .
              </>
            ) : (
              ""
            )}
          </p>

          <div className="sla-preview-grid">
            <div>
              <div className="sla-card-title">Pratinjau subjek</div>
              <pre
                className="sla-preview-box"
                data-testid="template-preview-subject"
              >
                {previewSubject || "Belum ada teks"}
              </pre>
            </div>
            <div>
              <div className="sla-card-title">Pratinjau isi</div>
              <pre
                className="sla-preview-box"
                data-testid="template-preview-body"
              >
                {previewBody || "Belum ada teks"}
              </pre>
            </div>
          </div>

          <div>
            <div className="sla-card-title">Pratinjau email HTML</div>
            <iframe
              title="Pratinjau email HTML"
              className="sla-preview-html"
              data-testid="template-preview-html"
              sandbox=""
              srcDoc={previewHtml}
            />
          </div>

          {templateError ? (
            <InlineAlert
              tone="error"
              title="Template belum tersimpan"
              recovery="Periksa subjek dan isi, lalu coba lagi. Teks yang sudah diisi tetap ada."
            >
              {templateError}
            </InlineAlert>
          ) : null}

          <div className="sla-card-footer">
            <Button
              variant="secondary"
              disabled={templateSaving || templateLoading}
              loading={testSending}
              pendingLabel="Mengirim uji"
              onClick={() => requestTestSend(eventCode)}
            >
              <Send size={16} strokeWidth={1.5} aria-hidden="true" />
              Kirim uji
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={testSending || templateLoading}
              loading={templateSaving}
              pendingLabel="Menyimpan template"
            >
              Simpan template
            </Button>
          </div>
        </Form>
      ) : null}

      <ConfirmDialog
        open={confirmSave}
        title="Simpan template?"
        impact={`Template ${eventLabel(eventCode)} (${eventCode}) akan disimpan sebagai ${
          template.isActive ? "aktif" : "nonaktif"
        }. Teks baru dipakai pada pengiriman berikutnya.`}
        confirmLabel="Simpan template"
        tone="primary"
        busy={templateSaving}
        onCancel={() => {
          if (!templateSaving) setConfirmSave(false);
        }}
        onConfirm={handleSaveTemplate}
      />

      <ConfirmDialog
        open={Boolean(confirmTest)}
        title="Kirim email uji?"
        impact={`Email uji ${eventLabel(confirmTest)} (${confirmTest}) dikirim hanya ke ${
          userEmail || "akun Super Admin yang sedang masuk"
        }. Template tersimpan di server yang dipakai, bukan suntingan yang belum disimpan.`}
        confirmLabel="Kirim uji"
        tone="primary"
        busy={testSending}
        onCancel={() => {
          if (!testSending) setConfirmTest(null);
        }}
        onConfirm={handleTestSend}
      />

      <ConfirmDialog
        open={Boolean(pendingEvent)}
        title="Ganti event template?"
        impact="Subjek dan isi yang belum disimpan akan hilang."
        confirmLabel="Buang suntingan"
        cancelLabel="Tetap di template ini"
        tone="destructive"
        onCancel={() => setPendingEvent(null)}
        onConfirm={() => {
          const next = pendingEvent;
          setPendingEvent(null);
          setEventCode(next);
        }}
      />
    </section>
  );
}
