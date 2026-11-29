import type { LucideIcon } from "lucide-react";
import { Inbox, LoaderCircle, SearchX } from "lucide-react";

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
  return (
    <tr className="table-state-row">
      <td colSpan={colSpan}>
        {loading ? (
          <div className="table-state loading">
            <LoaderCircle size={20} className="spin" />
            <span>{loadingText}</span>
          </div>
        ) : (
          <div className="table-state">
            <span className="icon">{filtered ? <SearchX size={22} /> : <Icon size={22} />}</span>
            <b>{filtered ? "Data tidak ditemukan" : title}</b>
            <span>
              {filtered ? "Coba ubah kata kunci pencarian atau filter yang dipilih." : description}
            </span>
          </div>
        )}
      </td>
    </tr>
  );
}
