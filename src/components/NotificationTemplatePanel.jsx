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
import InlineAlert from "./InlineAlert";
import { EmptyStateCard, LoadingStateCard } from "./UiStateCards";

const EMPTY_TEMPLATE = { subject: "", body: "", isActive: true };

export default function NotificationTemplatePanel({
  canManage,
  userEmail,
  onToast,
}) {
  const [rows, setRows] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(null);
  const [eventCode, setEventCode] = useState("");
  const [template, setTemplate] = useState(EMPTY_TEMPLATE);
  const [templateMeta, setTemplateMeta] = useState({
    audience: null,
    updatedAt: null,
  });
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [templateMessage, setTemplateMessage] = useState(null);
  const [templateTone, setTemplateTone] = useState("info");
  const lastField = useRef("body");
  const testLock = useRef(false);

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
      setListError(err?.message || "Gagal memuat daftar template.");
    } finally {
      setListLoading(false);
    }
  }, [canManage]);

  const loadTemplate = useCallback(async (code) => {
    if (!code) return;
    setTemplateLoading(true);
    setTemplateMessage(null);
    try {
      const res = await notificationsApi.getTemplate(code);
      setTemplate({
        subject: res?.subject || "",
        body: res?.body || "",
        isActive: res?.isActive !== false,
      });
      setTemplateMeta({
        audience: res?.audience || null,
        updatedAt: res?.updatedAt || null,
      });
    } catch (err) {
      setTemplate(EMPTY_TEMPLATE);
      setTemplateMeta({ audience: null, updatedAt: null });
      setTemplateTone("error");
      setTemplateMessage(err?.message || "Gagal memuat template.");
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

  async function handleSaveTemplate(event) {
    event.preventDefault();
    if (!template.subject.trim() || !template.body.trim()) {
      setTemplateTone("error");
      setTemplateMessage("Subjek dan isi email wajib diisi.");
      return;
    }
    if (template.subject.trim().length > 200) {
      setTemplateTone("error");
      setTemplateMessage("Subjek maksimal 200 karakter.");
      return;
    }
    setTemplateSaving(true);
    setTemplateMessage(null);
    try {
      await notificationsApi.saveTemplate(eventCode, {
        subject: template.subject.trim(),
        body: template.body.trim(),
        isActive: Boolean(template.isActive),
      });
      await Promise.all([loadTemplate(eventCode), loadList()]);
      setTemplateTone("success");
      setTemplateMessage(`Template ${eventCode} tersimpan.`);
      onToast?.(`Template ${eventCode} tersimpan.`);
    } catch (err) {
      setTemplateTone("error");
      setTemplateMessage(err?.message || "Gagal menyimpan template.");
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleTestSend(code = eventCode) {
    if (!code || testLock.current) return;
    testLock.current = true;
    setTestSending(true);
    setTemplateMessage(null);
    try {
      const res = await notificationsApi.testSend(code);
      const to = res?.to || userEmail || "akun Anda";
      setTemplateTone("success");
      setTemplateMessage(`Email uji dikirim ke ${to}.`);
      onToast?.(`Email uji dikirim ke ${to}.`);
    } catch (err) {
      setTemplateTone("error");
      setTemplateMessage(err?.message || "Gagal mengirim email uji.");
    } finally {
      testLock.current = false;
      setTestSending(false);
    }
  }

  if (!canManage) {
    return (
      <section className="sla-card" aria-label="Template email notifikasi">
        <h2 className="sla-card-title">Template email notifikasi</h2>
        <p className="sla-subtitle">
          Hanya Super Admin yang dapat melihat dan mengubah template email serta
          Microsoft Teams.
        </p>
      </section>
    );
  }

  return (
    <section className="sla-card" aria-label="Template email notifikasi">
      <h2 className="sla-card-title">Template email dan Microsoft Teams</h2>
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
        <InlineAlert
          tone="error"
          title="Daftar template gagal dimuat"
          recovery="Periksa koneksi, lalu muat ulang daftar template."
          actionLabel="Coba lagi"
          onAction={loadList}
        >
          {listError}
        </InlineAlert>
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
                <p className="sla-td-muted">{row.eventCode}</p>
                <p className="sla-td-muted">
                  Email, Microsoft Teams. {row.isActive ? "Aktif" : "Nonaktif"}.
                  Diperbarui {formatDateTime(row.updatedAt)}.
                </p>
                <div className="sla-row-actions">
                  <button
                    type="button"
                    className="sla-outline-btn"
                    onClick={() => setEventCode(row.eventCode)}
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    className="sla-outline-btn"
                    disabled={testSending}
                    onClick={() => {
                      setEventCode(row.eventCode);
                      handleTestSend(row.eventCode);
                    }}
                  >
                    <Send size={16} strokeWidth={1.5} aria-hidden="true" />
                    Uji kirim
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="sla-template-table-wrap only-tablet-desktop-block">
            <table className="sla-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Kanal</th>
                  <th>Status</th>
                  <th>Diperbarui</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.eventCode}
                    className={row.eventCode === eventCode ? "is-selected" : ""}
                  >
                    <td>
                      <div className="sla-td-bold">
                        {eventLabel(row.eventCode)}
                      </div>
                      <div className="sla-td-muted">{row.eventCode}</div>
                    </td>
                    <td className="sla-td-muted">Email, Microsoft Teams</td>
                    <td>
                      <span
                        className={`sla-status-text ${
                          row.isActive ? "is-active" : "is-inactive"
                        }`}
                      >
                        {row.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="sla-td-muted">
                      {formatDateTime(row.updatedAt)}
                    </td>
                    <td>
                      <div className="sla-row-actions">
                        <button
                          type="button"
                          className="sla-outline-btn"
                          onClick={() => setEventCode(row.eventCode)}
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          className="sla-outline-btn"
                          disabled={testSending}
                          onClick={() => {
                            setEventCode(row.eventCode);
                            handleTestSend(row.eventCode);
                          }}
                        >
                          <Send size={16} strokeWidth={1.5} aria-hidden="true" />
                          Uji kirim
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {eventCode ? (
        <form
          className="modal-form-grid sla-template-editor"
          onSubmit={handleSaveTemplate}
        >
          <div className="modal-grid-2">
            <label className="modal-field">
              <span>Event terpilih</span>
              <input
                type="text"
                value={`${eventLabel(eventCode)} (${eventCode})`}
                readOnly
              />
            </label>
            <label className="modal-field">
              <span>Status template</span>
              <select
                value={template.isActive ? "AKTIF" : "NONAKTIF"}
                onChange={(e) =>
                  setTemplate((prev) => ({
                    ...prev,
                    isActive: e.target.value === "AKTIF",
                  }))
                }
                disabled={templateLoading}
                aria-label="Status template"
              >
                <option value="AKTIF">Aktif, email dan Teams dikirim</option>
                <option value="NONAKTIF">Nonaktif, email dilewati</option>
              </select>
            </label>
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

          <label className="modal-field">
            <span>Subjek, 1 sampai 200 karakter</span>
            <input
              type="text"
              maxLength={200}
              value={template.subject}
              onFocus={() => {
                lastField.current = "subject";
              }}
              onChange={(e) =>
                setTemplate((prev) => ({ ...prev, subject: e.target.value }))
              }
              disabled={templateLoading}
              aria-label="Subjek email"
            />
          </label>

          <label className="modal-field">
            <span>Isi teks biasa</span>
            <textarea
              rows={6}
              value={template.body}
              onFocus={() => {
                lastField.current = "body";
              }}
              onChange={(e) =>
                setTemplate((prev) => ({ ...prev, body: e.target.value }))
              }
              disabled={templateLoading}
              aria-label="Isi email"
            />
            <span className="modal-field-hint">
              Isi disimpan sebagai teks. Server membungkusnya menjadi email HTML
              dengan logo BSI Maslahat.
              {templateMeta.audience
                ? ` Audiens ${templateMeta.audience}.`
                : ""}
              {templateMeta.updatedAt
                ? ` Diperbarui ${formatDateTime(templateMeta.updatedAt)}.`
                : ""}
            </span>
          </label>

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

          {templateMessage ? (
            <InlineAlert
              tone={templateTone === "error" ? "error" : "success"}
              title={
                templateTone === "error"
                  ? "Template belum tersimpan"
                  : "Template diperbarui"
              }
              recovery={
                templateTone === "error"
                  ? "Periksa subjek dan isi, lalu coba lagi."
                  : "Teks baru dipakai pada pengiriman berikutnya."
              }
            >
              {templateMessage}
            </InlineAlert>
          ) : null}

          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              disabled={templateSaving || testSending || templateLoading}
              onClick={() => handleTestSend(eventCode)}
            >
              <Send size={16} strokeWidth={1.5} aria-hidden="true" />
              {testSending ? "Mengirim" : "Kirim uji"}
            </button>
            <button
              type="submit"
              className="modal-btn-primary"
              disabled={templateSaving || testSending || templateLoading}
            >
              {templateSaving ? "Menyimpan" : "Simpan template"}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
