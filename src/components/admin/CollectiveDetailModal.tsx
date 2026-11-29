import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, FileSpreadsheet, ImageIcon, Pencil, X, XCircle } from "lucide-react";
import LoadingButton from "../LoadingButton";
import PaymentStatusPill from "../PaymentStatusPill";
import RejectReasonModal from "../RejectReasonModal";
import LevelEditModal from "./LevelEditModal";
import PaymentProofModal, { type ProofData } from "../PaymentProofModal";
import { formatDateTimeWIB } from "../../helper/date";
import { getLevelTerms } from "../../helper/levelTerms";
import { SkeletonLines, TableSkeleton } from "../Skeleton";
import {
  CollectiveAPI,
  type CollectiveGroup,
  type CollectivePayment,
} from "../../services/collective.service";
import { getErrorMessage } from "../../helper/errorHandler";
import { formatPaymentBreakdown, formatRupiah } from "../../helper/pricing";

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

// Detail satu pendaftaran kolektif untuk admin: cek bukti tiap pembayaran,
// ACC/tolak, lihat siswa & akun yang dibuat, dan unduh daftar akun.
export default function CollectiveDetailModal({
  groupId,
  onClose,
  onChanged,
}: {
  groupId: string | null;
  onClose: () => void;
  // Dipanggil setelah status pembayaran berubah (untuk refresh tabel)
  onChanged?: () => void;
}) {
  const [group, setGroup] = useState<CollectiveGroup | null>(null);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [proof, setProof] = useState<ProofData | null>(null);
  // Pembayaran yang sedang diisi alasan penolakannya (tombol Tolak di tabel)
  const [rejectPaymentId, setRejectPaymentId] = useState<string | null>(null);
  const [editingLevel, setEditingLevel] = useState(false);

  useEffect(() => {
    if (!groupId) return;
    setGroup(null);
    setLoading(true);
    CollectiveAPI.adminGet(groupId)
      .then(setGroup)
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [groupId]);

  if (!groupId) return null;

  // Istilah mengikuti jenjang (siswa/mahasiswa, sekolah/kampus)
  const terms = getLevelTerms(group?.level);

  // Mengembalikan true kalau berhasil (dipakai form alasan untuk menutup diri)
  const changeStatus = async (
    paymentId: string,
    status: "VERIFIED" | "REJECTED",
    rejectionReason?: string
  ) => {
    try {
      setProcessing(`${paymentId}:${status}`);
      setGroup(await CollectiveAPI.adminUpdatePaymentStatus(paymentId, status, rejectionReason));
      toast.success(
        status === "VERIFIED"
          ? `Pembayaran diterima, akun ${getLevelTerms(group?.level).student} dibuat`
          : "Pembayaran ditolak"
      );
      onChanged?.();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setProcessing(null);
    }
  };

  // Bukti dibuka di modal yang sama dengan pendaftaran individu (bukan tab
  // baru): link /files/... di tab baru tidak membawa sesi login, jadi
  // ter-redirect ke halaman login.
  const openProof = (g: CollectiveGroup, p: CollectivePayment) => {
    const t = getLevelTerms(g.level);
    setProof({
      id: p.id,
      subtitle: `${g.registrant.name} • ${g.school}`,
      imageUrl: `${import.meta.env.VITE_API_URL}/files/${p.fileKey}`,
      status: p.status,
      amount: {
        total: p.totalAmount,
        breakdown: formatPaymentBreakdown(
          p.studentCount,
          p.unitPrice,
          p.discountPerStudent,
          t.student
        ),
      },
      details: [
        { label: "Pendaftar", value: g.registrant.name },
        { label: t.School, value: g.school },
        { label: "Lomba", value: g.competition.title },
        {
          label: "Jenis",
          value: `${p.isAddition ? `${t.Student} tambahan` : "Pendaftaran awal"} • ${p.studentCount} ${t.student}`,
        },
        { label: "Upload", value: formatDateTimeWIB(p.uploadedAt) },
        ...(p.status === "REJECTED" && p.rejectionReason
          ? [{ label: "Alasan ditolak", value: p.rejectionReason }]
          : []),
      ],
    });
  };

  const download = async () => {
    if (!group) return;
    try {
      setDownloading(true);
      await CollectiveAPI.adminDownloadAccounts(group.id, group.level);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <PaymentProofModal
        open={proof !== null}
        data={proof}
        onClose={() => setProof(null)}
        changeStatus={async (id, status, reason) => {
          await changeStatus(id, status, reason);
        }}
      />
      <LevelEditModal
        open={editingLevel && group !== null}
        subtitle={group ? `${group.school} • ${group.competition.title}` : undefined}
        currentLevel={group?.level ?? null}
        levels={group?.competition.level ?? []}
        hint="Jenjang semua siswa di rombongan ini ikut berubah. Ujian dari jenjang lama di lomba ini dilepas, lalu assign ulang ke ujian jenjang yang baru. Tidak bisa diubah kalau ada siswa yang sudah mulai mengerjakan ujian."
        onClose={() => setEditingLevel(false)}
        onConfirm={async (level) => {
          if (!group) return;
          try {
            const res = await CollectiveAPI.adminUpdateLevel(group.id, level);
            setGroup({ ...group, level: res.level });
            toast.success(
              res.removedAssignments > 0
                ? `Jenjang rombongan diubah ke ${level}. ${res.removedAssignments} ujian jenjang lama dilepas, assign ulang ke ujian ${level}.`
                : `Jenjang rombongan diubah ke ${level}`
            );
            onChanged?.();
          } catch (err) {
            toast.error(getErrorMessage(err));
            throw err;
          }
        }}
      />
      <RejectReasonModal
        open={rejectPaymentId !== null}
        subtitle={group ? `${group.registrant.name} • ${group.school}` : undefined}
        onClose={() => setRejectPaymentId(null)}
        onConfirm={async (reason) => {
          if (!rejectPaymentId) return;
          if (!(await changeStatus(rejectPaymentId, "REJECTED", reason))) throw new Error();
        }}
      />
      <div className="modal large collective-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header competition-modal-header">
          <div>
            <h2>Pendaftaran Kolektif</h2>
            <p>{group ? group.competition.title : "Memuat..."}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {loading || !group ? (
            <>
              <SkeletonLines lines={2} label="Memuat pendaftaran kolektif" />
              <TableSkeleton rows={3} columns={5} />
            </>
          ) : (
            <>
              {/* RINGKASAN */}
              <div className="collective-summary">
                <div>
                  <small>Pendaftar</small>
                  <b>{group.registrant.name}</b>
                  <span>@{group.registrant.username}</span>
                </div>
                <div>
                  <small>{terms.School}</small>
                  <b>{group.school}</b>
                </div>
                <div>
                  <small>Jenjang</small>
                  <b className="level-cell">
                    {group.level}
                    {(group.competition.level?.length ?? 0) > 1 && (
                      <button
                        type="button"
                        className="icon-action edit level-edit-btn"
                        title="Ubah jenjang rombongan"
                        aria-label="Ubah jenjang rombongan"
                        onClick={() => setEditingLevel(true)}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </b>
                </div>
                <div>
                  <small>{terms.Mentor}</small>
                  <b>{group.mentorName || "-"}</b>
                </div>
              </div>

              {/* PEMBAYARAN */}
              <section className="collective-section">
                <h3>Pembayaran</h3>
                <div className="collective-table-wrap">
                  <table className="collective-table">
                    <thead>
                      <tr>
                        <th>Jenis</th>
                        <th>Total</th>
                        <th>Bukti</th>
                        <th>Status</th>
                        <th className="actions">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.payments.map((p) => {
                        return (
                          <tr key={p.id}>
                            <td data-label="Jenis">
                              <b>
                                {p.isAddition ? `${terms.Student} tambahan` : "Pendaftaran awal"}
                              </b>
                              <div className="sub">
                                {p.studentCount} {terms.student}
                              </div>
                            </td>
                            <td data-label="Total">
                              <b>{formatRupiah(p.totalAmount)}</b>
                              <div className="sub">
                                {formatPaymentBreakdown(
                                  p.studentCount,
                                  p.unitPrice,
                                  p.discountPerStudent,
                                  terms.student
                                )}
                              </div>
                            </td>
                            <td data-label="Bukti">
                              <LoadingButton
                                className="act-btn view"
                                onClick={() => openProof(group, p)}
                              >
                                <ImageIcon size={15} />
                                Lihat Bukti
                              </LoadingButton>
                              <div className="sub">{formatDateTimeWIB(p.uploadedAt)}</div>
                            </td>
                            <td data-label="Status">
                              <PaymentStatusPill status={p.status} />
                              {p.status === "REJECTED" && p.rejectionReason && (
                                <div className="sub reject-reason-text">{p.rejectionReason}</div>
                              )}
                            </td>
                            <td data-label="Aksi" className="actions">
                              {p.status === "PENDING" ? (
                                <div className="collective-actions">
                                  <LoadingButton
                                    className="act-btn approve"
                                    loading={processing === `${p.id}:VERIFIED`}
                                    disabled={processing !== null}
                                    onClick={() => changeStatus(p.id, "VERIFIED")}
                                  >
                                    <Check size={15} />
                                    Terima
                                  </LoadingButton>
                                  <LoadingButton
                                    className="act-btn reject"
                                    loading={processing === `${p.id}:REJECTED`}
                                    disabled={processing !== null}
                                    onClick={() => setRejectPaymentId(p.id)}
                                  >
                                    <XCircle size={15} />
                                    Tolak
                                  </LoadingButton>
                                </div>
                              ) : (
                                <span className="sub">Selesai</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* SISWA */}
              <section className="collective-section">
                <div className="collective-section-head">
                  <h3>
                    {terms.Student} <span className="count">{group.students.length}</span>
                  </h3>
                  {group.students.some((s) => s.username) && (
                    <LoadingButton className="cbt-btn" loading={downloading} onClick={download}>
                      <FileSpreadsheet size={16} />
                      Unduh Akun (Excel)
                    </LoadingButton>
                  )}
                </div>
                <div className="collective-table-wrap">
                  <table className="collective-table">
                    <thead>
                      <tr>
                        <th className="no">No</th>
                        <th>Nama</th>
                        <th>Tanggal Lahir</th>
                        <th>Pembayaran</th>
                        <th>Username</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.students.map((s, i) => {
                        return (
                          <tr key={s.id}>
                            <td data-label="No" className="no">
                              {i + 1}
                            </td>
                            <td data-label="Nama">
                              <b>{s.name}</b>
                              {s.isRegistrant && <span className="self-tag">Pendaftar</span>}
                            </td>
                            <td data-label="Tanggal Lahir">{formatDate(s.birthDate)}</td>
                            <td data-label="Pembayaran">
                              <PaymentStatusPill status={s.paymentStatus} />
                            </td>
                            <td data-label="Username" className="mono">
                              {s.username ?? "-"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
