import type { LucideIcon } from "lucide-react";
import { Inbox, SearchX } from "lucide-react";
import { Skeleton } from "./Skeleton";

type Props = {
  colSpan: number;
  loading?: boolean;
  loadingText?: string;
  // Judul saat data kosong, mis. "Belum ada peserta"
  title: string;
  description?: string;
  // true kalau ada pencarian/filter aktif: pesannya diganti jadi
  // "tidak ditemukan" supaya admin tahu datanya mungkin ada tapi tersaring.
  filtered?: boolean;
  icon?: LucideIcon;
};

// Baris tabel untuk keadaan loading / data kosong, dipakai di semua tabel
// admin supaya tampilannya seragam.
export default function TableStateRow({
  colSpan,
  loading,
  loadingText = "Memuat data...",
  title,
  description,
  filtered,
  icon: Icon = Inbox,
}: Props) {
  // Loading: baris-baris skeleton seukuran tabel (bukan spinner), supaya
  // konsisten dengan skeleton di halaman lain.
  if (loading) {
    return (
      <>
        {Array.from({ length: 5 }, (_, r) => (
          <tr key={r} className="table-skeleton-tr" aria-hidden={r > 0}>
            {Array.from({ length: colSpan }, (_, c) => (
              <td key={c}>
                <Skeleton width={`${55 + ((r * 7 + c * 13) % 40)}%`} height={14} />
                {r === 0 && c === 0 && <span className="sr-only">{loadingText}</span>}
              </td>
            ))}
          </tr>
        ))}
      </>
    );
  }

  return (
    <tr className="table-state-row">
      <td colSpan={colSpan}>
        <div className="table-state">
          <span className="icon">{filtered ? <SearchX size={22} /> : <Icon size={22} />}</span>
          <b>{filtered ? "Data tidak ditemukan" : title}</b>
          <span>
            {filtered ? "Coba ubah kata kunci pencarian atau filter yang dipilih." : description}
          </span>
        </div>
      </td>
    </tr>
  );
}
