import imageCompression from "browser-image-compression";

// Input file bukti bayar (dikompres ke maks. 1MB). Dipakai di form
// pendaftaran, upload ulang bukti, dan tambah siswa susulan.
export default function ProofFileInput({
  file,
  onChange,
}: {
  file: File | null | undefined;
  onChange: (file: File) => void;
}) {
  return (
    <div className="upload">
      <input
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const selected = e.target.files?.[0];
          if (!selected) return;

          try {
            const compressed = await imageCompression(selected, {
              maxSizeMB: 1,
              maxWidthOrHeight: 1280,
              useWebWorker: true,
            });
            onChange(compressed);
          } catch {
            onChange(selected);
          }
        }}
      />

      {file && <div className="file-selected">{file.name}</div>}

      <div style={{ fontSize: 13, color: "#777", marginTop: 8 }}>Format JPG/PNG, maksimal 1MB</div>
    </div>
  );
}
