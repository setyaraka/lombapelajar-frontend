import { Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Pagination from "../Pagination";
import RowsPerPage from "../RowsPerPage";
import TableStateRow from "../TableStateRow";
import PaymentProofModal from "../PaymentProofModal";
import type { ProofData } from "../PaymentProofModal";
import { getParticipants, updateParticipantStatus } from "../../services/participant.service";
import SearchableDropdown from "../SearchableDropdown";
import CollectiveDetailModal from "./CollectiveDetailModal";
// import type { CreationData } from "../CreationModal";
// import CreationModal from "../CreationModal";

type Status = "PENDING" | "VERIFIED" | "REJECTED";

type Participant = {
  id: string;
  name: string;
  username: string;
  school: string;
  level: string | null;
  mentorName: string | null;
  competition: string;
  // Siswa dari pendaftaran kolektif: pembayaran diverifikasi per rombongan
  registrationType: "individual" | "collective";
  collectiveGroupId: string | null;
  registrantName: string | null;
  status: Status;
  proofUrl?: string;
  uploadedAt?: string;
  creationFile?: string;
};

export default function ParticipantsTab() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);

  const [proof, setProof] = useState<ProofData | null>(null);
  const [open, setOpen] = useState(false);
  const [collectiveGroupId, setCollectiveGroupId] = useState<string | null>(null);

  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  });

  // Modal "Lihat Karya" disembunyikan sementara bersama kolomnya di tabel
  // (lihat catatan di header tabel) — state & import-nya ikut dinonaktifkan
  // supaya tidak ada state/import yang menggantung tak terpakai.
  // const [creation, setCreation] = useState<CreationData | null>(null);
  // const [openCreation, setOpenCreation] = useState(false);

  // ================= LOAD DATA =================
  const loadParticipants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getParticipants({
        page,
        perPage,
        search,
        status: statusFilter,
      });

      const result = res.data.map((item: Participant) => ({
        ...item,
        status: item.status.toUpperCase() as Status,
      }));
      setParticipants(result);
      setTotalPages(res.meta.totalPages);
      setStats(res.stats);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, statusFilter]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  const changeStatus = async (id: string, status: Status) => {
    await updateParticipantStatus(id, status);
    loadParticipants();
  };

  const badgeClass = (status: Status) => `status ${status}`;

  return (
    <>
      <PaymentProofModal
        open={open}
        data={proof}
        onClose={() => setOpen(false)}
        changeStatus={changeStatus}
      />
      <CollectiveDetailModal
        groupId={collectiveGroupId}
        onClose={() => setCollectiveGroupId(null)}
        onChanged={loadParticipants}
      />
      {/* <CreationModal open={openCreation} data={creation} onClose={() => setOpenCreation(false)} /> */}

      <div className="admin-tab-panel">
        <div>
          {/* ===== STATS ===== */}
          <div className="admin-stats">
            <div className="stat pending">
              <b>{stats.pending}</b>
              <span>Menunggu Verifikasi</span>
            </div>

            <div className="stat approved">
              <b>{stats.approved}</b>
              <span>Diterima</span>
            </div>

            <div className="stat rejected">
              <b>{stats.rejected}</b>
              <span>Ditolak</span>
            </div>

            <div className="stat total">
              <b>{stats.total}</b>
              <span>Total Peserta</span>
            </div>
          </div>

          {/* ===== FILTER ===== */}
          <div className="card filter-card">
            <div className="filter-title">Filter Peserta</div>

            <div className="filter-row">
              <div className="table-controls">
                <input
                  placeholder="Cari nama, sekolah, atau lomba..."
                  value={search}
                  onChange={(e) => {
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                />
              </div>

              <SearchableDropdown
                allLabel="Semua Status"
                searchPlaceholder="Cari status..."
                value={statusFilter}
                onChange={(v) => {
                  setPage(1);
                  setStatusFilter(v);
                }}
                options={[
                  { value: "PENDING", label: "Menunggu" },
                  { value: "VERIFIED", label: "Diterima" },
                  { value: "REJECTED", label: "Ditolak" },
                ]}
              />
            </div>
          </div>

          {/* ===== TABLE ===== */}
          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Sekolah</th>
                  <th>Jenjang</th>
                  <th>Pembimbing</th>
                  <th>Lomba</th>
                  <th>Jenis</th>
                  <th>Pembayaran</th>
                  {/* Kolom "Karya" disembunyikan sementara — fitur penilaian/ranking
                      karya tulis belum ada di sistem, jadi kolom ini belum berguna
                      untuk admin. Data & backend-nya tidak dihapus, cuma tidak
                      ditampilkan dulu. */}
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {loading || participants.length === 0 ? (
                  <TableStateRow
                    colSpan={9}
                    loading={loading}
                    loadingText="Memuat peserta..."
                    icon={Users}
                    title="Belum ada peserta"
                    description="Peserta yang mendaftar lomba akan muncul di sini untuk diverifikasi."
                    filtered={Boolean(search || statusFilter)}
                  />
                ) : (
                  participants.map((p) => {
                    const imageUrl = `${import.meta.env.VITE_API_URL}/files/${p.proofUrl}`;
                    const paymentUploaded = p.proofUrl ? true : false;
                    const isCollective = p.registrationType === "collective";

                    return (
                      <tr key={p.id}>
                        <td data-label="Nama">
                          {p.name}
                          <div className="form-hint">@{p.username}</div>
                        </td>
                        <td data-label="Sekolah">{p.school}</td>
                        <td data-label="Jenjang">{p.level ?? "-"}</td>
                        <td data-label="Pembimbing">{p.mentorName ?? "-"}</td>
                        <td data-label="Lomba">{p.competition}</td>
                        <td data-label="Jenis">
                          {isCollective ? (
                            <>
                              Kolektif
                              {p.registrantName && (
                                <div className="form-hint">oleh {p.registrantName}</div>
                              )}
                            </>
                          ) : (
                            "Individu"
                          )}
                        </td>

                        {/* ===== BUKTI ===== */}
                        <td data-label="Pembayaran">
                          {isCollective ? (
                            <button
                              className="btn view"
                              onClick={() => setCollectiveGroupId(p.collectiveGroupId)}
                            >
                              Lihat Rombongan
                            </button>
                          ) : p.proofUrl ? (
                            <button
                              className="btn view"
                              onClick={() => {
                                setProof({
                                  id: p.id,
                                  name: p.name,
                                  school: p.school,
                                  competition: p.competition,
                                  imageUrl: imageUrl,
                                  uploadedAt: new Date(p.uploadedAt!).toLocaleString("id-ID"),
                                  status: p.status,
                                });
                                setOpen(true);
                              }}
                            >
                              Lihat Bukti
                            </button>
                          ) : (
                            <span className="muted">Belum upload</span>
                          )}
                        </td>
                        {/* Kolom "Karya" disembunyikan sementara, lihat catatan di header tabel */}

                        {/* ===== STATUS ===== */}
                        <td data-label="Status">
                          <span className={badgeClass(p.status)}>
                            {p.status === "PENDING" && "Menunggu"}
                            {p.status === "VERIFIED" && "Diterima"}
                            {p.status === "REJECTED" && "Ditolak"}
                          </span>
                        </td>

                        {/* ===== ACTION ===== */}
                        {isCollective ? (
                          <td data-label="Aksi" className="muted">
                            Diverifikasi per rombongan
                          </td>
                        ) : p.status === "PENDING" ? (
                          paymentUploaded ? (
                            <td data-label="Aksi" className="actions">
                              <button
                                className="btn approve"
                                onClick={() => changeStatus(p.id, "VERIFIED")}
                              >
                                Terima
                              </button>

                              <button
                                className="btn reject"
                                onClick={() => changeStatus(p.id, "REJECTED")}
                              >
                                Tolak
                              </button>
                            </td>
                          ) : (
                            <td data-label="Aksi" className="muted">
                              Menunggu pembayaran
                            </td>
                          )
                        ) : (
                          <td data-label="Aksi" className="muted">
                            Selesai
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* ===== FOOTER ===== */}
          <div className="table-footer">
            <div></div>

            {totalPages > 1 ? (
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            ) : (
              <div></div>
            )}

            <RowsPerPage
              value={perPage}
              onChange={(v) => {
                setPage(1);
                setPerPage(v);
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
