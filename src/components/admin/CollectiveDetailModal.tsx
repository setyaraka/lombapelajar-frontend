import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import LoadingButton from "../LoadingButton";
import Loading from "../Loading";
import {
  CollectiveAPI,
  type CollectiveGroup,
  type PaymentStatus,
} from "../../services/collective.service";
import { getErrorMessage } from "../../helper/errorHandler";
import { formatRupiah } from "../../helper/pricing";

const PAYMENT_LABEL: Record<PaymentStatus, { text: string; className: string }> = {
  PENDING: { text: "Menunggu", className: "pending" },
  VERIFIED: { text: "Diterima", className: "approved" },
  REJECTED: { text: "Ditolak", className: "rejected" },
};

const formatDateTime = (date: string) => new Date(date).toLocaleString("id-ID");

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

  const changeStatus = async (paymentId: string, status: "VERIFIED" | "REJECTED") => {
    try {
      setProcessing(`${paymentId}:${status}`);
      setGroup(await CollectiveAPI.adminUpdatePaymentStatus(paymentId, status));
      toast.success(
        status === "VERIFIED" ? "Pembayaran diterima, akun siswa dibuat" : "Pembayaran ditolak"
      );
      onChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessing(null);
    }
  };

  const download = async () => {
    if (!group) return;
    try {
      setDownloading(true);
      await CollectiveAPI.adminDownloadAccounts(group.id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          Pendaftaran Kolektif
          <button className="btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {loading || !group ? (
            <Loading text="Memuat data..." />
          ) : (
            <>
              <div>
                <b>{group.competition.title}</b>
                <div className="form-hint">
                  Pendaftar: {group.registrant.name} (@{group.registrant.username}) • {group.school}{" "}
                  • Jenjang {group.level}
                  {group.mentorName ? ` • Pembimbing: ${group.mentorName}` : ""}
                </div>
              </div>

              {/* PEMBAYARAN */}
              <div>
                <b>Pembayaran</b>
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Jenis</th>
                        <th>Siswa</th>
                        <th>Total</th>
                        <th>Bukti</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.payments.map((p) => {
                        const status = PAYMENT_LABEL[p.status];
                        return (
                          <tr key={p.id}>
                            <td>{p.isAddition ? "Susulan" : "Awal"}</td>
                            <td>{p.studentCount}</td>
                            <td>
                              {formatRupiah(p.totalAmount)}
                              <div className="form-hint">
                                {p.studentCount} x{" "}
                                {formatRupiah(p.unitPrice - p.discountPerStudent)}
                                {p.discountPerStudent > 0 &&
                                  ` (diskon ${formatRupiah(p.discountPerStudent)})`}
                              </div>
                            </td>
                            <td>
                              <a
                                href={`${import.meta.env.VITE_API_URL}/files/${p.fileKey}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Lihat Bukti
                              </a>
                              <div className="form-hint">{formatDateTime(p.uploadedAt)}</div>
                            </td>
                            <td>
                              <span className={`badge ${status.className}`}>{status.text}</span>
                            </td>
                            <td>
                              {p.status === "PENDING" ? (
                                <div className="row-actions">
                                  <LoadingButton
                                    className="btn approve"
                                    loading={processing === `${p.id}:VERIFIED`}
                                    disabled={processing !== null}
                                    onClick={() => changeStatus(p.id, "VERIFIED")}
                                  >
                                    Terima
                                  </LoadingButton>
                                  <LoadingButton
                                    className="btn reject"
                                    loading={processing === `${p.id}:REJECTED`}
                                    disabled={processing !== null}
                                    onClick={() => changeStatus(p.id, "REJECTED")}
                                  >
                                    Tolak
                                  </LoadingButton>
                                </div>
                              ) : (
                                <span className="muted">Selesai</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SISWA */}
              <div>
                <div className="section-header">
                  <b>Siswa ({group.students.length})</b>
                  {group.students.some((s) => s.username) && (
                    <LoadingButton className="btn edit" loading={downloading} onClick={download}>
                      Unduh Akun (Excel)
                    </LoadingButton>
                  )}
                </div>
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>No</th>
                        <th>Nama</th>
                        <th>Tanggal Lahir</th>
                        <th>Pembayaran</th>
                        <th>Username</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.students.map((s, i) => {
                        const status = PAYMENT_LABEL[s.paymentStatus];
                        return (
                          <tr key={s.id}>
                            <td>{i + 1}</td>
                            <td>{s.name}</td>
                            <td>{new Date(s.birthDate).toLocaleDateString("id-ID")}</td>
                            <td>
                              <span className={`badge ${status.className}`}>{status.text}</span>
                            </td>
                            <td className="mono">{s.username ?? "-"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
