import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, XCircle } from "lucide-react";
import LoadingButton from "./LoadingButton";

// Alasan yang paling sering dipakai, tinggal klik lalu boleh diubah
const PRESETS = [
  "Nominal transfer tidak sesuai",
  "Bukti transfer tidak jelas / buram",
  "Bukan bukti transfer yang valid",
  "Rekening tujuan tidak sesuai",
];

const MAX_LENGTH = 300;

type Props = {
  open: boolean;
  // Siapa/apa yang ditolak, mis. "Admin • SMP Negeri 1 Banjar"
  subtitle?: string;
  onClose: () => void;
  // Modal ditutup otomatis kalau promise berhasil
  onConfirm: (reason: string) => Promise<void>;
};

// Konfirmasi penolakan bukti bayar + alasan. Alasan wajib karena ditampilkan
// ke pendaftar supaya tahu apa yang harus diperbaiki saat upload ulang.
export default function RejectReasonModal(props: Props) {
  if (!props.open) return null;
  // Dipisah supaya state form selalu mulai kosong setiap kali dibuka
  return <RejectReasonDialog {...props} />;
}

function RejectReasonDialog({ subtitle, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, submitting]);

  const submit = async () => {
    const value = reason.trim();
    if (!value) {
      setError("Alasan penolakan wajib diisi");
      return;
    }
    try {
      setSubmitting(true);
      await onConfirm(value);
      onClose();
    } catch {
      // Pesan error sudah ditampilkan pemanggil (toast); modal tetap terbuka
    } finally {
      setSubmitting(false);
    }
  };

  // Portal + stopPropagation: modal ini dibuka dari dalam modal lain
  // (bukti pembayaran / detail kolektif)
  return createPortal(
    <div
      className="reject-modal"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="reject-card" role="dialog" aria-modal="true" aria-labelledby="reject-title">
        <div className="reject-head">
          <span className="reject-icon">
            <XCircle size={22} />
          </span>
          <div>
            <h3 id="reject-title">Tolak Pembayaran</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        <label htmlFor="reject-reason" className="reject-label">
          Alasan penolakan
        </label>
        <div className="reject-presets">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={reason === preset ? "active" : ""}
              onClick={() => {
                setReason(preset);
                setError("");
              }}
            >
              {preset}
            </button>
          ))}
        </div>
        <textarea
          id="reject-reason"
          className={error ? "input-error" : ""}
          rows={3}
          maxLength={MAX_LENGTH}
          placeholder="Tulis alasan, mis. nominal kurang Rp 4.000"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError("");
          }}
        />
        <div className="reject-meta">
          {error ? <span className="field-error">{error}</span> : <span />}
          <span>
            {reason.length}/{MAX_LENGTH}
          </span>
        </div>
        <p className="reject-hint">
          Alasan ini ditampilkan ke pendaftar supaya bisa upload ulang bukti yang benar.
        </p>

        <div className="reject-actions">
          <button type="button" className="cbt-btn" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <LoadingButton className="act-btn reject-solid" loading={submitting} onClick={submit}>
            <XCircle size={15} />
            Tolak Pembayaran
          </LoadingButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
