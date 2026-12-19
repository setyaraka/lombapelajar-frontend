import { Check, ImageIcon, Pencil, Users, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import Pagination from "../Pagination";
import RowsPerPage from "../RowsPerPage";
import TableStateRow from "../TableStateRow";
import PaymentProofModal from "../PaymentProofModal";
import type { ProofData } from "../PaymentProofModal";
import {
  getParticipants,
  updateParticipantLevel,
  updateParticipantStatus,
} from "../../services/participant.service";
import LevelEditModal from "./LevelEditModal";
import SearchableDropdown from "../SearchableDropdown";
import CollectiveDetailModal from "./CollectiveDetailModal";
import PendingCollectiveSection from "./PendingCollectiveSection";
import LoadingButton from "../LoadingButton";
import PaymentStatusPill from "../PaymentStatusPill";
import RejectReasonModal from "../RejectReasonModal";
import { CollectiveAPI } from "../../services/collective.service";
import { getErrorMessage } from "../../helper/errorHandler";
import { formatDateTimeWIB } from "../../helper/date";
import { formatPaymentBreakdown } from "../../helper/pricing";
import { getLevelTerms } from "../../helper/levelTerms";
// import type { CreationData } from "../CreationModal";
// import CreationModal from "../CreationModal";

type Status = "PENDING" | "VERIFIED" | "REJECTED";

type Participant = {
  id: string;
  name: string;
  username: string;
  school: string;
  level: string | null;
  // Jenjang yang tersedia di lomba ini (pilihan saat admin ubah jenjang)
  competitionLevels?: string[];
  mentorName: string | null;
  competition: string;
  // Siswa dari pendaftaran kolektif: pembayaran diverifikasi per rombongan
  registrationType: "individual" | "collective";
  collectiveGroupId: string | null;
  // Pembayaran rombongan yang mencakup siswa ini (khusus kolektif)
  collectivePaymentId: string | null;
  registrantName: string | null;
  // Nominal yang seharusnya dibayar (kolektif: pembayaran rombongan)
  amount: { total: number; count: number; unitPrice: number; discountPerStudent: number };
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
  // Filter jenis pendaftaran (pengganti tab Kolektif yang dulu terpisah)
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);

  const [proof, setProof] = useState<ProofData | null>(null);
  const [collectiveGroupId, setCollectiveGroupId] = useState<string | null>(null);
  // Dinaikkan setelah verifikasi/tolak di modal kolektif supaya daftar
  // "menunggu verifikasi" ikut dimuat ulang
  const [collectiveReloadKey, setCollectiveReloadKey] = useState(0);
  const [processing, setProcessing] = useState<string | null>(null);
  // Peserta yang sedang diisi alasan penolakannya (tombol Tolak di tabel)
  const [rejectTarget, setRejectTarget] = useState<Participant | null>(null);
  const [levelTarget, setLevelTarget] = useState<Participant | null>(null);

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
        type: typeFilter,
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
  }, [page, perPage, search, statusFilter, typeFilter]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  // Individu & kolektif diverifikasi dengan tombol yang sama; bedanya hanya
  // endpoint: kolektif memverifikasi pembayaran rombongannya (satu bukti
  // bisa mencakup beberapa siswa).
  // Mengembalikan true kalau berhasil (dipakai form alasan untuk menutup diri)
  const changeStatus = async (
    p: Participant,
    status: "VERIFIED" | "REJECTED",
    rejectionReason?: string
  ) => {
    try {
      setProcessing(`${p.id}:${status}`);
      if (p.registrationType === "collective" && p.collectivePaymentId) {
        await CollectiveAPI.adminUpdatePaymentStatus(
          p.collectivePaymentId,
          status,
          rejectionReason
        );
      } else {
        await updateParticipantStatus(p.id, status, rejectionReason);
      }
      toast.success(status === "VERIFIED" ? "Pembayaran diterima" : "Pembayaran ditolak");
      await loadParticipants();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setProcessing(null);
    }
  };

  const proofTarget = participants.find((p) => p.id === proof?.id);

  return (
    <>
      <PaymentProofModal
        open={proof !== null}
        data={proof}
        onClose={() => setProof(null)}
        changeStatus={async (_id, status, reason) => {
          if (proofTarget) await changeStatus(proofTarget, status, reason);
        }}
      />
      <LevelEditModal
        open={levelTarget !== null}
        subtitle={
          levelTarget
            ? levelTarget.registrationType === "collective"
              ? `Rombongan ${levelTarget.school} • ${levelTarget.competition}`
              : `${levelTarget.name} • ${levelTarget.competition}`
            : undefined
        }
        currentLevel={levelTarget?.level ?? null}
        levels={levelTarget?.competitionLevels ?? []}
        // Kolektif: jenjang satu rombongan harus sama, jadi semua siswanya ikut berubah
        hint={
          levelTarget?.registrationType === "collective"
            ? "Siswa ini terdaftar lewat rombongan, jadi jenjang semua siswa di rombongan ini ikut berubah. Ujian dari jenjang lama di lomba ini dilepas, lalu assign ulang ke ujian jenjang yang baru. Tidak bisa diubah kalau ada siswa yang sudah mulai mengerjakan ujian."
            : undefined
        }
        onClose={() => setLevelTarget(null)}
        onConfirm={async (level) => {
          if (!levelTarget) return;
          try {
            const isGroup =
              levelTarget.registrationType === "collective" && levelTarget.collectiveGroupId;
            const res = isGroup
              ? await CollectiveAPI.adminUpdateLevel(levelTarget.collectiveGroupId as string, level)
              : await updateParticipantLevel(levelTarget.id, level);
            toast.success(
              res.removedAssignments > 0
                ? `Jenjang ${isGroup ? "rombongan " : ""}diubah ke ${level}. ${res.removedAssignments} ujian jenjang lama dilepas, assign ulang ke ujian ${level}.`
                : `Jenjang ${isGroup ? "rombongan " : ""}diubah ke ${level}`
            );
            await loadParticipants();
          } catch (err) {
            toast.error(getErrorMessage(err));
            throw err;
          }
        }}
      />
      <RejectReasonModal
        open={rejectTarget !== null}
        subtitle={rejectTarget ? `${rejectTarget.name} • ${rejectTarget.competition}` : undefined}
        onClose={() => setRejectTarget(null)}
        onConfirm={async (reason) => {
          if (!rejectTarget) return;
          if (!(await changeStatus(rejectTarget, "REJECTED", reason))) throw new Error();
        }}
      />
      <CollectiveDetailModal
        groupId={collectiveGroupId}
        onClose={() => setCollectiveGroupId(null)}
        onChanged={() => {
          loadParticipants();
          setCollectiveReloadKey((k) => k + 1);
        }}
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

          {/* ===== KOLEKTIF MENUNGGU VERIFIKASI ===== */}
          <PendingCollectiveSection reloadKey={collectiveReloadKey} onOpen={setCollectiveGroupId} />

          {/* ===== FILTER ===== */}
          <div className="card filter-card">
            <div className="filter-title">Filter Peserta</div>

            <div className="filter-row">
              <div className="table-controls">
                <input
                  placeholder="Cari nama, sekolah/kampus, atau lomba..."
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

              <SearchableDropdown
                allLabel="Semua Jenis"
                searchable={false}
                value={typeFilter}
                onChange={(v) => {
                  setPage(1);
                  setTypeFilter(v);
                }}
                options={[
                  { value: "individual", label: "Individu" },
                  { value: "collective", label: "Kolektif" },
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
                  <th>Sekolah/Kampus</th>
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
                    filtered={Boolean(search || statusFilter || typeFilter)}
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
                        <td data-label="Sekolah/Kampus">{p.school}</td>
                        <td data-label="Jenjang">
                          <span className="level-cell">
                            {/* Pensil di depan untuk semua baris (individu & kolektif)
                                supaya posisinya seragam; lomba 1 jenjang diberi
                                spasi kosong agar teks jenjang tetap sejajar */}
                            {(p.competitionLevels?.length ?? 0) > 1 ? (
                              <button
                                type="button"
                                className="icon-action edit level-edit-btn"
                                title={
                                  p.registrationType === "collective"
                                    ? "Ubah jenjang rombongan"
                                    : "Ubah jenjang"
                                }
                                aria-label={`Ubah jenjang ${p.name}`}
                                onClick={() => setLevelTarget(p)}
                              >
                                <Pencil size={14} />
                              </button>
                            ) : (
                              <span className="level-edit-spacer" aria-hidden="true" />
                            )}
                            {p.level ?? "-"}
                          </span>
                        </td>
                        <td data-label="Pembimbing">{p.mentorName ?? "-"}</td>
                        <td data-label="Lomba">{p.competition}</td>
                        <td data-label="Jenis">
                          {isCollective ? (
                            <>
                              Kolektif
                              {p.registrantName && (
                                <div className="form-hint">oleh {p.registrantName}</div>
                              )}
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => setCollectiveGroupId(p.collectiveGroupId)}
                              >
                                Lihat rombongan
                              </button>
                            </>
                          ) : (
                            "Individu"
                          )}
                        </td>

                        {/* ===== BUKTI ===== (sama untuk individu & kolektif) */}
                        <td data-label="Pembayaran">
                          {p.proofUrl ? (
                            <LoadingButton
                              className="act-btn view"
                              onClick={() =>
                                setProof({
                                  id: p.id,
                                  subtitle: `${p.name} • ${p.school}`,
                                  imageUrl,
                                  status: p.status,
                                  amount: {
                                    total: p.amount.total,
                                    breakdown: formatPaymentBreakdown(
                                      p.amount.count,
                                      p.amount.unitPrice,
                                      p.amount.discountPerStudent,
                                      getLevelTerms(p.level).student
                                    ),
                                  },
                                  details: [
                                    { label: "Peserta", value: p.name },
                                    { label: getLevelTerms(p.level).School, value: p.school },
                                    { label: "Lomba", value: p.competition },
                                    {
                                      label: "Jenis",
                                      value: isCollective
                                        ? `Kolektif${p.registrantName ? ` • oleh ${p.registrantName}` : ""}`
                                        : "Individu",
                                    },
                                    ...(p.uploadedAt
                                      ? [
                                          {
                                            label: "Upload",
                                            value: formatDateTimeWIB(p.uploadedAt),
                                          },
                                        ]
                                      : []),
                                  ],
                                })
                              }
                            >
                              <ImageIcon size={15} />
                              Lihat Bukti
                            </LoadingButton>
                          ) : (
                            <span className="muted">Belum upload</span>
                          )}
                        </td>
                        {/* Kolom "Karya" disembunyikan sementara, lihat catatan di header tabel */}

                        {/* ===== STATUS ===== */}
                        <td data-label="Status">
                          <PaymentStatusPill status={p.status} />
                        </td>

                        {/* ===== ACTION ===== */}
                        {p.status === "PENDING" ? (
                          paymentUploaded ? (
                            <td data-label="Aksi" className="actions">
                              <div className="collective-actions">
                                <LoadingButton
                                  className="act-btn approve"
                                  loading={processing === `${p.id}:VERIFIED`}
                                  disabled={processing !== null}
                                  onClick={() => changeStatus(p, "VERIFIED")}
                                >
                                  <Check size={15} />
                                  Terima
                                </LoadingButton>
                                <LoadingButton
                                  className="act-btn reject"
                                  loading={processing === `${p.id}:REJECTED`}
                                  disabled={processing !== null}
                                  onClick={() => setRejectTarget(p)}
                                >
                                  <XCircle size={15} />
                                  Tolak
                                </LoadingButton>
                              </div>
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
