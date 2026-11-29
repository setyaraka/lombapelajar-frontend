// Panel kiri halaman login & daftar akun: logo Maestro + tagline resmi
// (sama dengan tulisan kecil di bawah logo, ditulis ulang supaya terbaca).
// Disembunyikan di HP (lihat .auth-brand di index.css).
export default function AuthBrand() {
  return (
    <>
      <span className="auth-blob auth-blob-a" aria-hidden="true" />
      <span className="auth-blob auth-blob-b" aria-hidden="true" />

      <div className="auth-brand">
        <div className="auth-brand-frame">
          <img src="/logo.png" alt="Maestro.id" className="auth-brand-logo" />
        </div>
        <p className="auth-brand-tagline">Media Eksplorasi Sains, Teknologi dan Ruang Olimpiade</p>
      </div>
    </>
  );
}
