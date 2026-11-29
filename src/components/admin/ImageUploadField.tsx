import { useRef, useState } from "react";
import { ImagePlus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

type Props = {
  id: string;
  // URL gambar yang sedang dipakai (file baru atau yang tersimpan). null = belum ada.
  src: string | null;
  alt: string;
  emptyText: string;
  emptyHint?: string;
  fallbackSrc?: string;
  onSelect: (file: File) => void | Promise<void>;
  // Tidak diisi = tombol hapus disembunyikan
  onRemove?: () => void;
};

// Input gambar (poster, QRIS) untuk form admin:
// - belum ada gambar: kotak upload, bisa diklik atau drag & drop
// - sudah ada gambar: thumbnail + tombol ganti (pensil) dan hapus (sampah)
export default function ImageUploadField({
  id,
  src,
  alt,
  emptyText,
  emptyHint,
  fallbackSrc,
  onSelect,
  onRemove,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const pick = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG/PNG)");
      return;
    }
    try {
      setBusy(true);
      await onSelect(file);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="image-upload">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // dikosongkan supaya memilih file yang sama lagi tetap memicu onChange
          e.target.value = "";
        }}
      />

      {src ? (
        <div className="image-upload-preview">
          <a href={src} target="_blank" rel="noopener noreferrer" title="Lihat ukuran penuh">
            <img
              src={src}
              alt={alt}
              loading="lazy"
              onError={(e) => {
                if (fallbackSrc) e.currentTarget.src = fallbackSrc;
              }}
            />
          </a>
          <div className="image-upload-actions">
            <button
              type="button"
              onClick={openPicker}
              disabled={busy}
              aria-label="Ganti gambar"
              title="Ganti gambar"
            >
              <Pencil size={15} />
            </button>
            {onRemove && (
              <button
                type="button"
                className="danger"
                onClick={onRemove}
                disabled={busy}
                aria-label="Hapus gambar"
                title="Hapus gambar"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`image-upload-dropzone${dragOver ? " drag-over" : ""}`}
          onClick={openPicker}
          disabled={busy}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pick(e.dataTransfer.files?.[0]);
          }}
        >
          <ImagePlus size={28} />
          <span className="image-upload-title">{busy ? "Memproses gambar..." : emptyText}</span>
          {emptyHint && <span className="image-upload-hint">{emptyHint}</span>}
        </button>
      )}
    </div>
  );
}
