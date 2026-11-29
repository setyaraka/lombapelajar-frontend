import Header from "./Header";
import Footer from "./Footer";

// Blok abu-abu berdenyut, penanda konten yang sedang dimuat.
export function Skeleton({
  width = "100%",
  height = 14,
  radius = 8,
  className = "",
}: {
  width?: number | string;
  height?: number | string;
  radius?: number;
  className?: string;
}) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

// Kerangka kartu lomba (bentuk sama dengan CompetitionCard)
export function CompetitionCardSkeleton() {
  return (
    <div className="card skeleton-card" aria-hidden="true">
      <Skeleton height="auto" radius={14} className="skeleton-poster" />
      <div className="content">
        <Skeleton width="80%" height={18} />
        <div className="skeleton-row">
          <Skeleton width={44} height={22} radius={999} />
          <Skeleton width={110} height={14} />
        </div>
        <Skeleton height={40} radius={10} />
      </div>
    </div>
  );
}

export function CompetitionGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid" role="status" aria-label="Memuat daftar lomba">
      {Array.from({ length: count }, (_, i) => (
        <CompetitionCardSkeleton key={i} />
      ))}
    </div>
  );
}

// Kerangka halaman umum: header & footer asli tetap tampil, isinya blok
// judul (hero) + beberapa kartu berisi baris teks.
export function PageSkeleton({
  className = "layout-page",
  label = "Memuat halaman",
  sections = 2,
}: {
  className?: string;
  label?: string;
  sections?: number;
}) {
  return (
    <div className={className}>
      <Header />
      <div className="container page-skeleton" role="status" aria-label={label}>
        <div className="skeleton-hero">
          <Skeleton width="45%" height={28} radius={10} />
          <Skeleton width="30%" height={16} />
        </div>
        {Array.from({ length: sections }, (_, i) => (
          <div key={i} className="card skeleton-section">
            <Skeleton width="35%" height={20} />
            <Skeleton />
            <Skeleton width="92%" />
            <Skeleton width="70%" />
          </div>
        ))}
      </div>
      <Footer />
    </div>
  );
}

// Beberapa baris teks
export function SkeletonLines({
  lines = 3,
  label = "Memuat data",
}: {
  lines?: number;
  label?: string;
}) {
  const widths = ["100%", "92%", "76%", "88%", "64%"];
  return (
    <div className="skeleton-lines" role="status" aria-label={label}>
      <Skeleton width="40%" height={18} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={widths[i % widths.length]} />
      ))}
    </div>
  );
}

// Kerangka tabel di luar <table> (untuk bagian yang belum punya tabel saat memuat)
export function TableSkeleton({
  rows = 5,
  columns = 5,
  label = "Memuat data",
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  return (
    <div className="table-skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows + 1 }, (_, r) => (
        <div
          key={r}
          className={`table-skeleton-row${r === 0 ? " head" : ""}`}
          style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
        >
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton
              key={c}
              width={r === 0 ? "50%" : `${60 + ((r * 7 + c * 13) % 35)}%`}
              height={r === 0 ? 10 : 14}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// Kerangka halaman ujian: judul + panel nomor soal + panel soal
export function ExamSkeleton() {
  return (
    <div className="exam-page">
      <Header />
      <main className="container exam-shell" role="status" aria-label="Memuat ujian">
        <div className="skeleton-hero">
          <Skeleton width={80} height={12} />
          <Skeleton width="40%" height={26} radius={10} />
        </div>
        <div className="exam-skeleton-layout">
          <div className="card skeleton-section">
            <Skeleton width="60%" height={16} />
            <div className="exam-skeleton-nav">
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} height={36} radius={8} />
              ))}
            </div>
          </div>
          <div className="card skeleton-section">
            <Skeleton width="30%" height={16} />
            <Skeleton height={60} radius={10} />
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} height={44} radius={10} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
