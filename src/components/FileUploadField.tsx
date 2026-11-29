import { useRef, useState } from "react";
import { FileText, FileUp, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

type Props = {
  id: string;
  // Nama file yang sedang dipilih/tersimpan. null = belum ada file.
  fileName: string | null;
  fileSize?: number;
  // Link untuk membuka file yang sudah tersimpan (opsional)
  fileHref?: string;
  accept: string;
  // Ekstensi yang diterima, mis. ["pdf"] - dicek juga saat drag & drop
  extensions: string[];
  emptyText: string;
  emptyHint?: string;
  onSelect: (file: File) => void | Promise<void>;
  onRemove?: () => void;
};

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// Input file umum (PDF, dokumen) dengan gaya yang sama seperti ImageUploadField:
// - belum ada file: kotak upload, bisa diklik atau drag & drop
// - sudah ada file: kartu nama file + tombol ganti (pensil) dan hapus (sampah)
export default function FileUploadField({
  id,
  fileName,
  fileSize,
  fileHref,
  accept,
  extensions,
  emptyText,
  emptyHint,
  onSelect,
  onRemove,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const pick = async (file?: File | null) => {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!extensions.includes(ext)) {
      toast.error(`Format file harus ${extensions.map((e) => e.toUpperCase()).join("/")}`);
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
    <div className="file-upload">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {fileName ? (
        <div className="file-upload-card">
          <span className="file-icon">
            <FileText size={20} />
          </span>
          <div className="file-info">
            {fileHref ? (
              <a href={fileHref} target="_blank" rel="noopener noreferrer" className="name">
                {fileName}
              </a>
            ) : (
              <span className="name">{fileName}</span>
            )}
            {fileSize !== undefined && <span className="size">{formatSize(fileSize)}</span>}
          </div>
          <div className="file-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={openPicker}
              disabled={busy}
              aria-label="Ganti file"
              title="Ganti file"
            >
              <Pencil size={16} />
            </button>
            {onRemove && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={onRemove}
                disabled={busy}
                aria-label="Hapus file"
                title="Hapus file"
              >
                <Trash2 size={16} />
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
          <FileUp size={28} />
          <span className="image-upload-title">{busy ? "Memproses file..." : emptyText}</span>
          {emptyHint && <span className="image-upload-hint">{emptyHint}</span>}
        </button>
      )}
    </div>
  );
}
