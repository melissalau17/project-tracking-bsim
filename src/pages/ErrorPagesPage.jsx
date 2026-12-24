import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useHcd } from "../context/HcdContext";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import PageHeader from "../components/PageHeader";
import "../styles/error-pages.css";

function errorKind(pathname) {
  if (pathname === "/403") return "403";
  if (pathname === "/404") return "404";
  if (pathname === "/session-timeout") return "401";
  return "catalog";
}

export default function ErrorPagesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const { settings } = useHcd();
  const sessionHours = Number(settings?.staffSessionHours) || 8;
  const kind = errorKind(location.pathname);
  const [confirmRelogin, setConfirmRelogin] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleRelogin() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout("timeout");
      navigate("/login");
    } finally {
      setLoggingOut(false);
      setConfirmRelogin(false);
    }
  }

  const cards = {
    403: {
      eyebrow: "Kode 403 | Akses Terbatas Peran",
      title: "Anda Belum Memiliki Izin Membuka Halaman Ini",
      body: "Menu pengaturan RBAC atau data rekening penuh hanya tersedia untuk peran yang diizinkan server. Laporan, audit log, dan manajemen user mengikuti izin peran Anda. Hubungi Super Admin jika peran Anda perlu diperbarui.",
      action: "Kembali ke Dashboard Portal",
      variant: "primary",
      onAction: () => navigate("/dashboard"),
    },
    404: {
      eyebrow: "Kode 404 | Data / Link Tidak Ditemukan",
      title: "Nomor Surat atau Halaman Tidak Ditemukan",
      body: "Tautan yang Anda buka mungkin salah ketik, berkas telah dipindahkan ke arsip ditolak, atau nomor surat belum terdaftar di portal HCD.",
      action: "Cari Nomor Surat di Dashboard",
      variant: "secondary",
      onAction: () => navigate("/dashboard"),
    },
    401: {
      eyebrow: "Kode 401 | Sesi Kerja Berakhir Otomatis",
      title: "Silakan Masuk Ulang untuk Melanjutkan Kerja",
      body: `Demi menjaga keamanan data rekening pemohon, portal logout otomatis setelah ${sessionHours} jam tanpa aktivitas. Masuk ulang untuk membuka berkas HCD lagi.`,
      action: "Masuk Ulang ke Portal HCD",
      variant: "primary",
      onAction: () => setConfirmRelogin(true),
    },
  };

  function renderCard(id, headingTag) {
    const card = cards[id];
    const Heading = headingTag;
    return (
      <article
        key={id}
        className={`error-card is-${id}${kind === "catalog" ? "" : " is-single"}`}
        role={kind === "catalog" ? undefined : "alert"}
      >
        <p className="error-code-eyebrow">{card.eyebrow}</p>
        <Heading>{card.title}</Heading>
        <p>{card.body}</p>
        <Button
          variant={card.variant}
          className={`error-action${id === "401" ? " is-timeout" : ""}`}
          onClick={card.onAction}
        >
          {card.action}
        </Button>
      </article>
    );
  }

  return (
    <main className="error-pages-page">
      <PageHeader
        backTo="/dashboard"
        backLabel="Kembali ke Dashboard"
        title={
          kind === "catalog"
            ? "Error Pages (403, 404 & Sesi Berakhir)"
            : kind === "403"
              ? "Akses Terbatas"
              : kind === "404"
                ? "Halaman Tidak Ditemukan"
                : "Sesi Berakhir"
        }
      />

      {kind === "catalog" ? (
        <div className="error-pages-grid" aria-label="Katalog halaman error 403, 404, dan sesi berakhir">
          {["403", "404", "401"].map((id) => renderCard(id, "h2"))}
        </div>
      ) : (
        renderCard(kind, "h2")
      )}

      <ConfirmDialog
        open={confirmRelogin}
        title="Masuk ulang sekarang?"
        impact="Sesi kerja saat ini akan diakhiri. Anda perlu masuk lagi untuk membuka berkas HCD."
        confirmLabel="Masuk ulang"
        tone="primary"
        busy={loggingOut}
        onCancel={() => {
          if (!loggingOut) setConfirmRelogin(false);
        }}
        onConfirm={handleRelogin}
      />
    </main>
  );
}
