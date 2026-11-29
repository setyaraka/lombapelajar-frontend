import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GraduationCap, X } from "lucide-react";
import LoadingButton from "../LoadingButton";
import SearchableDropdown from "../SearchableDropdown";

type Props = {
  open: boolean;
  // Nama peserta & lomba, mis. "Budi • Lomba Cerdas Cermat"
  subtitle?: string;
  currentLevel: string | null;
  // Jenjang yang tersedia di lomba pendaftaran ini
  levels: string[];
  // Keterangan dampak perubahan (default: untuk satu peserta)
  hint?: string;
  onClose: () => void;
  // Modal ditutup otomatis kalau promise berhasil
  onConfirm: (level: string) => Promise<void>;
};

// Admin mengoreksi jenjang pendaftaran individu (mis. siswa SMA salah pilih
// SMP saat daftar). Gaya kartu memakai kelas modal tolak pembayaran supaya
// tampilan modal kecil di halaman admin seragam.
export default function LevelEditModal(props: Props) {
  if (!props.open) return null;
  // Dipisah supaya pilihan selalu mulai dari jenjang saat ini setiap dibuka
  return <LevelEditDialog {...props} />;
}

function LevelEditDialog({ subtitle, currentLevel, levels, hint, onClose, onConfirm }: Props) {
  const [level, setLevel] = useState(currentLevel ?? "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, submitting]);

  const submit = async () => {
    if (!level) return;
    try {
      setSubmitting(true);
      await onConfirm(level);
      onClose();
    } catch {
      // Pesan error sudah ditampilkan pemanggil (toast); modal tetap terbuka
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="reject-modal"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="reject-card" role="dialog" aria-modal="true" aria-labelledby="level-title">
        <div className="reject-head">
          <span className="reject-icon level-edit-icon">
            <GraduationCap size={22} />
          </span>
          <div>
            <h3 id="level-title">Ubah Jenjang</h3>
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

        <label className="reject-label">Jenjang</label>
        <SearchableDropdown
          placeholder="Pilih jenjang"
          searchable={false}
          value={level}
          onChange={setLevel}
          options={levels.map((lv) => ({ value: lv, label: lv }))}
        />
        <p className="reject-hint">
          {hint ??
            "Ujian dari jenjang lama di lomba ini akan dilepas dari peserta, lalu assign ulang ke ujian jenjang yang baru. Jenjang tidak bisa diubah lagi kalau peserta sudah mulai mengerjakan ujian."}
        </p>

        <div className="reject-actions">
          <button type="button" className="cbt-btn" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <LoadingButton
            className="act-btn approve"
            loading={submitting}
            disabled={!level || level === currentLevel}
            onClick={submit}
          >
            Simpan
          </LoadingButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
