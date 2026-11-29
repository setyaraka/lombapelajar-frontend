import { ArrowLeft, FileSpreadsheet, Info, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { PageSkeleton } from "../components/Skeleton";
import LoadingButton from "../components/LoadingButton";
import ProofFileInput from "../components/ProofFileInput";
import StudentListInput from "../components/StudentListInput";
import { emptyStudent, isStudentComplete } from "../helper/student";
import {
  CollectiveAPI,
  type CollectiveGroup,
  type CollectiveStudent,
  type PaymentStatus,
  type StudentInput,
} from "../services/collective.service";
import { uploadProofFile } from "../services/payment.service";
import { getErrorMessage } from "../helper/errorHandler";
import { buildWhatsAppLink, calculateCollectiveTotal, formatRupiah } from "../helper/pricing";
import { getLevelTerms } from "../helper/levelTerms";

const PAYMENT_LABEL: Record<PaymentStatus, { text: string; className: string }> = {
  PENDING: { text: "Menunggu Verifikasi", className: "pending" },
  VERIFIED: { text: "Terverifikasi", className: "approved" },
  REJECTED: { text: "Ditolak", className: "rejected" },
};

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

// Halaman pendaftar untuk satu rombongan kolektif: status pembayaran,
// akun siswa, ubah data siswa, upload ulang bukti, dan tambah siswa.
export default function CollectiveGroupPage() {
  const { groupId } = useParams();

  const [group, setGroup] = useState<CollectiveGroup | null>(null);
  const [loading, setLoading] = useState(true);

  // Edit data siswa
  const [editing, setEditing] = useState<{ id: string; name: string; birthDate: string } | null>(
    null
  );
  const [savingStudent, setSavingStudent] = useState(false);

  // Upload ulang bukti
  const [reuploadFor, setReuploadFor] = useState<string | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploading, setReuploading] = useState(false);

  // Tambah siswa
  const [newStudents, setNewStudents] = useState<StudentInput[]>([emptyStudent()]);
  const [additionProof, setAdditionProof] = useState<File | null>(null);
  const [showAdditionErrors, setShowAdditionErrors] = useState(false);
  // Form tambah siswa disembunyikan dulu, dibuka lewat tombol "Tambah Siswa"
  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);

  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    if (!groupId) return;
    try {
      setGroup(await CollectiveAPI.getMine(groupId));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <PageSkeleton
        className="layout-page collective-page"
        label="Memuat pendaftaran kolektif"
        sections={2}
      />
    );
  }
  if (!group) return <div className="container">Pendaftaran kolektif tidak ditemukan</div>;

  // Tambah siswa boleh sebelum/sesudah ACC, asal pembayaran awal tidak ditolak
  const initialRejected = group.payments.find((p) => !p.isAddition)?.status === "REJECTED";
  const hasAccounts = group.students.some((s) => s.username);
  const terms = getLevelTerms(group.level);
  const canAddStudents = group.registrationOpen && !initialRejected;
  const additionPricing = calculateCollectiveTotal(
    {
      price: group.competition.price,
      discountEnabled: false,
      discountMinStudents: null,
      discountType: null,
      discountValue: null,
    },
    newStudents.length,
    { isAddition: true }
  );

  const confirmLink = (amount: number) =>
    buildWhatsAppLink(
      group.competition.whatsapp,
      `Halo admin, saya ${group.registrant.name} (${group.school}) sudah mengunggah bukti pembayaran pendaftaran kolektif lomba "${group.competition.title}" sebesar ${formatRupiah(amount)}. Mohon dicek, terima kasih.`
    );

  const saveStudent = async () => {
    if (!editing) return;
    if (!editing.name.trim() || !editing.birthDate) {
      toast.error("Nama dan tanggal lahir wajib diisi");
      return;
    }
    try {
      setSavingStudent(true);
      setGroup(
        await CollectiveAPI.updateStudent(editing.id, {
          name: editing.name.trim(),
          birthDate: editing.birthDate,
        })
      );
      setEditing(null);
      toast.success(`Data ${getLevelTerms(group?.level).student} diperbarui`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingStudent(false);
    }
  };

  const submitReupload = async () => {
    if (!reuploadFor || !reuploadFile) return;
    try {
      setReuploading(true);
      const fileKey = await uploadProofFile(reuploadFile);
      setGroup(await CollectiveAPI.reuploadProof(reuploadFor, fileKey));
      setReuploadFor(null);
      setReuploadFile(null);
      toast.success("Bukti pembayaran berhasil diunggah ulang");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setReuploading(false);
    }
  };

  const submitAddition = async () => {
    setShowAdditionErrors(true);
    if (!newStudents.every(isStudentComplete)) {
      toast.error(
        `Nama dan tanggal lahir semua ${getLevelTerms(group?.level).student} wajib diisi`
      );
      return;
    }
    if (!additionProof) {
      toast.error("Upload bukti pembayaran terlebih dulu");
      return;
    }
    try {
      setAdding(true);
      const fileKey = await uploadProofFile(additionProof);
      setGroup(
        await CollectiveAPI.addStudents(group.id, {
          students: newStudents.map((s) => ({ name: s.name.trim(), birthDate: s.birthDate })),
          fileKey,
        })
      );
      setNewStudents([emptyStudent()]);
      setAdditionProof(null);
      setShowAdditionErrors(false);
      setShowAddForm(false);
      toast.success(
        `${getLevelTerms(group?.level).Student} tambahan terkirim, menunggu verifikasi admin`
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  // Tutup form tambah siswa dan buang isian yang belum dikirim
  const cancelAddition = () => {
    setShowAddForm(false);
    setNewStudents([emptyStudent()]);
    setAdditionProof(null);
    setShowAdditionErrors(false);
  };

  const download = async () => {
    try {
      setDownloading(true);
      await CollectiveAPI.downloadAccounts(group.id, group.level);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  const renderStudentRow = (student: CollectiveStudent, index: number) => {
    const isEditing = editing?.id === student.id;
    const status = PAYMENT_LABEL[student.paymentStatus];
    return (
      <tr key={student.id}>
        <td data-label="No">{index + 1}</td>
        <td data-label="Nama">
          {isEditing ? (
            <input
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          ) : (
            <>
              {student.name}
              {student.isRegistrant && <span className="self-tag">Kamu</span>}
            </>
          )}
        </td>
        <td data-label="Tanggal Lahir">
          {isEditing ? (
            <input
              type="date"
              value={editing.birthDate}
              onChange={(e) => setEditing({ ...editing, birthDate: e.target.value })}
            />
          ) : (
            formatDate(student.birthDate)
          )}
        </td>
        <td data-label="Status">
          <span className={`badge ${status.className}`}>{status.text}</span>
        </td>
        <td className="mono" data-label="Username">
          {student.username ?? "-"}
        </td>
        <td className="mono" data-label="Password">
          {student.isRegistrant ? (
            <span className="form-hint">Akunmu sendiri</span>
          ) : (
            (student.initialPassword ?? "-")
          )}
        </td>
        <td className="cell-actions">
          {isEditing ? (
            <div className="row-actions">
              <LoadingButton
                className="btn approve"
                loading={savingStudent}
                loadingText="..."
                onClick={saveStudent}
              >
                Simpan
              </LoadingButton>
              <button className="btn secondary" onClick={() => setEditing(null)}>
                Batal
              </button>
            </div>
          ) : student.isRegistrant ? (
            // Data diri pendaftar diubah lewat profil akun
            <span className="form-hint">-</span>
          ) : (
            <button
              className="btn secondary"
              onClick={() =>
                setEditing({
                  id: student.id,
                  name: student.name,
                  birthDate: student.birthDate.slice(0, 10),
                })
              }
            >
              Ubah
            </button>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="layout-page collective-page">
      <Header />

      <div className="container">
        <Link className="back-link" to={`/competition/${group.competition.id}`}>
          <ArrowLeft size={16} />
          Kembali ke detail lomba
        </Link>

        <div className="card event-card">
          <div className="event-info">
            <h2>{group.competition.title}</h2>
            <div className="event-meta">
              <span className="badge">Pendaftaran Kolektif</span>
              <span>
                {group.school} • Jenjang {group.level}
                {group.mentorName ? ` • ${terms.Mentor}: ${group.mentorName}` : ""}
              </span>
            </div>
          </div>
          <div className="deadline">
            <small>Jumlah {terms.Student}</small>
            <b>{group.students.length}</b>
          </div>
        </div>

        {/* PEMBAYARAN */}
        <div className="card form-control mt-2">
          <div className="title">Pembayaran</div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Jenis</th>
                  <th>{terms.Student}</th>
                  <th>Total</th>
                  <th>Diunggah</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {group.payments.map((p) => {
                  const status = PAYMENT_LABEL[p.status];
                  const link = confirmLink(p.totalAmount);
                  return (
                    <tr key={p.id}>
                      <td data-label="Jenis">
                        {p.isAddition ? `${terms.Student} tambahan` : "Pendaftaran awal"}
                      </td>
                      <td data-label={terms.Student}>{p.studentCount}</td>
                      <td data-label="Total">
                        {formatRupiah(p.totalAmount)}
                        {p.discountPerStudent > 0 && (
                          <div className="form-hint">
                            Diskon {formatRupiah(p.discountPerStudent)} / {terms.student}
                          </div>
                        )}
                      </td>
                      <td data-label="Diunggah">{formatDate(p.uploadedAt)}</td>
                      <td data-label="Status">
                        <span className={`badge ${status.className}`}>{status.text}</span>
                        {/* Alasan dari admin supaya pendaftar tahu apa yang diperbaiki */}
                        {p.status === "REJECTED" && p.rejectionReason && (
                          <div className="reject-reason-note">
                            <b>Alasan:</b> {p.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          {p.status === "PENDING" && link && (
                            <a
                              className="btn secondary"
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Konfirmasi WA
                            </a>
                          )}
                          {p.status === "REJECTED" && group.registrationOpen && (
                            <button className="btn edit" onClick={() => setReuploadFor(p.id)}>
                              Upload Ulang Bukti
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {reuploadFor && (
            <div className="inline-panel">
              <label>Bukti pembayaran baru</label>
              <ProofFileInput file={reuploadFile} onChange={setReuploadFile} />
              <div className="row-actions">
                <button
                  className="btn secondary"
                  onClick={() => {
                    setReuploadFor(null);
                    setReuploadFile(null);
                  }}
                >
                  Batal
                </button>
                <LoadingButton
                  className="btn edit"
                  loading={reuploading}
                  disabled={!reuploadFile}
                  onClick={submitReupload}
                >
                  Kirim Ulang
                </LoadingButton>
              </div>
            </div>
          )}
        </div>

        {/* SISWA */}
        <div className="card form-control mt-2">
          <div className="section-header">
            <div className="title">Data & Akun {terms.Student}</div>
            {hasAccounts && (
              <LoadingButton className="cbt-btn" loading={downloading} onClick={download}>
                <FileSpreadsheet size={16} />
                Unduh Akun (Excel)
              </LoadingButton>
            )}
          </div>
          {!hasAccounts && (
            <p className="form-hint">
              Username & password {terms.student} muncul di sini setelah pembayaran di-ACC admin.
            </p>
          )}
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama</th>
                  <th>Tanggal Lahir</th>
                  <th>Status</th>
                  <th>Username</th>
                  <th>Password</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>{group.students.map(renderStudentRow)}</tbody>
            </table>
          </div>
        </div>

        {/* SISWA SUSULAN */}
        <div className="card form-control mt-2">
          <div className="section-header">
            <div className="title">Tambah {terms.Student}</div>
            {showAddForm && (
              <button type="button" className="cbt-btn" onClick={cancelAddition} disabled={adding}>
                Batal
              </button>
            )}
          </div>
          {!group.registrationOpen ? (
            <p className="form-hint">Pendaftaran lomba ini sudah ditutup.</p>
          ) : initialRejected ? (
            <p className="form-hint">
              Upload ulang bukti pembayaran awal dulu sebelum menambah {terms.student}.
            </p>
          ) : !showAddForm ? (
            // Ringkas dulu: info singkat + tombol untuk membuka form
            <div className="add-student-collapsed">
              <p className="form-hint">
                Ada {terms.student} yang belum terdaftar? Tambahkan ke rombongan ini, dibayar
                terpisah{" "}
                <b>
                  {formatRupiah(group.competition.price)} per {terms.student}
                </b>
                .
              </p>
              <button type="button" className="btn-create" onClick={() => setShowAddForm(true)}>
                <UserPlus size={16} />
                Tambah {terms.Student}
              </button>
            </div>
          ) : (
            <>
              <p className="form-hint">
                {terms.Student} tambahan masuk ke rombongan ini dan dibayar terpisah:{" "}
                <b>
                  {formatRupiah(group.competition.price)} per {terms.student}
                </b>
                .
              </p>
              {/* Hanya untuk lomba yang punya diskon rombongan */}
              {group.competition.discountEnabled && (
                <div className="warn-note">
                  <Info size={16} />
                  <span>
                    {terms.Student} tambahan <b>tidak mendapat diskon rombongan</b>. Diskon hanya
                    berlaku untuk {terms.student} yang didaftarkan di pembayaran awal.
                  </span>
                </div>
              )}
              <StudentListInput
                students={newStudents}
                onChange={setNewStudents}
                showErrors={showAdditionErrors}
                startNumber={group.students.length + 1}
                noun={terms.student}
              />
              <div className="price-summary">
                <div>
                  <span>Total</span>
                  <b>{formatRupiah(additionPricing.totalAmount)}</b>
                </div>
              </div>
              {(group.competition.bankName || group.competition.qris) && (
                <p className="form-hint">
                  Transfer ke{" "}
                  {group.competition.bankName
                    ? `${group.competition.bankName} ${group.competition.bankNumber} a.n ${group.competition.bankHolder}`
                    : "QRIS di halaman lomba"}
                </p>
              )}
              <label>Upload Bukti Pembayaran</label>
              <ProofFileInput file={additionProof} onChange={setAdditionProof} />
              <LoadingButton
                className="btn approve mt-2"
                loading={adding}
                disabled={!canAddStudents}
                onClick={submitAddition}
              >
                Kirim {terms.Student} Tambahan
              </LoadingButton>
            </>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
