import React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  // Dibacakan screen reader saat loading (teks tidak lagi ditampilkan)
  loadingText?: string;
};

// Tombol dengan status loading: label disembunyikan (tetap memakan tempat,
// jadi ukuran tombol tidak berubah) dan diganti spinner lingkaran di tengah.
export default function LoadingButton({
  loading = false,
  loadingText = "Memproses...",
  children,
  className = "",
  disabled,
  ...props
}: Props) {
  return (
    <button
      {...props}
      disabled={loading || disabled}
      aria-busy={loading}
      className={`lb-btn ${loading ? "loading" : ""} ${className}`}
    >
      <span className="lb-content">{children}</span>
      {loading && (
        <span className="lb-spinner-wrap" role="status" aria-label={loadingText}>
          <span className="lb-spinner" />
        </span>
      )}
    </button>
  );
}
