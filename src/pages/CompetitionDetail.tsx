import { useNavigate, useParams } from "react-router-dom";
import { getLevelTerms } from "../helper/levelTerms";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useEffect, useState } from "react";
import WhatsAppButton from "../components/WhatsAppButton";
import { getCompetition, uploadJuknis, updateAnnouncement } from "../services/competition.service";
import {
  toCompetitionDetailVM,
  type CompetitionDetailVM,
} from "../mapper/competition-detail.mapper";
import { PageSkeleton } from "../components/Skeleton";
import LoadingButton from "../components/LoadingButton";
import imageCompression from "browser-image-compression";
import { reuploadRegistrationProof, uploadCreation } from "../services/registration.service";
import { uploadProofFile } from "../services/payment.service";
import { CollectiveAPI, type CollectiveGroup } from "../services/collective.service";
import ProofFileInput from "../components/ProofFileInput";
import FileUploadField from "../components/FileUploadField";
import ImageUploadField from "../components/admin/ImageUploadField";
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileUp,
  Link2,
  Megaphone,
  Settings2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { getErrorMessage } from "../helper/errorHandler";
import toast from "react-hot-toast";
import { Helmet } from "react-helmet-async";
import { useAuth } from "../auth/useAuth";
import { ExamAPI, type ExamScheduleItem } from "../services/exam.service";
import { ExamResume } from "../components/exam/ExamResume";
import api from "../api/axios";

type ApiError = {
  response?: {
    data?: {
      message?: string;
    };
  };
};

function formatExamDate(date: string) {
  return new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatExamTime(date: string) {
  return new Date(date).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

// Ujian biasanya mulai & selesai di hari yang sama, jadi tanggalnya cukup
// ditulis sekali: "29 Agustus 2026 (pukul 16.00 - pukul 18.00)". Kalau
// beda hari (jadwal lintas hari), tetap tampilkan tanggal masing-masing.
function formatExamSchedule(startAt: string, endAt: string) {
  const startDate = formatExamDate(startAt);
  const endDate = formatExamDate(endAt);
  const startTime = formatExamTime(startAt);
  const endTime = formatExamTime(endAt);

  if (startDate === endDate) {
    return `${startDate} (${startTime} WIB - ${endTime} WIB)`;
  }
  return `${startDate} ${startTime} WIB - ${endDate} ${endTime} WIB`;
}

export default function CompetitionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [preview, setPreview] = useState(false);
  const [competition, setCompetition] = useState<CompetitionDetailVM | null>(null);
  const [imgError, setImgError] = useState(false);

  const [loading, setLoading] = useState(true);
  const [downloadJuknisLoading, setDownloadJuknisLoading] = useState(false);
  const [downloadAnnouncementLoading, setDownloadAnnouncementLoading] = useState(false);
  const [startExamLoadingId, setStartExamLoadingId] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);

  const [showJuknisModal, setShowJuknisModal] = useState(false);
  const [showCreationModal, setShowCreationModal] = useState(false);
  const [juknisFile, setJuknisFile] = useState<File | null>(null);
  const [uploadingJuknis, setUploadingJuknis] = useState(false);

  // Announcement States & Handlers
  const [showViewAnnouncementModal, setShowViewAnnouncementModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);

  const [announcementLinkInput, setAnnouncementLinkInput] = useState("");
  const [announcementFile, setAnnouncementFile] = useState<File | null>(null);
  const [announcementFilePreview, setAnnouncementFilePreview] = useState<string | null>(null);
  const [clearAnnouncementPoster, setClearAnnouncementPoster] = useState(false);
  const [uploadingAnnouncement, setUploadingAnnouncement] = useState(false);

  // Upload ulang bukti bayar (pendaftaran individu yang ditolak)
  const [showReuploadModal, setShowReuploadModal] = useState(false);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [reuploading, setReuploading] = useState(false);

  // Pendaftaran kolektif milik user ini untuk lomba ini
  const [collectiveGroups, setCollectiveGroups] = useState<CollectiveGroup[]>([]);

  const handleOpenViewAnnouncementModal = () => {
    // Kalau pengumumannya cuma PDF (tanpa link tambahan) — baik dari mode
    // "PDF Otomatis" maupun "Upload PDF" di Publish Pengumuman — modal ini
    // isinya cuma bakal berupa satu tombol "Unduh PDF Pengumuman" doang,
    // jadi langsung unduh PDF-nya daripada lewat modal yang jadi klik dua
    // kali buat hal yang sama.
    if (
      competition?.announcementPoster &&
      competition.announcementPoster.toLowerCase().endsWith(".pdf") &&
      !competition.announcementLink
    ) {
      void handleDownloadAnnouncementPdf();
      return;
    }
    setShowViewAnnouncementModal(true);
  };

  const handleStartExam = async (exam: ExamScheduleItem) => {
    if (!competition) return;

    if (!user) {
      navigate("/login");
      return;
    }

    // FINISHED tidak lagi lewat sini - tombolnya sudah diganti badge status
    // di JSX, hasil ujian dilihat lewat tombol "Lihat Pengumuman".

    try {
      setStartExamLoadingId(exam.examId);
      const data = await ExamAPI.startAttempt(competition.id, exam.examId);
      ExamResume.remember({ attemptId: data.attempt.id, competitionId: competition.id });
      navigate(`/exam/${data.attempt.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memulai ujian";
      toast.error(message);
    } finally {
      setStartExamLoadingId(null);
    }
  };

  const handleOpenAnnouncementModal = () => {
    if (competition) {
      setAnnouncementLinkInput(competition.announcementLink || "");
      setAnnouncementFile(null);
      setAnnouncementFilePreview(
        competition.announcementPoster
          ? `${import.meta.env.VITE_API_URL}/files/${competition.announcementPoster}`
          : null
      );
      setClearAnnouncementPoster(false);
    }
    setShowAnnouncementModal(true);
  };

  const selectAnnouncementFile = async (selected: File) => {
    let next = selected;
    try {
      next = await imageCompression(selected, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });
    } catch {
      // kompresi gagal: pakai file asli
    }
    setAnnouncementFile(next);
    setAnnouncementFilePreview(URL.createObjectURL(next));
    setClearAnnouncementPoster(false);
  };

  const removeAnnouncementFile = () => {
    setAnnouncementFile(null);
    setAnnouncementFilePreview(null);
    setClearAnnouncementPoster(true);
  };

  const handleSaveAnnouncement = async () => {
    if (!id) return;
    try {
      setUploadingAnnouncement(true);
      const res = await updateAnnouncement(
        id,
        announcementFile,
        announcementLinkInput,
        clearAnnouncementPoster
      );

      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              announcementPoster: res.data.announcementPoster,
              announcementLink: res.data.announcementLink,
            }
          : prev
      );

      toast.success("Pengumuman berhasil disimpan!");
      setShowAnnouncementModal(false);
    } catch {
      toast.error("Gagal menyimpan pengumuman");
    } finally {
      setUploadingAnnouncement(false);
    }
  };

  // Jenjang lomba yang belum punya rombongan kolektif milik user ini
  const remainingCollectiveLevels = competition
    ? competition.level
        .split(",")
        .map((lv) => lv.trim())
        .filter((lv) => lv && !collectiveGroups.some((g) => g.level === lv))
    : [];

  // Masih bisa daftar individu: belum punya pendaftaran individu dan belum
  // ikut sebagai peserta di salah satu rombongan kolektifnya sendiri
  const canRegisterIndividual =
    !competition?.registrationStatus &&
    !collectiveGroups.some((g) => g.students.some((s) => s.isRegistrant));

  const defaultPoster = "/default-poster.png";
  const safePoster =
    competition?.poster && !imgError
      ? `${import.meta.env.VITE_API_URL}/files/${competition.poster}`
      : defaultPoster;

  const selectCreationFile = async (selected: File) => {
    if (!selected.type.startsWith("image/")) return setFile(selected);
    try {
      setFile(
        await imageCompression(selected, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1280,
          useWebWorker: true,
        })
      );
    } catch {
      setFile(selected);
    }
  };

  const handleUploadJuknis = async () => {
    if (!juknisFile || !id) return toast.error("Pilih file dulu!");

    try {
      setUploadingJuknis(true);

      const res = await uploadJuknis(id, juknisFile);

      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              juknis: res.data.juknis,
            }
          : prev
      );

      toast.success("Upload juknis berhasil");
      setJuknisFile(null);
      setShowJuknisModal(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload gagal";
      toast.error(message);
    } finally {
      setUploadingJuknis(false);
    }
  };

  const handleDownloadJuknis = async () => {
    if (!competition?.juknis) {
      return toast.error("Juknis tidak tersedia");
    }

    try {
      setDownloadJuknisLoading(true);

      const fileUrl = `${import.meta.env.VITE_API_URL}/files/${competition.juknis}`;

      const response = await fetch(fileUrl);

      if (!response.ok) {
        throw new Error("Gagal download file");
      }

      const blob = await response.blob();

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");

      a.href = url;
      a.download = competition.juknis || "juknis.pdf";
      document.body.appendChild(a);
      a.click();

      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      toast.error("Gagal download juknis");
    } finally {
      setDownloadJuknisLoading(false);
    }
  };

  // PDF pengumuman diunduh lewat instance api (bawa token login) - link biasa
  // ke /files/* tidak mengirim header Authorization, jadi ditolak backend
  // (401) dan di demo jatuh ke halaman login.
  const handleDownloadAnnouncementPdf = async () => {
    if (!competition?.announcementPoster) return;
    try {
      setDownloadAnnouncementLoading(true);
      const res = await api.get<Blob>(`/files/${competition.announcementPoster}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Pengumuman ${competition.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err) || "Gagal mengunduh PDF pengumuman");
    } finally {
      setDownloadAnnouncementLoading(false);
    }
  };

  const handleUploadCreation = async () => {
    if (!file || !id) return toast.error("Pilih file dulu!");

    try {
      setUploading(true);

      const res = await uploadCreation(id, file);

      toast.success("Upload karya berhasil");

      setFile(null);
      setShowUploadModal(false);

      // optional: refresh data
      setCompetition((prev) =>
        prev
          ? {
              ...prev,
              creationFile: res.data.creationFile,
            }
          : prev
      );
    } catch (err: unknown) {
      const error = err as ApiError;

      const message = error.response?.data?.message || "Upload gagal";

      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        if (!id) return;
        const res = await getCompetition(id);
        setCompetition(toCompetitionDetailVM(res));
        // Ditunggu sebelum halaman tampil, supaya tombol daftar yang muncul
        // sudah memperhitungkan pendaftaran kolektif (tidak "berkedip").
        if (localStorage.getItem("token")) {
          setCollectiveGroups(await CollectiveAPI.listMine({ competitionId: id }).catch(() => []));
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  const handleReuploadProof = async () => {
    if (!competition?.registrationId || !reuploadFile) return;
    try {
      setReuploading(true);
      const fileKey = await uploadProofFile(reuploadFile);
      await reuploadRegistrationProof(competition.registrationId, fileKey);
      setCompetition({ ...competition, registrationStatus: "pending" });
      setShowReuploadModal(false);
      setReuploadFile(null);
      toast.success("Bukti pembayaran berhasil diunggah ulang");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setReuploading(false);
    }
  };

  if (loading) {
    return (
      <PageSkeleton className="competition-detail-page" label="Memuat detail lomba" sections={2} />
    );
  }
  if (!competition) return <div className="container">Lomba tidak ditemukan</div>;

  return (
    <>
      <Helmet>
        <title>{competition.title} - LombaPelajar</title>
        <meta
          name="description"
          content={
            competition.description?.slice(0, 150) ||
            `Informasi lengkap mengenai ${competition.title}. Daftar sekarang dan raih prestasimu di LombaPelajar.`
          }
        />
        <meta property="og:title" content={`${competition.title} - LombaPelajar`} />
        <meta
          property="og:description"
          content={
            competition.description?.slice(0, 150) ||
            `Informasi lengkap mengenai ${competition.title}.`
          }
        />
        {competition.poster && (
          <meta
            property="og:image"
            content={`${import.meta.env.VITE_API_URL}/files/${competition.poster}`}
          />
        )}
      </Helmet>
      {showReuploadModal && (
        <div className="modal-overlay" onClick={() => setShowReuploadModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              Upload Ulang Bukti Pembayaran
              <button className="btn-icon" onClick={() => setShowReuploadModal(false)}>
                ✕
              </button>
            </div>

            <div className="modal-body">
              <p className="label">
                Bukti pembayaran sebelumnya ditolak admin. Unggah bukti yang benar sebelum
                pendaftaran ditutup.
              </p>
              <ProofFileInput file={reuploadFile} onChange={setReuploadFile} />
            </div>

            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setShowReuploadModal(false)}>
                Batal
              </button>
              <LoadingButton
                className="btn"
                loading={reuploading}
                disabled={!reuploadFile}
                onClick={handleReuploadProof}
              >
                Kirim Ulang
              </LoadingButton>
            </div>
          </div>
        </div>
      )}
      {showUploadModal && (
        <div className="modal-overlay" onClick={() => setShowUploadModal(false)}>
          <div className="modal detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header competition-modal-header">
              <div>
                <h2>Upload Karya</h2>
                <p>{competition.title}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowUploadModal(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <FileUploadField
                id="creation-file"
                fileName={file?.name ?? null}
                fileSize={file?.size}
                accept=".pdf,.png,.jpg,.jpeg"
                extensions={["pdf", "png", "jpg", "jpeg"]}
                emptyText="Klik atau seret file karya ke sini"
                emptyHint="PDF, PNG, atau JPG. Gambar dikompres otomatis."
                onSelect={selectCreationFile}
                onRemove={() => setFile(null)}
              />
            </div>

            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setShowUploadModal(false)}>
                Batal
              </button>

              <button className="btn" onClick={handleUploadCreation} disabled={!file || uploading}>
                {uploading ? "Mengupload..." : "Upload"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showJuknisModal && (
        <div className="modal-overlay" onClick={() => setShowJuknisModal(false)}>
          <div className="modal detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header competition-modal-header">
              <div>
                <h2>Upload Juknis</h2>
                <p>{competition.title}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowJuknisModal(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <FileUploadField
                id="juknis-file"
                fileName={juknisFile?.name ?? null}
                fileSize={juknisFile?.size}
                accept=".pdf,application/pdf"
                extensions={["pdf"]}
                emptyText="Klik atau seret file juknis ke sini"
                emptyHint="Format PDF"
                onSelect={(selected) => setJuknisFile(selected)}
                onRemove={() => setJuknisFile(null)}
              />
              {competition.juknis && !juknisFile && (
                <p className="form-hint">
                  Lomba ini sudah punya juknis. File yang diupload akan menggantikan juknis lama.
                </p>
              )}
            </div>

            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setShowJuknisModal(false)}>
                Batal
              </button>

              <LoadingButton
                className="btn"
                loading={uploadingJuknis}
                onClick={handleUploadJuknis}
                disabled={!juknisFile || uploadingJuknis}
              >
                Upload
              </LoadingButton>
            </div>
          </div>
        </div>
      )}
      {showCreationModal && competition.creationFile && (
        <div className="modal-overlay" onClick={() => setShowCreationModal(false)}>
          <div className="modal large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              Karya Anda
              <button className="btn-icon" onClick={() => setShowCreationModal(false)}>
                ✕
              </button>
            </div>

            <div className="modal-body text-center">
              {competition.creationFile.toLowerCase().endsWith(".pdf") ? (
                <div className="file-preview-placeholder">
                  <div style={{ marginBottom: "15px" }}>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="120"
                      height="120"
                      viewBox="0 0 64 64"
                    >
                      <path
                        style={{ opacity: 0.2 }}
                        d="M 14.5,8 C 13.115,8 12,9.115 12,10.5 v 45 c 0,1.385 1.115,2.5 2.5,2.5 h 35 C 50.885,58 52,56.885 52,55.5 V 23 L 38.25,21.75 37,8 Z"
                      />
                      <path
                        fill="#c03630"
                        d="m14.5 7c-1.385 0-2.5 1.115-2.5 2.5v45c0 1.385 1.115 2.5 2.5 2.5h35c1.385 0 2.5-1.115 2.5-2.5v-32.5l-13.75-1.25-1.25-13.75z"
                      />
                      <path
                        style={{ opacity: 0.2 }}
                        d="m 37,8 v 12.5 c 0,1.3808 1.1193,2.5 2.5,2.5 H 52 Z"
                      />
                      <path
                        fill="#f36961"
                        d="m37 7v12.5c0 1.3808 1.1193 2.5 2.5 2.5h12.5l-15-15z"
                      />
                      <path
                        style={{ opacity: 0.2 }}
                        d="m 29.976,25.562 c -0.57658,0 -1.1158,0.28221 -1.2462,0.74801 -0.4844,1.7858 0.05775,4.5474 0.96195,7.9883 l -0.27276,0.66618 c -0.69234,1.6876 -1.5578,3.3684 -2.3188,4.8599 -3.1419,6.1475 -5.5861,9.4644 -7.2159,9.6968 l -0.0063,-0.0675 c -0.03537,-0.76682 1.3798,-2.7439 3.2978,-4.3158 0.20006,-0.1618 1.0538,-0.98776 1.0538,-0.98776 0,0 -1.1524,0.60834 -1.4112,0.76522 -2.4035,1.4346 -3.5995,2.872 -3.7945,3.8261 -0.05788,0.2834 -0.02075,0.63212 0.22969,0.7753 l 0.6145,0.30868 c 1.673,0.83744 3.7301,-1.3645 6.465,-6.1578 2.783,-0.91295 6.2554,-1.7725 9.4169,-2.2382 2.83,1.617 6.0762,2.3869 7.3235,2.0545 0.23734,-0.06275 0.487,-0.24905 0.6145,-0.42065 0.1,-0.15789 0.23979,-0.78965 0.23979,-0.78965 0,0 -0.23466,0.31934 -0.42788,0.41348 -0.7894,0.37264 -3.2816,-0.24905 -5.839,-1.5002 2.2112,-0.23535 4.0534,-0.24442 5.0379,0.07025 1.2504,0.39912 1.2514,0.80824 1.2347,0.89158 0.01687,-0.06862 0.07287,-0.34272 0.066,-0.45941 -0.02837,-0.30008 -0.12088,-0.56804 -0.34744,-0.78965 -0.46284,-0.45599 -1.6056,-0.68578 -3.1629,-0.70636 -1.1738,-0.01275 -2.5812,0.09 -4.109,0.30868 -0.70015,-0.40205 -1.439,-0.84402 -2.0244,-1.3912 -1.4846,-1.3866 -2.729,-3.3118 -3.5018,-5.47 0.05275,-0.20691 0.10325,-0.40909 0.1493,-0.61306 0.21479,-0.96589 0.36896,-4.1592 0.36896,-4.1592 0,0 -0.61168,2.399 -0.70778,2.7609 -0.06175,0.22946 -0.13858,0.47438 -0.22684,0.72934 -0.46875,-1.6474 -0.70636,-3.244 -0.70636,-4.455 0,-0.34224 0.02938,-1.0082 0.12631,-1.5348 0.04725,-0.37556 0.18325,-0.57059 0.3245,-0.66474 0.27946,0.06775 0.59229,0.49635 0.91886,1.2132 0.28044,0.61975 0.26271,1.3375 0.26271,1.7818 0,0 0.30076,-1.1 0.23115,-1.7501 -0.04237,-0.39029 -0.4137,-1.3944 -1.2031,-1.3826 h -0.06463 l -0.35174,-0.0038 z m 0.26848,9.9739 c 0.81689,1.6425 1.9435,3.2024 3.4214,4.4536 0.32946,0.27849 0.68,0.54344 1.0409,0.7925 -2.6839,0.49914 -5.5026,1.2013 -8.1219,2.2986 0.47364,-0.84136 0.98576,-1.758 1.5104,-2.7465 1.0159,-1.921 1.6315,-3.4028 2.1492,-4.7981 z"
                      />
                      <path
                        fill="#fff"
                        d="m29.976 24.562c-0.57658 0-1.1158 0.28221-1.2462 0.74801-0.4844 1.7858 0.05775 4.5474 0.96195 7.9883l-0.27276 0.66618c-0.69234 1.6876-1.5578 3.3684-2.3188 4.8599-3.1419 6.1475-5.5861 9.4644-7.2159 9.6968l-0.0063-0.0675c-0.03537-0.76682 1.3798-2.7439 3.2978-4.3158 0.20006-0.1618 1.0538-0.98776 1.0538-0.98776s-1.1524 0.60834-1.4112 0.76522c-2.4035 1.4346-3.5995 2.872-3.7945 3.8261-0.05788 0.2834-0.02075 0.63212 0.22969 0.7753l0.6145 0.30868c1.673 0.83744 3.7301-1.3645 6.465-6.1578 2.783-0.91295 6.2554-1.7725 9.4169-2.2382 2.83 1.617 6.0762 2.3869 7.3235 2.0545 0.23734-0.06275 0.487-0.24905 0.6145-0.42065 0.1-0.15789 0.23979-0.78965 0.23979-0.78965s-0.23466 0.31934-0.42788 0.41348c-0.7894 0.37264-3.2816-0.24905-5.839-1.5002 2.2112-0.23535 4.0534-0.24442 5.0379 0.07025 1.2504 0.39912 1.2514 0.80824 1.2347 0.89158 0.01687-0.06862 0.07287-0.34272 0.066-0.45941-0.02837-0.30008-0.12088-0.56804-0.34744-0.78965-0.46284-0.45599-1.6056-0.68578-3.1629-0.70636-1.1738-0.01275-2.5812 0.09-4.109 0.30868-0.70015-0.40205-1.439-0.84402-2.0244-1.3912-1.4846-1.3866-2.729-3.3118-3.5018-5.47 0.05275-0.20691 0.10325-0.40909 0.1493-0.61306 0.21479-0.96589 0.36896-4.1592 0.36896-4.1592s-0.61168 2.399-0.70778 2.7609c-0.06175 0.22946-0.13858 0.47438-0.22684 0.72934-0.46875-1.6474-0.70636-3.244-0.70636-4.455 0-0.34224 0.02938-1.0082 0.12631-1.5348 0.04725-0.37556 0.18325-0.57059 0.3245-0.66474 0.27946 0.06775 0.59229 0.49635 0.91886 1.2132 0.28044 0.61975 0.26271 1.3375 0.26271 1.7818 0 0 0.30076-1.1 0.23115-1.7501-0.04237-0.39029-0.4137-1.3944-1.2031-1.3826h-0.06463l-0.35174-0.0038zm0.26848 9.9739c0.81689 1.6425 1.9435 3.2024 3.4214 4.4536 0.32946 0.27849 0.68 0.54344 1.0409 0.7925-2.6839 0.49914-5.5026 1.2013-8.1219 2.2986 0.47364-0.84136 0.98576-1.758 1.5104-2.7465 1.0159-1.921 1.6315-3.4028 2.1492-4.7981z"
                      />
                      <path
                        style={{ opacity: 0.2, fill: "#ffffff" }}
                        d="M 14.5,7 C 13.115,7 12,8.115 12,9.5 v 1 C 12,9.115 13.115,8 14.5,8 H 37 c 0,-1 0,0 0,-1 z"
                      />
                    </svg>
                  </div>
                  {/* <p className="mb-2">File: {competition.creationFile.split("/").pop()}</p> */}
                  <a
                    href={`${import.meta.env.VITE_API_URL}/files/${competition.creationFile}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn secondary"
                    style={{ display: "inline-block" }}
                  >
                    Download / Lihat Full
                  </a>
                </div>
              ) : (
                <img
                  src={`${import.meta.env.VITE_API_URL}/files/${competition.creationFile}`}
                  alt="Karya"
                  style={{ maxWidth: "100%", borderRadius: "8px", marginBottom: "15px" }}
                />
              )}
            </div>

            <div className="modal-actions">
              <button
                className="btn secondary"
                onClick={() => {
                  setShowCreationModal(false);
                  setShowUploadModal(true);
                }}
              >
                Edit Karya
              </button>
              <button className="btn" onClick={() => setShowCreationModal(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL ATUR PENGUMUMAN (ADMIN) */}
      {showAnnouncementModal && user?.role === "ADMIN" && (
        <div className="modal-overlay" onClick={() => setShowAnnouncementModal(false)}>
          <div className="modal detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header competition-modal-header">
              <div>
                <h2>Atur Pengumuman</h2>
                <p>Isi link, poster, atau keduanya. Peserta melihatnya di halaman lomba ini.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowAnnouncementModal(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="detail-field">
                <label htmlFor="announcement-link">Link pengumuman</label>
                <div className="input-with-icon">
                  <Link2 size={18} />
                  <input
                    id="announcement-link"
                    type="url"
                    inputMode="url"
                    placeholder="https://contoh.com/pengumuman"
                    value={announcementLinkInput}
                    onChange={(e) => setAnnouncementLinkInput(e.target.value)}
                  />
                </div>
                <span className="form-hint">Opsional, mis. link Google Drive atau website.</span>
              </div>

              <div className="detail-field">
                <label htmlFor="announcement-poster">Poster pengumuman</label>
                {announcementFilePreview?.toLowerCase().endsWith(".pdf") ? (
                  // File tersimpan bisa PDF kalau diisi lewat "Publish Pengumuman" di
                  // halaman Hasil Ujian & Export (form ini sendiri hanya menerima gambar).
                  <FileUploadField
                    id="announcement-poster"
                    fileName="Pengumuman (PDF)"
                    fileHref={announcementFilePreview}
                    accept="image/png,image/jpeg"
                    extensions={["png", "jpg", "jpeg"]}
                    emptyText=""
                    onSelect={selectAnnouncementFile}
                    onRemove={removeAnnouncementFile}
                  />
                ) : (
                  <ImageUploadField
                    id="announcement-poster"
                    src={announcementFilePreview}
                    alt="Poster pengumuman"
                    emptyText="Klik atau seret gambar poster ke sini"
                    emptyHint="JPG atau PNG, dikompres otomatis"
                    onSelect={selectAnnouncementFile}
                    onRemove={removeAnnouncementFile}
                  />
                )}
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setShowAnnouncementModal(false)}>
                Batal
              </button>

              <LoadingButton
                className="btn"
                loading={uploadingAnnouncement}
                onClick={handleSaveAnnouncement}
              >
                Simpan
              </LoadingButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LIHAT PENGUMUMAN (PESERTA & ADMIN) */}
      {showViewAnnouncementModal && (
        <div className="modal-overlay" onClick={() => setShowViewAnnouncementModal(false)}>
          <div className="modal detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header competition-modal-header">
              <div>
                <h2>Pengumuman Lomba</h2>
                <p>{competition.title}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowViewAnnouncementModal(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              {!competition.announcementPoster && !competition.announcementLink ? (
                <div className="empty-state">
                  <span className="icon">
                    <Megaphone size={22} />
                  </span>
                  <b>Belum ada pengumuman</b>
                  <span>
                    Pengumuman lomba akan muncul di sini setelah dipublikasikan oleh panitia.
                  </span>
                </div>
              ) : (
                <div className="announcement-view">
                  {competition.announcementPoster &&
                    !competition.announcementPoster.toLowerCase().endsWith(".pdf") && (
                      <a
                        className="announcement-poster"
                        href={`${import.meta.env.VITE_API_URL}/files/${competition.announcementPoster}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Lihat ukuran penuh"
                      >
                        <img
                          src={`${import.meta.env.VITE_API_URL}/files/${competition.announcementPoster}`}
                          alt="Pengumuman Lomba"
                        />
                      </a>
                    )}

                  <div className="announcement-links">
                    {competition.announcementPoster?.toLowerCase().endsWith(".pdf") && (
                      // Publish Pengumuman (halaman Hasil Ujian & Export) bisa mengisi slot
                      // ini dengan PDF - <img> tidak bisa menampilkannya, jadi tampil
                      // sebagai tombol buka file.
                      <button
                        type="button"
                        className="announcement-link-btn"
                        onClick={handleDownloadAnnouncementPdf}
                        disabled={downloadAnnouncementLoading}
                      >
                        <FileDown size={18} />
                        {downloadAnnouncementLoading ? "Mengunduh..." : "Unduh PDF Pengumuman"}
                      </button>
                    )}
                    {competition.announcementLink && (
                      <a
                        href={
                          competition.announcementLink.startsWith("http")
                            ? competition.announcementLink
                            : `https://${competition.announcementLink}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="announcement-link-btn"
                      >
                        <ExternalLink size={18} />
                        Buka Link Pengumuman
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setShowViewAnnouncementModal(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {/* IMAGE PREVIEW */}
      {preview && (
        <div className="image-viewer" onClick={() => setPreview(false)}>
          <img src={safePoster} alt={competition.title} />
        </div>
      )}

      <div className="competition-detail-page">
        <Header />

        <div className="container">
          {/* HERO */}
          <div className="event-hero">
            <div className="event-left">
              <span className="badge category-badge">{competition.category.toUpperCase()}</span>
              <h1>{competition.title}</h1>

              <div className="hero-facts">
                <div>
                  <small>Jenjang</small>
                  <div className="level-chips">
                    {competition.level.split(",").map((lv) => (
                      <span key={lv.trim()}>{lv.trim().toUpperCase()}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <small>Batas pendaftaran</small>
                  <b>{competition.deadline}</b>
                </div>
                <div>
                  <small>
                    Biaya per{" "}
                    {competition.level
                      .split(",")
                      .every((lv) => getLevelTerms(lv).student === "mahasiswa")
                      ? "mahasiswa"
                      : "peserta"}
                  </small>
                  <b>{competition.price}</b>
                </div>
              </div>

              {competition.discountInfo && (
                <div className="info-note with-icon">
                  <BadgePercent size={18} />
                  <span>{competition.discountInfo}</span>
                </div>
              )}

              {competition.registrationStatus && (
                <div className="hero-status">
                  <span>Status pendaftaranmu</span>
                  <span
                    className={`status-pill ${
                      competition.registrationStatus === "verified"
                        ? "approved"
                        : competition.registrationStatus
                    }`}
                  >
                    {competition.registrationStatus === "verified"
                      ? "Terverifikasi"
                      : competition.registrationStatus === "rejected"
                        ? "Ditolak"
                        : "Menunggu Verifikasi"}
                  </span>
                </div>
              )}
              {/* Alasan dari admin supaya peserta tahu apa yang harus diperbaiki */}
              {competition.registrationStatus === "rejected" && competition.rejectionReason && (
                <div className="reject-reason-note hero-reject">
                  <b>Alasan ditolak:</b> {competition.rejectionReason}
                </div>
              )}

              {!competition.registrationOpen && (
                <div className="hero-status closed">Pendaftaran lomba ini sudah ditutup.</div>
              )}

              <div className="hero-actions">
                {/* Belum terdaftar sama sekali (individu maupun kolektif) */}
                {!competition.registrationStatus &&
                  collectiveGroups.length === 0 &&
                  competition.registrationOpen && (
                    <button
                      className="btn-create"
                      onClick={() => navigate(`/competition/${competition.id}/register`)}
                    >
                      <UserPlus size={18} />
                      Daftar Sekarang
                    </button>
                  )}
                {/* Ditolak: cukup upload ulang bukti, tidak perlu daftar ulang */}
                {competition.registrationStatus === "rejected" &&
                  competition.registrationOpen &&
                  competition.registrationId && (
                    <button className="btn-create" onClick={() => setShowReuploadModal(true)}>
                      <Upload size={18} />
                      Upload Ulang Bukti Bayar
                    </button>
                  )}
                {/* Satu rombongan per jenjang: kalau sudah punya rombongan, kelola
                    rombongan itu (tambah/ubah siswa) alih-alih membuat baru */}
                {collectiveGroups.length === 1 && (
                  <button
                    className="cbt-btn"
                    onClick={() => navigate(`/collective/${collectiveGroups[0].id}`)}
                  >
                    <Users size={16} />
                    Kelola Pendaftaran Kolektif
                  </button>
                )}
                {/* Pendaftaran tambahan setelah punya pendaftaran:
                    - individu masih bisa kalau belum jadi peserta (belum daftar
                      individu & belum ikut sebagai peserta di rombongannya)
                    - kolektif hanya untuk jenjang yang belum punya rombongan
                    Label menyesuaikan pilihan yang masih tersedia. */}
                {user &&
                  competition.registrationOpen &&
                  (competition.registrationStatus || collectiveGroups.length > 0) &&
                  (canRegisterIndividual || remainingCollectiveLevels.length > 0) && (
                    <button
                      className="cbt-btn"
                      onClick={() =>
                        navigate(
                          `/competition/${competition.id}/register${
                            canRegisterIndividual ? "" : "?type=collective"
                          }`
                        )
                      }
                    >
                      <UserPlus size={16} />
                      {canRegisterIndividual && remainingCollectiveLevels.length > 0
                        ? "Tambah Pendaftaran"
                        : canRegisterIndividual
                          ? "Daftar Individu"
                          : collectiveGroups.length > 0
                            ? "Daftar Kolektif Jenjang Lain"
                            : "Daftar Kolektif"}
                    </button>
                  )}

                {/* Disembunyikan untuk pengunjung yang belum login atau belum
                    ikut kompetisi ini (registrationStatus null di kedua kasus
                    itu — backend cuma isi status kalau userId ada DAN peserta
                    itu punya registrasi ke kompetisi ini). Admin selalu bisa
                    lihat, dipakai buat preview pengumuman yang peserta lihat. */}
                {(user?.role === "ADMIN" || competition.registrationStatus) && (
                  <button
                    className="cbt-btn"
                    onClick={handleOpenViewAnnouncementModal}
                    disabled={downloadAnnouncementLoading}
                  >
                    <Megaphone size={16} />
                    {downloadAnnouncementLoading ? "Mengunduh..." : "Lihat Pengumuman"}
                  </button>
                )}
                {/* Upload/Lihat Karya disembunyikan sementara — belum ada alur
                    penilaian/ranking karya tulis di sistem, jadi fitur upload ini
                    belum berguna untuk dipakai. Tidak dihapus, cuma tidak
                    ditampilkan dulu.
                {competition.registrationStatus === "verified" &&
                  (competition.creationFile ? (
                    <button className="btn width" onClick={() => setShowCreationModal(true)}>
                      Lihat File yang Diunggah
                    </button>
                  ) : (
                    <button className="btn width" onClick={() => setShowUploadModal(true)}>
                      Upload Karya
                    </button>
                  ))}
                */}
              </div>

              {/* Aksi khusus admin dipisah dari aksi peserta */}
              {user?.role === "ADMIN" && (
                <div className="hero-admin">
                  <span>Kelola lomba</span>
                  <div>
                    <button className="cbt-btn" onClick={handleOpenAnnouncementModal}>
                      <Settings2 size={16} />
                      Atur Pengumuman
                    </button>
                    <button className="cbt-btn" onClick={() => setShowJuknisModal(true)}>
                      <FileUp size={16} />
                      Upload Juknis
                    </button>
                  </div>
                </div>
              )}

              {collectiveGroups.length > 0 && (
                <div className="hero-collective">
                  <span className="hero-collective-title">Pendaftaran kolektif saya</span>
                  <div className="collective-list">
                    {collectiveGroups.map((g) => (
                      <a
                        key={g.id}
                        className="collective-item"
                        href={`/collective/${g.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/collective/${g.id}`);
                        }}
                      >
                        <span>
                          {g.school} • {g.level} • {g.students.length}{" "}
                          {getLevelTerms(g.level).student}
                        </span>
                        <span
                          className={`status-pill ${g.status === "verified" ? "approved" : g.status}`}
                        >
                          {g.status === "verified"
                            ? "Terverifikasi"
                            : g.status === "rejected"
                              ? "Ditolak"
                              : "Menunggu Verifikasi"}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="event-right">
              <img
                src={safePoster}
                alt={competition.title}
                onClick={() => setPreview(true)}
                onError={() => setImgError(true)}
                className="clickable-poster"
              />
            </div>
          </div>

          {/* INFO GRID */}
          <div className="info-grid">
            <div className="detail-card">
              <h3>Deskripsi</h3>
              <p style={{ whiteSpace: "pre-line" }}>{competition.description}</p>
              {competition.juknis && (
                <LoadingButton
                  onClick={handleDownloadJuknis}
                  loading={downloadJuknisLoading}
                  className="cbt-btn juknis-btn"
                >
                  <FileDown size={16} />
                  Download Juknis
                </LoadingButton>
              )}
            </div>

            <div className="detail-card">
              <h3>Persyaratan</h3>
              {competition.requirements.length > 0 ? (
                <ul className="check-list">
                  {competition.requirements.map((r, i) => (
                    <li key={i}>
                      <CheckCircle2 size={18} />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-text">Tidak ada persyaratan khusus.</p>
              )}
            </div>

            {competition.examSchedule.length > 0 && (
              // Lebar penuh (2 kolom) supaya tidak menyisakan ruang kosong di
              // sebelahnya; tiap ujian satu baris: info di kiri, tombol di kanan
              <div className="detail-card exam-schedule-card">
                <h3>Jadwal Ujian</h3>
                {competition.examSchedule.map((exam) => (
                  <div key={exam.examId} className="exam-schedule-item">
                    <div className="exam-schedule-info">
                      <div className="exam-schedule-title">
                        <b>{exam.examTitle}</b>
                        {exam.stageName && (
                          <span className="exam-schedule-stage">{exam.stageName}</span>
                        )}
                      </div>
                      <span className="exam-schedule-time">
                        <CalendarClock size={15} />
                        {formatExamSchedule(exam.startAt, exam.endAt)}
                      </span>
                    </div>

                    {exam.status === "FINISHED" ? (
                      // Hasil ujian dilihat lewat tombol "Lihat Pengumuman" yang
                      // sudah ada di halaman ini - jadi di sini cukup info status,
                      // tidak perlu tombol lagi yang menuju halaman yang sama.
                      <span className="badge exam-status finished">Ujian telah dilaksanakan</span>
                    ) : (
                      <LoadingButton
                        className="btn"
                        loading={startExamLoadingId === exam.examId}
                        disabled={
                          startExamLoadingId !== null ||
                          exam.status === "NOT_STARTED" ||
                          exam.status === "SCHEDULE_ENDED"
                        }
                        onClick={() => handleStartExam(exam)}
                      >
                        {exam.status === "IN_PROGRESS" ? "Lanjutkan Ujian" : ""}
                        {exam.status === "AVAILABLE" ? "Mulai Ujian" : ""}
                        {exam.status === "NOT_STARTED" ? "Belum Memenuhi Jadwal" : ""}
                        {exam.status === "SCHEDULE_ENDED" ? "Jadwal Ujian Berakhir" : ""}
                      </LoadingButton>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TIMELINE - disembunyikan kalau panitia belum mengisi */}
          {competition.timeline.length > 0 && (
            <div className="detail-card timeline">
              <h3>Timeline</h3>

              <div className="timeline-steps">
                {competition.timeline.map((t, i) => (
                  <div className="step" key={i}>
                    <div className="circle">{i + 1}</div>
                    <div className="step-info">
                      <b>{t.title}</b>
                      <span>{t.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <Footer />
        <WhatsAppButton phone={competition.whatsapp} />
      </div>
    </>
  );
}
