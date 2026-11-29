import { useState } from "react";
import imageCompression from "browser-image-compression";
import ImageUploadField from "./admin/ImageUploadField";

// Input bukti bayar: kotak upload (klik / drag & drop) + pratinjau gambar.
// Gambar dikompres ke maks. 1MB. Dipakai di form pendaftaran, upload ulang
// bukti, dan tambah siswa susulan.
export default function ProofFileInput({
  file,
  onChange,
  onRemove,
  id = "payment-proof",
}: {
  file: File | null | undefined;
  onChange: (file: File) => void;
  onRemove?: () => void;
  id?: string;
}) {
  // URL pratinjau dibuat saat file dipilih (bukan di effect, supaya tidak
  // ikut dicabut oleh double-mount StrictMode). URL lama dicabut saat diganti.
  // (dibuat juga saat komponen dipasang ulang, mis. kembali dari langkah sebelumnya)
  const [preview, setPreview] = useState<string | null>(() =>
    file ? URL.createObjectURL(file) : null
  );

  const showPreview = (next: File) =>
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(next);
    });

  const select = async (selected: File) => {
    let next = selected;
    try {
      next = await imageCompression(selected, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });
    } catch {
      // kompresi gagal: pakai file asli
    }
    showPreview(next);
    onChange(next);
  };

  return (
    <ImageUploadField
      id={id}
      src={file ? preview : null}
      alt="Bukti pembayaran"
      emptyText="Klik atau seret foto bukti transfer ke sini"
      emptyHint="JPG atau PNG, dikompres otomatis"
      onSelect={select}
      onRemove={onRemove}
    />
  );
}
