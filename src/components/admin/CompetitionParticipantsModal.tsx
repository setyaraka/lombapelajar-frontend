import { useEffect } from "react";
import { Users, X } from "lucide-react";
import Pagination from "../Pagination";
import RowsPerPage from "../RowsPerPage";
import TableStateRow from "../TableStateRow";

export type Participant = {
  id: number;
  name: string;
  school: string;
  status: "pending" | "verified" | "rejected";
};

const STATUS_LABEL: Record<Participant["status"], string> = {
  verified: "Diterima",
  pending: "Menunggu",
  rejected: "Ditolak",
};

type Props = {
  open: boolean;
  onClose: () => void;
  competitionTitle?: string;
  participants: Participant[];
  loading: boolean;
  page: number;
  totalPages: number;
  perPage: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
};

export default function CompetitionParticipantsModal({
  open,
  onClose,
  competitionTitle,
  participants,
  loading,
  page,
  totalPages,
  perPage,
  onPageChange,
  onPerPageChange,
}: Props) {
  // useEffect(() => {
  //   const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
  //   window.addEventListener("keydown", esc);
  //   return () => window.removeEventListener("keydown", esc);
  // }, [onClose]);
  useEffect(() => {
    if (!open) return;

    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal large participants-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header competition-modal-header">
          <div>
            <h2>Peserta Lomba</h2>
            <p>{competitionTitle}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="participants-table-wrap">
            <table className="participants-table">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Nama</th>
                  <th>Sekolah/Kampus</th>
                  <th className="col-status">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading || participants.length === 0 ? (
                  <TableStateRow
                    colSpan={4}
                    loading={loading}
                    loadingText="Memuat peserta..."
                    icon={Users}
                    title="Belum ada peserta"
                    description="Peserta yang mendaftar ke lomba ini akan muncul di sini."
                  />
                ) : (
                  participants.map((p, i) => (
                    <tr key={p.id}>
                      <td className="col-no" data-label="No">
                        {(page - 1) * perPage + i + 1}
                      </td>
                      <td data-label="Nama">{p.name}</td>
                      <td data-label="Sekolah/Kampus">{p.school || "-"}</td>
                      <td className="col-status" data-label="Status">
                        <span className={`badge ${p.status}`}>
                          {STATUS_LABEL[p.status] ?? p.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="participants-footer">
            {totalPages > 1 && (
              <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
            )}
            <RowsPerPage value={perPage} onChange={(v) => onPerPageChange(v)} />
          </div>
        </div>
      </div>
    </div>
  );
}
