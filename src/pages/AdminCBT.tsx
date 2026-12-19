import { useState, useEffect, useCallback, useRef } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { AdminCBTAPI } from "../services/admin-cbt.service";
import { getCompetitions } from "../services/competition.service";
import Pagination from "../components/Pagination";
import RowsPerPage from "../components/RowsPerPage";
import SearchableDropdown from "../components/SearchableDropdown";
import FileUploadField from "../components/FileUploadField";
import ImageUploadField from "../components/admin/ImageUploadField";
import { useFileUrl } from "../hooks/useFileUrl";
import AuthImage from "../components/AuthImage";
import TableStateRow from "../components/TableStateRow";
import { Skeleton, SkeletonLines, TableSkeleton } from "../components/Skeleton";
import { renderFormattedText } from "../helper/format";
import { toLocalDatetimeInputValue, toLocalYMD } from "../helper/date";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { id as localeId } from "date-fns/locale";
import type {
  CBTDashboardData,
  CBTStage,
  CBTExam,
  CBTParticipant,
  CBTQuestion,
  CBTQuestionOption,
  CBTQuestionType,
  CBTMonitoringData,
  CBTResultData,
  CBTEssayAnswer,
  CBTRegisteredUser,
  PaginationMeta,
} from "../services/admin-cbt.service";
import toast from "react-hot-toast";
import {
  Play,
  Trash2,
  Edit2,
  Plus,
  Users,
  Award,
  Calendar,
  BookOpen,
  FileDown,
  Search,
  RefreshCw,
  CheckCircle2,
  Megaphone,
  ChevronDown,
  FileSpreadsheet,
  LayoutDashboard,
  Info,
  AlertTriangle,
  FileText,
  FileUp,
  Link2,
} from "lucide-react";

type SubTab =
  | "dashboard"
  | "stages"
  | "exams"
  | "participants"
  | "questions"
  | "monitoring"
  | "results";

// "29 Nov 2026, 08.00" - jadwal ujian ditampilkan dalam WIB
const formatScheduleTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
}

// Dropdown pemilih ujian yang menampilkan "Judul Ujian - Nama Lomba", dipakai
// di Monitoring Ujian & Hasil Ujian supaya ujian dengan judul yang sama dari
// lomba berbeda tetap bisa dibedakan (lihat gaya dropdown ujian di Bank Soal,
// QuestionsView, yang jadi acuan tampilan ini — versi ini tidak butuh
// pencarian server-side/paginasi karena daftar ujiannya sudah dimuat penuh
// oleh view pemanggilnya).
// Nama ujian di semua dropdown: "Judul (Jenjang) - Lomba", supaya ujian per
// jenjang dengan judul sama tetap bisa dibedakan.
const examDisplayName = (exam: CBTExam) =>
  `${exam.title}${exam.level ? ` (${exam.level})` : ""}${
    exam.competition ? ` - ${exam.competition.title}` : ""
  }`;

function ExamPickerDropdown({
  exams,
  selectedExamId,
  onSelect,
  allLabel = "Semua Ujian",
}: {
  exams: CBTExam[];
  selectedExamId: string;
  onSelect: (examId: string) => void;
  allLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const examLabel = examDisplayName;

  const selected = exams.find((exam) => exam.id === selectedExamId);
  const triggerLabel = selected ? examLabel(selected) : allLabel;

  const filtered = exams.filter((exam) =>
    examLabel(exam).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="cbt-exam-picker" style={{ position: "relative", zIndex: open ? 40 : 1 }}>
      <button
        type="button"
        className={`searchable-dropdown-trigger${open ? " open" : ""}${selected ? " active" : ""}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="text">{triggerLabel}</span>
        <ChevronDown size={16} className="chevron" />
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            width: "100%",
            minWidth: "300px",
            backgroundColor: "#fff",
            border: "1px solid #cbd5e1",
            borderRadius: "8px",
            marginTop: "4px",
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
            padding: "0.75rem",
          }}
        >
          <input
            type="text"
            placeholder="Cari ujian..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              padding: "0.5rem 0.75rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              marginBottom: "0.5rem",
              fontSize: "0.875rem",
            }}
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              maxHeight: "220px",
              overflowY: "auto",
            }}
          >
            <div
              onClick={() => {
                onSelect("");
                setOpen(false);
              }}
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "0.875rem",
                fontWeight: 600,
                backgroundColor: selectedExamId === "" ? "#f1f5f9" : "transparent",
              }}
            >
              {allLabel}
            </div>
            {filtered.map((exam) => (
              <div
                key={exam.id}
                onClick={() => {
                  onSelect(exam.id);
                  setOpen(false);
                }}
                style={{
                  padding: "0.5rem 0.75rem",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  backgroundColor: selectedExamId === exam.id ? "#f1f5f9" : "transparent",
                }}
              >
                {examLabel(exam)}
              </div>
            ))}
            {filtered.length === 0 && (
              <div
                style={{
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.875rem",
                  color: "#64748b",
                  textAlign: "center",
                }}
              >
                Tidak ditemukan ujian
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminCBT() {
  const [activeTab, setActiveTab] = useState<SubTab>("dashboard");

  return (
    <div
      className="admin-cbt-page"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "#f8fafc",
      }}
    >
      <Header />
      <main
        style={{
          flex: 1,
          padding: "2rem 1rem",
          maxWidth: "1280px",
          margin: "0 auto",
          width: "100%",
        }}
      >
        {/* Navigation Tabs */}
        <div className="cbt-tabs" role="tablist">
          {[
            { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={18} /> },
            { id: "stages", label: "Tahapan Kompetisi", icon: <Award size={18} /> },
            { id: "exams", label: "Jadwal & Ujian", icon: <Calendar size={18} /> },
            { id: "participants", label: "Manajemen Peserta", icon: <Users size={18} /> },
            { id: "questions", label: "Bank Soal", icon: <BookOpen size={18} /> },
            { id: "monitoring", label: "Monitoring Ujian", icon: <Play size={18} /> },
            { id: "results", label: "Hasil & Export", icon: <FileDown size={18} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? "active" : ""}
              onClick={() => setActiveTab(tab.id as SubTab)}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "16px",
            padding: "2rem",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05)",
          }}
        >
          {activeTab === "dashboard" && <DashboardView />}
          {activeTab === "stages" && <StagesView />}
          {activeTab === "exams" && <ExamsView />}
          {activeTab === "participants" && <ParticipantsView />}
          {activeTab === "questions" && <QuestionsView />}
          {activeTab === "monitoring" && <MonitoringView />}
          {activeTab === "results" && <ResultsView />}
        </div>
      </main>
      <Footer />
    </div>
  );
}

/* ====================================================
1. DASHBOARD VIEW
==================================================== */
function DashboardView() {
  const [data, setData] = useState<CBTDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // States for search, date filter, and pagination
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AdminCBTAPI.getDashboard({
        page,
        perPage,
        search: debouncedSearch,
        date: dateFilter,
      });
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal memuat dashboard"));
    } finally {
      setLoading(false);
    }
  }, [page, perPage, debouncedSearch, dateFilter]);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading && !data) {
    return (
      <div className="cbt-skeleton">
        <Skeleton width={200} height={26} radius={10} />
        <div className="cbt-stat-skeleton">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={76} radius={12} />
          ))}
        </div>
        <TableSkeleton rows={4} columns={4} label="Memuat statistik" />
      </div>
    );
  }
  if (!data) return <div>Data tidak tersedia.</div>;

  const cardStyle = {
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    padding: "0.85rem 1rem",
    boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1)",
    borderLeft: "4px solid #2EC4B6",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "space-between",
  };

  const listMeta = data.participantsPerExam.meta;
  const listData = data.participantsPerExam.data;

  return (
    <div>
      <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem", color: "#0f172a" }}>
        Dashboard CBT
      </h2>
      <div
        // 5 kartu ringkas dalam satu baris di desktop, turun otomatis di layar kecil
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        <div style={{ ...cardStyle, borderLeftColor: "#3b82f6" }}>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
            Total Peserta
          </span>
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#1e3a8a",
              marginTop: "0.25rem",
              lineHeight: 1.2,
            }}
          >
            {data.stats.totalParticipants}
          </span>
        </div>
        <div style={{ ...cardStyle, borderLeftColor: "#10b981" }}>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
            Ujian Aktif Saat Ini
          </span>
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#065f46",
              marginTop: "0.25rem",
              lineHeight: 1.2,
            }}
          >
            {data.stats.activeExams}
          </span>
        </div>
        <div style={{ ...cardStyle, borderLeftColor: "#f59e0b" }}>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
            Ujian Yang Akan Datang
          </span>
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#92400e",
              marginTop: "0.25rem",
              lineHeight: 1.2,
            }}
          >
            {data.stats.upcomingExams}
          </span>
        </div>
        <div style={{ ...cardStyle, borderLeftColor: "#8b5cf6" }}>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
            Sedang Mengerjakan
          </span>
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#5b21b6",
              marginTop: "0.25rem",
              lineHeight: 1.2,
            }}
          >
            {data.stats.inProgress}
          </span>
        </div>
        <div style={{ ...cardStyle, borderLeftColor: "#ec4899" }}>
          <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
            Selesai / Auto Submitted
          </span>
          <span
            style={{
              fontSize: "1.6rem",
              fontWeight: 800,
              color: "#9d174d",
              marginTop: "0.25rem",
              lineHeight: 1.2,
            }}
          >
            {data.stats.finished}
          </span>
        </div>
      </div>

      <section className="cbt-exam-stats">
        <div className="cbt-exam-stats-header">
          <div>
            <h3>Statistik Peserta per Ujian</h3>
            <p>Jumlah peserta yang di-assign ke tiap ujian.</p>
          </div>
        </div>

        {/* Filter */}
        <div className="cbt-exam-stats-toolbar">
          <div className="search-field">
            <Search size={18} />
            <input
              type="text"
              placeholder="Cari ujian atau lomba..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="date-field">
            <Calendar size={18} />
            <DatePicker
              selected={dateFilter ? new Date(`${dateFilter}T00:00:00`) : null}
              onChange={(date: Date | null) => {
                setDateFilter(date ? toLocalYMD(date) : "");
                setPage(1);
              }}
              locale={localeId}
              dateFormat="d MMMM yyyy"
              placeholderText="Semua tanggal ujian"
              isClearable
              popperPlacement="bottom-end"
            />
          </div>
          {(search || dateFilter) && (
            <button
              type="button"
              className="reset-btn"
              onClick={() => {
                setSearch("");
                setDateFilter("");
                setPage(1);
              }}
            >
              <RefreshCw size={16} />
              Reset
            </button>
          )}
        </div>

        <div className="cbt-exam-stats-table">
          <table>
            <thead>
              <tr>
                <th>Lomba</th>
                <th>Ujian</th>
                <th>Jadwal</th>
                <th className="num">Peserta</th>
              </tr>
            </thead>
            <tbody>
              {loading || listData.length === 0 ? (
                <TableStateRow
                  colSpan={4}
                  loading={loading}
                  icon={BookOpen}
                  title="Belum ada ujian"
                  description="Ujian yang dibuat di menu Ujian akan muncul di sini beserta jumlah pesertanya."
                  filtered={Boolean(debouncedSearch || dateFilter)}
                />
              ) : (
                listData.map((item) => (
                  <tr key={item.examId}>
                    <td data-label="Lomba" className="competition">
                      {item.competitionTitle}
                    </td>
                    <td data-label="Ujian">{renderFormattedText(item.title)}</td>
                    <td data-label="Jadwal">
                      <div className="schedule">
                        <span>{formatScheduleTime(item.startAt)}</span>
                        <span className="until">s/d {formatScheduleTime(item.endAt)}</span>
                      </div>
                    </td>
                    <td data-label="Peserta" className="num">
                      <span className="count-pill">
                        <Users size={14} />
                        {item.participants}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <div></div>
          {listMeta && listMeta.totalPages > 1 ? (
            <Pagination page={page} totalPages={listMeta.totalPages} onChange={setPage} />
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
      </section>
    </div>
  );
}

/* ====================================================
2. MANAJEMEN TAHAPAN VIEW
==================================================== */
function StagesView() {
  const [stages, setStages] = useState<CBTStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    description: "",
    // number | "" supaya input bisa dikosongkan saat mengetik ulang
    position: 0 as number | "",
    isActive: true,
  });

  const fetchStages = async () => {
    try {
      setLoading(true);
      const data = await AdminCBTAPI.listStages();
      setStages(data);
    } catch {
      toast.error("Gagal memuat tahapan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStages();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("Nama tahapan harus diisi");

    try {
      if (formData.id) {
        await AdminCBTAPI.updateStage(formData.id, {
          ...formData,
          position: formData.position || 0,
        });
        toast.success("Tahapan berhasil diperbarui");
      } else {
        await AdminCBTAPI.createStage({ ...formData, position: formData.position || 0 });
        toast.success("Tahapan berhasil dibuat");
      }
      setShowModal(false);
      fetchStages();
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menyimpan tahapan"));
    }
  };

  const handleEdit = (stage: CBTStage) => {
    setFormData({
      id: stage.id,
      name: stage.name,
      description: stage.description || "",
      position: stage.position,
      isActive: stage.isActive,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus tahapan ini?")) return;
    try {
      await AdminCBTAPI.deleteStage(id);
      toast.success("Tahapan berhasil dihapus");
      fetchStages();
    } catch {
      toast.error("Gagal menghapus tahapan");
    }
  };

  if (loading) return <TableSkeleton rows={4} columns={5} label="Memuat data tahapan" />;

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.5rem",
        }}
      >
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>
          Manajemen Tahapan Kompetisi
        </h2>
        <button
          className="btn-create"
          onClick={() => {
            setFormData({ id: "", name: "", description: "", position: 0, isActive: true });
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Tambah Tahapan
        </button>
      </div>

      <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <th style={{ padding: "1rem" }}>Posisi</th>
              <th style={{ padding: "1rem" }}>Nama Tahapan</th>
              <th style={{ padding: "1rem" }}>Deskripsi</th>
              <th style={{ padding: "1rem" }}>Status</th>
              <th style={{ padding: "1rem", textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {stages.length === 0 && (
              <TableStateRow
                colSpan={5}
                icon={Award}
                title="Belum ada tahapan"
                description="Buat tahapan seperti Penyisihan, Semifinal, dan Final. Ujian nanti dikelompokkan per tahapan."
              />
            )}
            {stages.map((stage) => (
              <tr key={stage.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "1rem" }}>{stage.position}</td>
                <td style={{ padding: "1rem", fontWeight: 600 }}>{stage.name}</td>
                <td style={{ padding: "1rem", color: "#64748b" }}>{stage.description || "-"}</td>
                <td style={{ padding: "1rem" }}>
                  <span
                    style={{
                      padding: "0.25rem 0.6rem",
                      borderRadius: "9999px",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      backgroundColor: stage.isActive ? "#dcfce7" : "#fee2e2",
                      color: stage.isActive ? "#15803d" : "#b91c1c",
                    }}
                  >
                    {stage.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </td>
                <td style={{ padding: "1rem", textAlign: "right" }}>
                  <button
                    onClick={() => handleEdit(stage)}
                    style={{
                      marginRight: "0.5rem",
                      border: "none",
                      backgroundColor: "transparent",
                      color: "#3b82f6",
                      cursor: "pointer",
                    }}
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(stage.id)}
                    style={{
                      border: "none",
                      backgroundColor: "transparent",
                      color: "#ef4444",
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              maxHeight: "90vh",
              overflowY: "auto",
              width: "100%",
              maxWidth: "480px",
            }}
          >
            <h3 className="cbt-modal-title">{formData.id ? "Edit" : "Tambah"} Tahapan</h3>
            <form className="cbt-form" onSubmit={handleSubmit}>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Nama Tahapan
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="cbt-input"
                  placeholder="Contoh: Penyisihan, Semifinal, Final"
                />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Deskripsi
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="cbt-input"
                  style={{ minHeight: "80px" }}
                />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Posisi Urutan
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formData.position}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                    setFormData({ ...formData, position: digits === "" ? "" : Number(digits) });
                  }}
                  className="cbt-input"
                  placeholder="0"
                />
              </div>
              <div
                style={{
                  marginBottom: "1.5rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                />
                <label htmlFor="isActive" style={{ fontWeight: 600 }}>
                  Aktif
                </label>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "0.5rem 1rem",
                    border: "none",
                    borderRadius: "8px",
                    backgroundColor: "#2EC4B6",
                    color: "#fff",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ====================================================
3. MANAJEMEN UJIAN & JADWAL VIEW
==================================================== */
function ExamsView() {
  const [exams, setExams] = useState<CBTExam[]>([]);
  const [stages, setStages] = useState<CBTStage[]>([]);
  const [competitions, setCompetitions] = useState<
    Array<{ id: string; title: string; level?: string[] }>
  >([]);
  // Jenjang lomba yang dipilih di form ujian (isi dropdown Jenjang)
  const [compLevels, setCompLevels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);

  // States for searchable paginated competition selector
  const [compSearch, setCompSearch] = useState("");
  const [compPage, setCompPage] = useState(1);
  const [compMeta, setCompMeta] = useState<PaginationMeta | null>(null);
  const [showCompDropdown, setShowCompDropdown] = useState(false);
  const [selectedCompTitle, setSelectedCompTitle] = useState("");
  const compDropdownRef = useRef<HTMLDivElement>(null);

  // Klik di luar dropdown Kompetisi (Lomba) menutupnya - sama seperti
  // SearchableDropdown. Dropdown ini tetap versi custom (bukan pakai
  // SearchableDropdown) karena daftar kompetisinya di-search & dipaginasi
  // dari server (fetchCompetitions), bukan daftar penuh yang sudah dimuat
  // di client seperti dropdown lain - SearchableDropdown cuma memfilter
  // opsi yang sudah ada di memori, jadi tidak cocok dipakai di sini tanpa
  // kehilangan pencarian/paginasi server-side-nya.
  useEffect(() => {
    if (!showCompDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (compDropdownRef.current && !compDropdownRef.current.contains(e.target as Node)) {
        setShowCompDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showCompDropdown]);

  const [debouncedCompSearch, setDebouncedCompSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [formData, setFormData] = useState({
    id: "",
    title: "",
    description: "",
    stageId: "",
    competitionId: "",
    level: "",
    startAt: "",
    // "" saat input dikosongkan (diketik ulang), divalidasi saat simpan
    durationMinutes: "" as number | "",
    status: "DRAFT" as "DRAFT" | "ACTIVE" | "INACTIVE" | "ARCHIVED",
    isActive: false,
    maxAttempts: 1,
    randomizeQuestions: true,
    randomizeOptions: true,
  });
  // Waktu mulai ujian sebelum diedit - ujian lama yang tanggalnya sudah lewat
  // tetap boleh disimpan (mis. cuma ganti deskripsi) selama waktunya tidak diubah
  const [originalStartAt, setOriginalStartAt] = useState("");

  const fetchExams = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AdminCBTAPI.listExams({ page, perPage, search: debouncedSearch });
      setExams(res.data);
      setMeta(res.meta);
    } catch {
      toast.error("Gagal memuat daftar ujian");
    } finally {
      setLoading(false);
    }
  }, [page, perPage, debouncedSearch]);

  const fetchStages = async () => {
    try {
      const data = await AdminCBTAPI.listStages();
      setStages(data);
    } catch {
      /* ignore */
    }
  };

  const fetchCompetitions = async (pageNum: number, searchStr: string) => {
    try {
      const res = await getCompetitions({ page: pageNum, perPage: 5, search: searchStr });
      setCompetitions(res.data || []);
      setCompMeta({
        page: res.page,
        perPage: res.perPage,
        total: res.total,
        totalPages: res.totalPages,
      });
    } catch {
      /* ignore */
    }
  };

  // Debounce for Exam Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);

    return () => {
      clearTimeout(handler);
    };
  }, [search]);

  // Debounce for Competition Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedCompSearch(compSearch);
      setCompPage(1);
    }, 400);

    return () => {
      clearTimeout(handler);
    };
  }, [compSearch]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  useEffect(() => {
    fetchStages();
  }, []);

  useEffect(() => {
    fetchCompetitions(compPage, debouncedCompSearch);
  }, [compPage, debouncedCompSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return toast.error("Judul ujian harus diisi");
    const [datePart, timePart] = formData.startAt.split("T");
    if (!datePart) return toast.error("Tanggal mulai harus diisi");
    if (!timePart) return toast.error("Jam mulai harus diisi");
    if (!formData.durationMinutes) return toast.error("Durasi harus diisi (minimal 1 menit)");
    if (formData.startAt !== originalStartAt && new Date(formData.startAt) < new Date())
      return toast.error("Waktu mulai ujian tidak boleh sebelum waktu sekarang");

    try {
      const payload = {
        ...formData,
        stageId: formData.stageId || null,
        competitionId: formData.competitionId || null,
        level: formData.level || null,
        durationMinutes: Number(formData.durationMinutes),
        startAt: new Date(formData.startAt).toISOString(),
      };

      if (formData.id) {
        await AdminCBTAPI.updateExam(formData.id, payload);
        toast.success("Ujian berhasil diperbarui");
      } else {
        await AdminCBTAPI.createExam(payload);
        toast.success("Ujian berhasil dibuat");
      }
      setShowModal(false);
      fetchExams();
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menyimpan ujian"));
    }
  };

  const handleEdit = (exam: CBTExam) => {
    // Format to local datetime-local input value (lihat helper/date.ts -
    // toISOString() di sini bakal ngasih jam UTC, bukan jam lokal yang
    // sebenarnya diinput admin)
    const localStartAt = exam.startAt ? toLocalDatetimeInputValue(new Date(exam.startAt)) : "";
    setOriginalStartAt(localStartAt);
    setFormData({
      id: exam.id,
      title: exam.title,
      description: exam.description || "",
      stageId: exam.stageId || "",
      competitionId: exam.competitionId || "",
      level: exam.level || "",
      startAt: localStartAt,
      durationMinutes: exam.durationMinutes,
      status: exam.status,
      isActive: exam.isActive,
      maxAttempts: exam.maxAttempts,
      randomizeQuestions: exam.randomizeQuestions,
      randomizeOptions: exam.randomizeOptions,
    });
    setSelectedCompTitle(exam.competition?.title || "");
    setCompLevels(exam.competition?.level || []);
    setCompSearch("");
    setCompPage(1);
    setShowCompDropdown(false);
    setShowModal(true);
  };

  const handleToggle = async (id: string, currentActive: boolean) => {
    try {
      await AdminCBTAPI.toggleExam(id, !currentActive);
      toast.success(`Ujian berhasil ${!currentActive ? "diaktifkan" : "dinonaktifkan"}`);
      fetchExams();
    } catch {
      toast.error("Gagal mengubah status aktif");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus ujian ini beserta seluruh relasinya?"))
      return;
    try {
      await AdminCBTAPI.deleteExam(id);
      toast.success("Ujian berhasil dihapus");
      fetchExams();
    } catch {
      toast.error("Gagal menghapus ujian");
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>
            Jadwal & Manajemen Ujian
          </h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search
              style={{
                position: "absolute",
                left: "12px",
                color: "#94a3b8",
                pointerEvents: "none",
              }}
              size={18}
            />
            <input
              type="text"
              placeholder="Cari ujian..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                padding: "0.6rem 1rem 0.6rem 2.6rem",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.9rem",
                width: "260px",
                outline: "none",
                transition: "all 0.2s ease",
              }}
            />
          </div>
          <button
            className="btn-create"
            onClick={() => {
              setFormData({
                id: "",
                title: "",
                description: "",
                stageId: "",
                competitionId: "",
                level: "",
                startAt: "",
                durationMinutes: "",
                status: "DRAFT",
                isActive: false,
                maxAttempts: 1,
                randomizeQuestions: true,
                randomizeOptions: true,
              });
              setSelectedCompTitle("");
              setCompLevels([]);
              setCompSearch("");
              setCompPage(1);
              setShowCompDropdown(false);
              setOriginalStartAt("");
              setShowModal(true);
            }}
          >
            <Plus size={16} /> Buat Ujian
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} columns={7} label="Memuat data ujian" />
      ) : (
        <>
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              overflow: "hidden",
              marginBottom: "1rem",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "1rem" }}>Nama Ujian</th>
                  <th style={{ padding: "1rem" }}>Tahap</th>
                  <th style={{ padding: "1rem" }}>Mulai</th>
                  <th style={{ padding: "1rem" }}>Durasi</th>
                  <th style={{ padding: "1rem" }}>Soal &amp; Peserta</th>
                  <th style={{ padding: "1rem" }}>Status</th>
                  <th style={{ padding: "1rem", textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {exams.length === 0 && (
                  <TableStateRow
                    colSpan={7}
                    icon={Calendar}
                    title="Belum ada ujian"
                    description="Klik “Buat Ujian” untuk menjadwalkan ujian pertama."
                    filtered={Boolean(search)}
                  />
                )}
                {exams.map((exam) => {
                  const start = new Date(exam.startAt);
                  const formattedDate = start.toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                  const formattedTime = start.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <tr
                      key={exam.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        transition: "background-color 0.2s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8fafc";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <td style={{ padding: "1rem" }}>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {renderFormattedText(exam.title)}
                        </div>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            color: "#64748b",
                            marginTop: "0.15rem",
                            maxWidth: "400px",
                            lineHeight: "1.3",
                          }}
                        >
                          {exam.description || "Tidak ada deskripsi"}
                        </div>
                        {exam.competition && (
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "#2EC4B6",
                              marginTop: "0.35rem",
                              fontWeight: 600,
                            }}
                          >
                            Kompetisi: {exam.competition.title}
                          </div>
                        )}
                        {exam.competition && (
                          <span className={`exam-level-badge${exam.level ? "" : " all"}`}>
                            {exam.level ? `Jenjang ${exam.level}` : "Semua Jenjang"}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <span
                          style={{
                            fontSize: "0.85rem",
                            fontWeight: 500,
                            color: "#475569",
                            backgroundColor: "#f1f5f9",
                            padding: "0.25rem 0.6rem",
                            borderRadius: "6px",
                          }}
                        >
                          {exam.stage?.name || "-"}
                        </span>
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <div style={{ fontWeight: 600, color: "#334155", fontSize: "0.9rem" }}>
                          {formattedDate}
                        </div>
                        <div
                          style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "0.05rem" }}
                        >
                          {formattedTime} WIB
                        </div>
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <span style={{ fontWeight: 600, color: "#334155" }}>
                          {exam.durationMinutes}
                        </span>{" "}
                        <span style={{ color: "#64748b", fontSize: "0.8rem" }}>menit</span>
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "0.25rem 0.5rem",
                            borderRadius: "6px",
                            backgroundColor: "#ecfeff",
                            fontWeight: 700,
                            color: "#0891b2",
                            fontSize: "0.85rem",
                          }}
                        >
                          {exam._count?.questions || 0} soal
                        </span>
                        {/* Ujian baru muncul di akun peserta setelah di-assign
                            (Manajemen Peserta) - beri tahu admin kalau belum */}
                        {exam._count?.assignments ? (
                          <div className="exam-assign-info">{exam._count.assignments} peserta</div>
                        ) : (
                          <div
                            className="exam-assign-info warning"
                            title="Ujian belum muncul di akun peserta mana pun. Assign peserta di tab Manajemen Peserta."
                          >
                            Belum ada peserta
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "1rem" }}>
                        <button
                          onClick={() => handleToggle(exam.id, exam.isActive)}
                          style={{
                            padding: "0.3rem 0.75rem",
                            borderRadius: "9999px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            backgroundColor: exam.isActive ? "#dcfce7" : "#fee2e2",
                            color: exam.isActive ? "#15803d" : "#b91c1c",
                            border: "1px solid",
                            borderColor: exam.isActive ? "#bbf7d0" : "#fecaca",
                            cursor: "pointer",
                            transition: "all 0.2s ease",
                            boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = "translateY(-1px)";
                            e.currentTarget.style.boxShadow = "0 2px 4px 0 rgba(0, 0, 0, 0.07)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = "translateY(0)";
                            e.currentTarget.style.boxShadow = "0 1px 2px 0 rgba(0, 0, 0, 0.05)";
                          }}
                        >
                          {exam.isActive ? "Aktif" : "Nonaktif"}
                        </button>
                      </td>
                      <td style={{ padding: "1rem", textAlign: "right" }}>
                        <button
                          onClick={() => handleEdit(exam)}
                          style={{
                            marginRight: "0.5rem",
                            border: "none",
                            backgroundColor: "transparent",
                            color: "#3b82f6",
                            cursor: "pointer",
                          }}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(exam.id)}
                          style={{
                            border: "none",
                            backgroundColor: "transparent",
                            color: "#ef4444",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div></div>

            {meta && meta.totalPages > 1 ? (
              <Pagination page={page} totalPages={meta.totalPages} onChange={setPage} />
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
        </>
      )}

      {showModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 100,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "720px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <h3 className="cbt-modal-title">{formData.id ? "Edit" : "Buat"} Ujian</h3>
            <form className="cbt-form" onSubmit={handleSubmit}>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Nama Ujian
                  <span className="required">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="cbt-input"
                  placeholder="Contoh: TKD Matematika"
                  required
                />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Deskripsi
                  <span className="optional-tag">(opsional)</span>
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="cbt-input"
                  placeholder="Keterangan singkat ujian"
                  style={{ minHeight: "60px" }}
                />
              </div>
              {/* Tahap, Lomba, Jenjang sebaris (2-3 kolom) supaya modal tidak terlalu panjang */}
              <div className="cbt-form-grid">
                <div>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Tahap Ujian
                    <span className="optional-tag">(opsional)</span>
                  </label>
                  <SearchableDropdown
                    allLabel="-- Pilih Tahapan --"
                    searchPlaceholder="Cari tahapan..."
                    value={formData.stageId}
                    onChange={(v) => setFormData({ ...formData, stageId: v })}
                    options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
                  />
                </div>
                <div ref={compDropdownRef} style={{ position: "relative" }}>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Kompetisi (Lomba)
                    <span className="optional-tag">(opsional)</span>
                  </label>
                  <div
                    onClick={() => setShowCompDropdown(!showCompDropdown)}
                    className="cbt-input cbt-select-trigger"
                  >
                    <span style={{ color: selectedCompTitle ? "#0f172a" : "#94a3b8" }}>
                      {selectedCompTitle || "-- Pilih Kompetisi --"}
                    </span>
                    <ChevronDown size={16} color="#64748b" />
                  </div>

                  {showCompDropdown && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        width: "100%",
                        backgroundColor: "#fff",
                        border: "1px solid #cbd5e1",
                        borderRadius: "8px",
                        marginTop: "4px",
                        zIndex: 1100,
                        boxShadow:
                          "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                        padding: "0.75rem",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Cari kompetisi..."
                        value={compSearch}
                        onChange={(e) => {
                          setCompSearch(e.target.value);
                          setCompPage(1);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: "100%",
                          padding: "0.5rem 0.75rem",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          marginBottom: "0.5rem",
                          fontSize: "0.875rem",
                        }}
                      />

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "2px",
                          maxHeight: "200px",
                          overflowY: "auto",
                        }}
                      >
                        <div
                          onClick={() => {
                            setFormData({ ...formData, competitionId: "", level: "" });
                            setSelectedCompTitle("");
                            setCompLevels([]);
                            setShowCompDropdown(false);
                          }}
                          style={{
                            padding: "0.5rem 0.75rem",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontSize: "0.875rem",
                            color: "#ef4444",
                            fontWeight: 500,
                            backgroundColor:
                              formData.competitionId === "" ? "#fef2f2" : "transparent",
                          }}
                        >
                          -- Kosongkan / Tanpa Kompetisi --
                        </div>
                        {competitions.map((comp) => (
                          <div
                            key={comp.id}
                            onClick={() => {
                              // Ganti lomba = jenjang lama belum tentu ada, reset
                              setFormData({
                                ...formData,
                                competitionId: comp.id,
                                level: comp.id === formData.competitionId ? formData.level : "",
                              });
                              setSelectedCompTitle(comp.title);
                              setCompLevels(comp.level || []);
                              setShowCompDropdown(false);
                            }}
                            style={{
                              padding: "0.5rem 0.75rem",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "0.875rem",
                              backgroundColor:
                                formData.competitionId === comp.id ? "#f1f5f9" : "transparent",
                            }}
                          >
                            {comp.title}
                          </div>
                        ))}
                        {competitions.length === 0 && (
                          <div
                            style={{
                              padding: "0.5rem 0.75rem",
                              fontSize: "0.875rem",
                              color: "#64748b",
                              textAlign: "center",
                            }}
                          >
                            Tidak ditemukan kompetisi
                          </div>
                        )}
                      </div>

                      {compMeta && compMeta.totalPages > 1 && (
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: "0.75rem",
                            borderTop: "1px solid #f1f5f9",
                            paddingTop: "0.5rem",
                            fontSize: "0.75rem",
                          }}
                        >
                          <button
                            type="button"
                            disabled={compPage <= 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompPage(compPage - 1);
                            }}
                            style={{
                              padding: "0.25rem 0.5rem",
                              borderRadius: "4px",
                              border: "1px solid #cbd5e1",
                              background: "#fff",
                              cursor: "pointer",
                            }}
                          >
                            Prev
                          </button>
                          <span>
                            Hal {compPage} dari {compMeta.totalPages}
                          </span>
                          <button
                            type="button"
                            disabled={compPage >= compMeta.totalPages}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompPage(compPage + 1);
                            }}
                            style={{
                              padding: "0.25rem 0.5rem",
                              borderRadius: "4px",
                              border: "1px solid #cbd5e1",
                              background: "#fff",
                              cursor: "pointer",
                            }}
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {formData.competitionId && compLevels.length > 0 && (
                  <div>
                    <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                      Jenjang
                      <span className="optional-tag">(opsional)</span>
                    </label>
                    <SearchableDropdown
                      // "" = Semua Jenjang adalah pilihan sungguhan, jangan diabu-abukan
                      className="sd-value-all"
                      allLabel="Semua Jenjang"
                      searchable={false}
                      value={formData.level}
                      onChange={(v) => setFormData({ ...formData, level: v })}
                      options={compLevels.map((level) => ({ value: level, label: level }))}
                    />
                  </div>
                )}
              </div>
              {formData.competitionId && compLevels.length > 0 && (
                <p className="form-hint-text" style={{ margin: "-0.5rem 0 1rem" }}>
                  Peserta hanya mendapat ujian sesuai jenjang pendaftarannya. Buat 1 ujian per
                  jenjang kalau soal atau jadwalnya berbeda; ranking & kelulusan dihitung per
                  jenjang.
                </p>
              )}
              <div className="cbt-form-schedule">
                <div>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Tanggal Mulai
                    <span className="required">*</span>
                  </label>
                  <div className="exam-start-date-cell">
                    <DatePicker
                      selected={
                        formData.startAt.split("T")[0]
                          ? new Date(`${formData.startAt.split("T")[0]}T00:00`)
                          : null
                      }
                      onChange={(date: Date | null) => {
                        const timePart = formData.startAt.split("T")[1] || "";
                        setFormData({
                          ...formData,
                          startAt: date ? `${toLocalYMD(date)}T${timePart}` : "",
                        });
                      }}
                      minDate={new Date()}
                      locale={localeId}
                      dateFormat="dd/MM/yyyy"
                      placeholderText="Tanggal Mulai"
                      className="datepicker-input"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Jam Mulai
                    <span className="required">*</span>
                  </label>
                  {/* Pemilih jam memakai DatePicker juga (mode jam saja) supaya
                      tampilan & placeholder-nya sama dengan Tanggal Mulai */}
                  <div className="exam-start-date-cell">
                    <DatePicker
                      selected={
                        formData.startAt.split("T")[1]
                          ? new Date(`2000-01-01T${formData.startAt.split("T")[1]}`)
                          : null
                      }
                      onChange={(date: Date | null) => {
                        const datePart = formData.startAt.split("T")[0] || toLocalYMD(new Date());
                        const time = date
                          ? `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
                          : "";
                        setFormData({ ...formData, startAt: `${datePart}T${time}` });
                      }}
                      showTimeSelect
                      showTimeSelectOnly
                      // Kalau tanggalnya hari ini, jam yang sudah lewat tidak bisa dipilih
                      {...(formData.startAt.split("T")[0] === toLocalYMD(new Date())
                        ? {
                            minTime: new Date(),
                            maxTime: new Date(new Date().setHours(23, 59, 0, 0)),
                          }
                        : {})}
                      timeIntervals={5}
                      timeCaption="Jam"
                      dateFormat="HH:mm"
                      timeFormat="HH:mm"
                      locale={localeId}
                      placeholderText="Jam Mulai"
                      className="datepicker-input"
                    />
                  </div>
                </div>
                <div className="cbt-form-duration">
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Durasi (menit)
                    <span className="required">*</span>
                  </label>
                  {/* Input teks + filter angka (bukan type="number") supaya bisa
                      dikosongkan lalu diketik ulang, tanpa angka 0 yang tidak bisa dihapus */}
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.durationMinutes}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                      setFormData({
                        ...formData,
                        durationMinutes: digits === "" ? "" : Number(digits),
                      });
                    }}
                    className="cbt-input"
                    placeholder="Contoh: 120"
                  />
                </div>
              </div>
              {/* Opsi acak & tombol aksi dalam satu baris */}
              <div className="cbt-form-footer">
                <div className="cbt-form-random">
                  <div className="cbt-form-checks">
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.randomizeQuestions}
                        onChange={(e) =>
                          setFormData({ ...formData, randomizeQuestions: e.target.checked })
                        }
                      />
                      Acak Soal
                      <span
                        className="cbt-info-tip"
                        tabIndex={0}
                        aria-label="Info Acak Soal"
                        onClick={(e) => e.preventDefault()}
                      >
                        <Info size={15} />
                        <span role="tooltip">
                          Urutan nomor soal diacak berbeda untuk tiap peserta.
                        </span>
                      </span>
                    </label>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.randomizeOptions}
                        onChange={(e) =>
                          setFormData({ ...formData, randomizeOptions: e.target.checked })
                        }
                      />
                      Acak Opsi Jawaban
                      <span
                        className="cbt-info-tip"
                        tabIndex={0}
                        aria-label="Info Acak Opsi Jawaban"
                        onClick={(e) => e.preventDefault()}
                      >
                        <Info size={15} />
                        <span role="tooltip">
                          Urutan pilihan (PG &amp; PG Kompleks) dan urutan pernyataan Benar/Salah
                          diacak berbeda untuk tiap peserta.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      padding: "0.5rem 1rem",
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      backgroundColor: "#fff",
                      cursor: "pointer",
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: "0.5rem 1rem",
                      border: "none",
                      borderRadius: "8px",
                      backgroundColor: "#2EC4B6",
                      color: "#fff",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ====================================================
4. MANAJEMEN PESERTA VIEW
==================================================== */
function ParticipantsView() {
  // Tombol Tambah Peserta & aksi Hapus Peserta di-nonaktifkan sementara
  // (permintaan admin). Set true lagi kalau mau dimunculkan.
  const SHOW_ADD_DELETE_PARTICIPANT = false;
  const [participants, setParticipants] = useState<CBTParticipant[]>([]);
  const [stages, setStages] = useState<CBTStage[]>([]);
  const [exams, setExams] = useState<CBTExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);

  // Filter tabel: Lomba, Tahap, dan status assign (sudah/belum di-assign ke
  // ujian/tahap manapun).
  const [competitionFilter, setCompetitionFilter] = useState("");
  // Jenjang pendaftaran (dicocokkan dengan lomba yang difilter, kalau ada)
  const [levelFilter, setLevelFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [assignedFilter, setAssignedFilter] = useState<"" | "true" | "false">("");
  const [selectingAll, setSelectingAll] = useState(false);
  const [allMatchingSelected, setAllMatchingSelected] = useState(false);

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    email: "",
    participantNumber: "",
    stageId: "",
    isActive: true,
  });

  const [assignData, setAssignData] = useState({
    participantIds: [] as string[],
    examIds: [] as string[],
    stageId: "",
    examId: "",
    mode: "individual" as "individual" | "stage",
    assignType: "stage_competition" as "exam" | "stage_competition",
    competitionId: "",
    sourceStageId: "",
    onlyPassed: true,
  });

  const [registeredUsers, setRegisteredUsers] = useState<CBTRegisteredUser[]>([]);
  const [selectedRegUserId, setSelectedRegUserId] = useState("");
  const [competitions, setCompetitions] = useState<Array<{ id: string; title: string }>>([]);

  const fetchParticipants = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AdminCBTAPI.listParticipants({
        page,
        perPage,
        search,
        competitionId: competitionFilter,
        level: levelFilter,
        stageId: stageFilter,
        assigned: assignedFilter,
      });
      setParticipants(res.data);
      setMeta(res.meta);
    } catch {
      toast.error("Gagal memuat peserta");
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, competitionFilter, levelFilter, stageFilter, assignedFilter]);

  const loadFilterData = async () => {
    try {
      const [stageList, examList, regUsers, compList] = await Promise.all([
        AdminCBTAPI.listStages(),
        AdminCBTAPI.listExams({ perPage: 100 }),
        AdminCBTAPI.listRegisteredUsers(),
        getCompetitions({ page: 1, perPage: 100 }),
      ]);
      setStages(stageList);
      setExams(examList.data);
      setRegisteredUsers(regUsers);
      setCompetitions(compList.data || compList);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  // "Pilih Semua" mewakili peserta sesuai filter saat itu - kalau filter
  // berubah, set lama sudah tidak relevan lagi, jadi centangnya dilepas
  // (seleksi individual yang sudah ada tetap dipertahankan, tidak ikut
  // direset - konsisten dengan alasan kenapa "Assign Ujian" tidak mereset
  // participantIds tiap dibuka, lihat komentar di tombolnya).
  useEffect(() => {
    setAllMatchingSelected(false);
  }, [competitionFilter, levelFilter, stageFilter, assignedFilter, search]);

  useEffect(() => {
    loadFilterData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("Nama harus diisi");
    if (!formData.participantNumber.trim()) return toast.error("Nomor peserta harus diisi");

    try {
      const payload = {
        ...formData,
        // Email opsional (siswa, terutama kolektif, banyak yang tidak punya
        // email - login pakai username). Kosong = tidak dikirim/tidak diubah.
        email: formData.email.trim() || undefined,
        stageId: formData.stageId || null,
      };

      if (formData.id) {
        await AdminCBTAPI.updateParticipant(formData.id, payload);
        toast.success("Peserta berhasil diperbarui");
      } else {
        await AdminCBTAPI.createParticipant(payload);
        toast.success("Peserta berhasil ditambahkan (Password = nomor peserta)");
      }
      setShowModal(false);
      setSelectedRegUserId("");
      fetchParticipants();
      loadFilterData(); // Refresh list of available registered users
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menyimpan peserta"));
    }
  };

  const handleEdit = (p: CBTParticipant) => {
    setFormData({
      id: p.id,
      name: p.name,
      email: p.email ?? "",
      participantNumber: p.participantNumber,
      stageId: p.stageId || "",
      isActive: p.isActive,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus peserta ini?")) return;
    try {
      await AdminCBTAPI.deleteParticipant(id);
      toast.success("Peserta berhasil dihapus");
      fetchParticipants();
      loadFilterData();
    } catch {
      toast.error("Gagal menghapus peserta");
    }
  };

  // Tahap tujuan assign: babak yang dipilih, atau tahap milik ujian spesifik.
  // Dipakai supaya "tahap sebelumnya" tidak bisa sama dengan tahap tujuan.
  const assignTargetStageId =
    assignData.assignType === "exam"
      ? (exams.find((exam) => exam.id === assignData.examId)?.stageId ?? "")
      : assignData.stageId;

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const payload: {
        participantIds?: string[];
        stageId?: string;
        examIds?: string[];
        examId?: string;
        competitionId?: string;
        sourceStageId?: string;
        onlyPassed?: boolean;
      } = {};

      if (assignData.assignType === "exam") {
        if (!assignData.examId) return toast.error("Ujian harus dipilih");
        payload.examId = assignData.examId;
      } else {
        if (!assignData.competitionId) return toast.error("Kompetisi/Lomba harus dipilih");
        if (!assignData.stageId) return toast.error("Babak target harus dipilih");
        payload.competitionId = assignData.competitionId;
        payload.stageId = assignData.stageId;
      }

      if (assignData.mode === "individual") {
        if (assignData.participantIds.length === 0)
          return toast.error("Pilih minimal satu peserta");
        payload.participantIds = assignData.participantIds;
      } else {
        if (!assignData.sourceStageId) return toast.error("Tahap sebelumnya harus dipilih");
        if (assignData.sourceStageId === assignTargetStageId)
          return toast.error("Tahap sebelumnya tidak boleh sama dengan babak target");
        payload.sourceStageId = assignData.sourceStageId;
        payload.onlyPassed = assignData.onlyPassed;
      }

      const res = await AdminCBTAPI.assignParticipants(payload);
      toast.success(
        res.skipped
          ? `Berhasil meng-assign ${res.assigned} peserta. ${res.skipped} dilewati karena jenjangnya tidak sesuai ujian.`
          : `Berhasil meng-assign ${res.assigned} peserta.`
      );
      setShowAssignModal(false);

      // Reset assign state
      setAssignData({
        participantIds: [],
        examIds: [],
        stageId: "",
        examId: "",
        mode: "individual",
        assignType: "stage_competition",
        competitionId: "",
        sourceStageId: "",
        onlyPassed: true,
      });

      fetchParticipants();
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal melakukan assignment"));
    }
  };

  const toggleParticipantSelection = (id: string) => {
    setAssignData((prev) => {
      const isSelected = prev.participantIds.includes(id);
      return {
        ...prev,
        participantIds: isSelected
          ? prev.participantIds.filter((pId) => pId !== id)
          : [...prev.participantIds, id],
      };
    });
    // Checkbox "Pilih Semua" cuma representasi "semua peserta sesuai filter
    // saat ini sudah kepilih" - kalau ada satu dicentang manual lagi setelah
    // itu (menambah di luar hasil filter, atau dibuka lagi setelah unselect),
    // statusnya tidak lagi akurat sebagai "semua", jadi dilepas centangnya.
    setAllMatchingSelected(false);
  };

  // "Pilih Semua" mengambil SEMUA id peserta yang cocok filter aktif
  // (lintas halaman, lewat endpoint /participants/ids yang tidak
  // dipaginasi) - bukan cuma yang tampil di halaman ini. Diklik lagi untuk
  // membatalkan seleksi.
  const handleToggleSelectAll = async () => {
    if (allMatchingSelected) {
      setAssignData((prev) => ({ ...prev, participantIds: [] }));
      setAllMatchingSelected(false);
      return;
    }
    try {
      setSelectingAll(true);
      const ids = await AdminCBTAPI.listParticipantIds({
        search,
        competitionId: competitionFilter,
        level: levelFilter,
        stageId: stageFilter,
        assigned: assignedFilter,
      });
      setAssignData((prev) => ({ ...prev, participantIds: ids }));
      setAllMatchingSelected(true);
    } catch {
      toast.error("Gagal memuat semua peserta sesuai filter");
    } finally {
      setSelectingAll(false);
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>Manajemen Peserta</h2>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <button
            className={`btn-create${assignData.participantIds.length === 0 ? " is-muted" : ""}`}
            onClick={() => {
              // Peserta yang sudah dicentang (via checkbox "Pilih" di tabel)
              // dipertahankan di sini - dulu di-reset ke [] setiap tombol ini
              // diklik, jadi centangan dari tabel selalu hilang sebelum modal
              // sempat dipakai (FACT, kode sebelumnya).
              if (assignData.participantIds.length === 0) {
                toast.error("Pilih minimal satu peserta terlebih dahulu");
                return;
              }
              setAssignData((prev) => ({
                ...prev,
                examIds: [],
                stageId: "",
                examId: "",
                mode: "individual",
                assignType: "stage_competition",
                competitionId: "",
                sourceStageId: "",
                onlyPassed: true,
              }));
              setShowAssignModal(true);
            }}
            title={
              assignData.participantIds.length === 0
                ? "Pilih minimal satu peserta di tabel terlebih dahulu"
                : undefined
            }
          >
            Assign Ujian ({assignData.participantIds.length})
          </button>
          {SHOW_ADD_DELETE_PARTICIPANT && (
            <button
              className="btn-create"
              onClick={() => {
                setFormData({
                  id: "",
                  name: "",
                  email: "",
                  participantNumber: "",
                  stageId: "",
                  isActive: true,
                });
                setShowModal(true);
              }}
            >
              <Plus size={16} /> Tambah Peserta
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "1.25rem",
        }}
      >
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          <Search
            style={{
              position: "absolute",
              left: "12px",
              color: "#94a3b8",
              pointerEvents: "none",
            }}
            size={18}
          />
          <input
            type="text"
            placeholder="Cari peserta..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: "0.6rem 1rem 0.6rem 2.6rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "0.9rem",
              width: "260px",
              outline: "none",
              transition: "all 0.2s ease",
            }}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <SearchableDropdown
            allLabel="Semua Lomba"
            searchPlaceholder="Cari lomba..."
            value={competitionFilter}
            onChange={(v) => {
              setCompetitionFilter(v);
              setPage(1);
            }}
            options={competitions.map((c) => ({ value: c.id, label: c.title }))}
          />

          <SearchableDropdown
            allLabel="Semua Jenjang"
            searchable={false}
            value={levelFilter}
            onChange={(v) => {
              setLevelFilter(v);
              setPage(1);
            }}
            options={["SD", "SMP", "SMA", "MAHASISWA"].map((lv) => ({ value: lv, label: lv }))}
          />

          <SearchableDropdown
            allLabel="Semua Tahap"
            searchPlaceholder="Cari tahap..."
            value={stageFilter}
            onChange={(v) => {
              setStageFilter(v);
              setPage(1);
            }}
            options={stages.map((s) => ({ value: s.id, label: s.name }))}
          />

          <SearchableDropdown
            allLabel="Semua Status"
            searchPlaceholder="Cari status..."
            value={assignedFilter}
            onChange={(v) => {
              setAssignedFilter(v as "" | "true" | "false");
              setPage(1);
            }}
            options={[
              { value: "true", label: "Sudah di-assign" },
              { value: "false", label: "Belum di-assign" },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} columns={8} label="Memuat data peserta" />
      ) : (
        <>
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              overflow: "hidden",
              marginBottom: "1rem",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "1rem", width: "40px" }}>
                    <input
                      type="checkbox"
                      checked={allMatchingSelected}
                      disabled={selectingAll}
                      onChange={handleToggleSelectAll}
                      title="Pilih semua peserta sesuai filter di atas (lintas halaman)"
                    />
                  </th>
                  <th style={{ padding: "1rem" }}>No. Peserta</th>
                  <th style={{ padding: "1rem" }}>Nama</th>
                  <th style={{ padding: "1rem" }}>Email</th>
                  <th style={{ padding: "1rem" }}>Lomba</th>
                  <th style={{ padding: "1rem" }}>Jenjang</th>
                  <th style={{ padding: "1rem" }}>Tahap</th>
                  <th style={{ padding: "1rem" }}>Ujian Diikuti</th>
                  <th style={{ padding: "1rem", textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {participants.length === 0 && (
                  <TableStateRow
                    colSpan={9}
                    icon={Users}
                    title="Belum ada peserta"
                    description="Peserta yang pendaftarannya sudah di-ACC akan muncul di sini untuk di-assign ke ujian."
                    filtered={Boolean(
                      search || competitionFilter || levelFilter || stageFilter || assignedFilter
                    )}
                  />
                )}
                {participants.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "1rem" }}>
                      <input
                        type="checkbox"
                        checked={assignData.participantIds.includes(p.id)}
                        onChange={() => toggleParticipantSelection(p.id)}
                      />
                    </td>
                    <td style={{ padding: "1rem", fontWeight: 600 }}>{p.participantNumber}</td>
                    <td style={{ padding: "1rem" }}>{p.name}</td>
                    <td style={{ padding: "1rem" }}>{p.email ?? "-"}</td>
                    <td style={{ padding: "1rem", color: "#64748b" }}>
                      {(() => {
                        // Participant tidak punya competitionId langsung -
                        // lomba ditelusuri lewat Registration milik User yang
                        // sama (lihat catatan di backend). Di-dedupe karena
                        // satu user secara teori bisa daftar >1 lomba.
                        const titles = Array.from(
                          new Set((p.user?.registrations ?? []).map((r) => r.competition.title))
                        );
                        return titles.length > 0 ? (
                          titles.join(", ")
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
                            Belum terdaftar di lomba manapun
                          </span>
                        );
                      })()}
                    </td>
                    <td style={{ padding: "1rem" }}>
                      {(() => {
                        // Jenjang dari pendaftaran peserta (di-dedupe), supaya
                        // admin bisa cek kecocokan jenjang sebelum assign ujian
                        const levels = Array.from(
                          new Set(
                            (p.user?.registrations ?? [])
                              .map((r) => r.level)
                              .filter((lv): lv is string => Boolean(lv))
                          )
                        );
                        return levels.length > 0 ? (
                          <div className="reg-level-list">
                            {levels.map((lv) => (
                              <span key={lv} className="reg-level-badge">
                                {lv}
                              </span>
                            ))}
                          </div>
                        ) : (
                          "-"
                        );
                      })()}
                    </td>
                    <td style={{ padding: "1rem" }}>{p.stage?.name || "-"}</td>
                    <td style={{ padding: "1rem" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                        {p.assignments?.map((a) => (
                          <span
                            key={a.id}
                            style={{
                              backgroundColor: "#f1f5f9",
                              padding: "0.2rem 0.5rem",
                              borderRadius: "4px",
                              fontSize: "0.75rem",
                            }}
                          >
                            {a.exam.title}
                            {a.exam.level ? ` (${a.exam.level})` : ""}
                          </span>
                        ))}
                        {!p.assignments?.length && (
                          <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
                            Belum ada ujian
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: "1rem", textAlign: "right" }}>
                      <button
                        onClick={() => handleEdit(p)}
                        style={{
                          marginRight: "0.5rem",
                          border: "none",
                          backgroundColor: "transparent",
                          color: "#3b82f6",
                          cursor: "pointer",
                        }}
                      >
                        <Edit2 size={16} />
                      </button>
                      {SHOW_ADD_DELETE_PARTICIPANT && (
                        <button
                          onClick={() => handleDelete(p.id)}
                          style={{
                            border: "none",
                            backgroundColor: "transparent",
                            color: "#ef4444",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div></div>

            {meta && meta.totalPages > 1 ? (
              <Pagination page={page} totalPages={meta.totalPages} onChange={setPage} />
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
        </>
      )}

      {/* Participant Add/Edit Modal */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              maxHeight: "90vh",
              overflowY: "auto",
              width: "100%",
              maxWidth: "480px",
            }}
          >
            <h3 className="cbt-modal-title">{formData.id ? "Edit" : "Tambah"} Peserta</h3>
            <form className="cbt-form" onSubmit={handleSubmit}>
              {!formData.id && (
                <div style={{ marginBottom: "1rem" }}>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Pilih Pendaftar Lomba
                  </label>
                  <SearchableDropdown
                    allLabel="-- Pilih Pendaftar (Approved) --"
                    searchPlaceholder="Cari pendaftar..."
                    value={selectedRegUserId}
                    onChange={(val) => {
                      setSelectedRegUserId(val);
                      const selected = registeredUsers.find((r) => r.id === val);
                      if (selected) {
                        const year = new Date().getFullYear();
                        const rand = Math.floor(1000 + Math.random() * 9000);
                        setFormData({
                          ...formData,
                          name: selected.user.name,
                          email: selected.user.email,
                          participantNumber: `MTS-${year}-${rand}`,
                        });
                      } else {
                        setFormData({
                          ...formData,
                          name: "",
                          email: "",
                          participantNumber: "",
                        });
                      }
                    }}
                    options={registeredUsers.map((reg) => ({
                      value: reg.id,
                      label: `${reg.user.name} (${reg.user.email}) - ${reg.competition.title}`,
                    }))}
                  />
                </div>
              )}
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Nama Lengkap
                  <span className="required">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nama lengkap peserta"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="cbt-input"
                  style={{ backgroundColor: !formData.id ? "#f1f5f9" : "#fff" }}
                  required
                  readOnly={!formData.id}
                />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Email
                  <span className="optional-tag">(opsional)</span>
                </label>
                <input
                  type="email"
                  placeholder="Contoh: nama@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="cbt-input"
                  style={{ backgroundColor: !formData.id ? "#f1f5f9" : "#fff" }}
                  readOnly={!formData.id}
                />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Nomor Peserta
                  <span className="required">*</span>
                </label>
                <input
                  type="text"
                  value={formData.participantNumber}
                  onChange={(e) => setFormData({ ...formData, participantNumber: e.target.value })}
                  className="cbt-input"
                  placeholder="Contoh: MTS-2026-001"
                  required
                />
              </div>
              <div style={{ marginBottom: "1.5rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Tahapan
                  <span className="optional-tag">(opsional)</span>
                </label>
                <SearchableDropdown
                  allLabel="-- Pilih Tahapan --"
                  searchPlaceholder="Cari tahapan..."
                  value={formData.stageId}
                  onChange={(v) => setFormData({ ...formData, stageId: v })}
                  options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setSelectedRegUserId("");
                  }}
                  style={{
                    padding: "0.5rem 1rem",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "0.5rem 1rem",
                    border: "none",
                    borderRadius: "8px",
                    backgroundColor: "#2EC4B6",
                    color: "#fff",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Exam Modal */}
      {showAssignModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              maxHeight: "90vh",
              overflowY: "auto",
              width: "100%",
              maxWidth: "560px",
            }}
          >
            <h3 className="cbt-modal-title">Assign Peserta ke Ujian</h3>
            <form className="cbt-form" onSubmit={handleAssign}>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Tipe Target
                </label>
                <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="assignType"
                      checked={assignData.assignType === "stage_competition"}
                      onChange={() =>
                        setAssignData({ ...assignData, assignType: "stage_competition" })
                      }
                    />
                    Babak & Lomba (Rekomendasi)
                  </label>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="assignType"
                      checked={assignData.assignType === "exam"}
                      onChange={() => setAssignData({ ...assignData, assignType: "exam" })}
                    />
                    Ujian Spesifik
                  </label>
                </div>
              </div>

              {assignData.assignType === "exam" ? (
                <div style={{ marginBottom: "1rem" }}>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Pilih Ujian Target
                  </label>
                  <SearchableDropdown
                    placeholder="Pilih ujian"
                    searchPlaceholder="Cari ujian..."
                    value={assignData.examId}
                    onChange={(v) => setAssignData({ ...assignData, examId: v })}
                    // Judul ujian bisa sama di beberapa lomba/jenjang, jadi lomba &
                    // tahapnya ditampilkan sebagai keterangan tiap pilihan
                    options={exams.map((exam) => ({
                      value: exam.id,
                      label: `${exam.title}${exam.level ? ` (${exam.level})` : ""}`,
                      hint: [
                        exam.competition ? `Lomba: ${exam.competition.title}` : "Tanpa lomba",
                        exam.stage ? `Tahap: ${exam.stage.name}` : "Tanpa tahap",
                      ].join(" · "),
                    }))}
                  />
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: "1rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                      Pilih Lomba (Kompetisi) Target
                    </label>
                    <SearchableDropdown
                      allLabel="-- Pilih Lomba --"
                      searchPlaceholder="Cari lomba..."
                      value={assignData.competitionId}
                      onChange={(v) => setAssignData({ ...assignData, competitionId: v })}
                      options={competitions.map((comp) => ({ value: comp.id, label: comp.title }))}
                    />
                  </div>
                  <div style={{ marginBottom: "1rem" }}>
                    <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                      Pilih Babak (Stage) Target
                    </label>
                    <SearchableDropdown
                      allLabel="-- Pilih Babak --"
                      searchPlaceholder="Cari babak..."
                      value={assignData.stageId}
                      onChange={(v) => setAssignData({ ...assignData, stageId: v })}
                      options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
                    />
                  </div>
                </>
              )}

              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Metode Assignment
                </label>
                <div style={{ display: "flex", gap: "1rem" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="assignMode"
                      checked={assignData.mode === "individual"}
                      onChange={() => setAssignData({ ...assignData, mode: "individual" })}
                    />
                    Peserta yang dicentang ({assignData.participantIds.length})
                  </label>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="assignMode"
                      checked={assignData.mode === "stage"}
                      onChange={() => setAssignData({ ...assignData, mode: "stage" })}
                    />
                    Lanjutkan dari tahap sebelumnya
                  </label>
                </div>
                <p className="form-hint-text">
                  {assignData.mode === "individual"
                    ? "Hanya peserta yang kamu centang di tabel. Pakai ini untuk assign pertama kali (mis. ke babak TKD)."
                    : "Untuk memindahkan peserta yang sudah ikut tahap sebelumnya ke babak target (mis. dari TKD ke Semifinal)."}
                </p>
              </div>

              {assignData.mode === "stage" && (
                <div style={{ marginBottom: "1.5rem" }}>
                  <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Tahap Sebelumnya
                  </label>
                  <SearchableDropdown
                    placeholder="Pilih tahap sebelumnya"
                    value={assignData.sourceStageId}
                    onChange={(v) => setAssignData({ ...assignData, sourceStageId: v })}
                    // Tahap tujuan tidak ditampilkan (tidak masuk akal pindah ke tahap yang sama)
                    options={stages
                      .filter((stage) => stage.id !== assignTargetStageId)
                      .map((stage) => ({ value: stage.id, label: stage.name }))}
                  />
                  <label className="assign-only-passed">
                    <input
                      type="checkbox"
                      checked={assignData.onlyPassed}
                      onChange={(e) =>
                        setAssignData({ ...assignData, onlyPassed: e.target.checked })
                      }
                    />
                    Hanya peserta yang Lulus di tahap sebelumnya
                  </label>
                  <p className="form-hint-text">
                    Status Lulus berasal dari ranking & cutoff di Hasil Ujian, jadi pastikan ranking
                    tahap sebelumnya sudah dihitung.
                  </p>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.75rem",
                  marginTop: "2rem",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "0.5rem 1rem",
                    border: "none",
                    borderRadius: "8px",
                    backgroundColor: "#2EC4B6",
                    color: "#fff",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Assign Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ====================================================
5. MANAJEMEN BANK SOAL VIEW
==================================================== */
// Jenis soal di Bank Soal. Pilihan ganda (biasa & kompleks) memakai 3-5 opsi
// (A-E); isian singkat memakai 1-5 jawaban benar; esai dinilai manual.
const QUESTION_TYPES: {
  value: CBTQuestionType;
  label: string;
  hint: string;
  points: number;
  bg: string;
  color: string;
}[] = [
  {
    value: "SINGLE_CHOICE",
    label: "Pilihan Ganda",
    hint: "1 jawaban benar",
    points: 3,
    bg: "#e0f2fe",
    color: "#0369a1",
  },
  {
    value: "MULTIPLE_CHOICE",
    label: "PG Kompleks",
    hint: "Lebih dari 1 jawaban benar",
    points: 3,
    bg: "#ede9fe",
    color: "#6d28d9",
  },
  {
    value: "SHORT_ANSWER",
    label: "Isian Singkat",
    hint: "Dinilai otomatis",
    points: 3,
    bg: "#dcfce7",
    color: "#15803d",
  },
  {
    value: "ESSAY",
    label: "Esai",
    hint: "Dinilai manual admin",
    points: 5,
    bg: "#fef3c7",
    color: "#b45309",
  },
  {
    value: "TRUE_FALSE",
    label: "Benar/Salah",
    hint: "Tabel beberapa pernyataan",
    points: 3,
    bg: "#fce7f3",
    color: "#be185d",
  },
];

const questionTypeInfo = (type: string) =>
  QUESTION_TYPES.find((t) => t.value === type) ?? QUESTION_TYPES[0];

const isChoiceType = (type: string) => type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE";

const MIN_CHOICE_OPTIONS = 3;
const MAX_CHOICE_OPTIONS = 5;
const MAX_SHORT_ANSWERS = 5;
// Teks soal Benar/Salah kalau admin tidak mengisi instruksi/bacaan sendiri
const DEFAULT_TF_INSTRUCTION = "Tentukan apakah pernyataan berikut Benar atau Salah.";
const MIN_TF_STATEMENTS = 2;
const MAX_TF_STATEMENTS = 10;

// Penjelasan cara penilaian per jenis soal (ditampilkan di samping Bobot Nilai)
const scoreRuleText = (type: CBTQuestionType, points: number) => {
  switch (type) {
    case "SINGLE_CHOICE":
      return `Jawaban benar dapat ${points} poin, jawaban salah atau kosong 0 poin.`;
    case "MULTIPLE_CHOICE":
      return `Semua jawaban benar dipilih (tanpa jawaban salah) dapat ${points} poin. Kalau ada yang kurang atau salah pilih, 0 poin.`;
    case "SHORT_ANSWER":
      return `Cocok dengan salah satu jawaban yang diterima dapat ${points} poin, selain itu 0 poin. Bisa dikoreksi manual di Hasil Ujian.`;
    case "ESSAY":
      return `Dinilai manual oleh admin di Hasil Ujian, 0 sampai ${points} poin.`;
    case "TRUE_FALSE":
      return `Semua pernyataan dijawab benar dapat ${points} poin. Kalau ada satu saja yang salah atau tidak dijawab, 0 poin.`;
    default:
      return "";
  }
};

// Isi awal opsi saat membuat soal / mengganti jenis soal
const defaultOptionsFor = (type: CBTQuestionType): CBTQuestionOption[] => {
  if (type === "ESSAY") return [];
  if (type === "SHORT_ANSWER") return [{ text: "", isCorrect: true, position: 0 }];
  // Benar/Salah: isCorrect = kunci pernyataan (true = Benar)
  if (type === "TRUE_FALSE")
    return Array.from({ length: 3 }, (_, position) => ({ text: "", isCorrect: true, position }));
  return Array.from({ length: 4 }, (_, position) => ({ text: "", isCorrect: false, position }));
};

function QuestionsView() {
  const [exams, setExams] = useState<CBTExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [questions, setQuestions] = useState<CBTQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  // Daftar ujian pertama kali dimuat (ujian pertama lalu dipilih otomatis)
  const [examsLoading, setExamsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // States for searchable paginated exam selector in Bank Soal
  const [examSearch, setExamSearch] = useState("");
  const [debouncedExamSearch, setDebouncedExamSearch] = useState("");
  const [examPage, setExamPage] = useState(1);
  const [examMeta, setExamMeta] = useState<PaginationMeta | null>(null);
  const [showExamDropdown, setShowExamDropdown] = useState(false);
  const [selectedExamTitle, setSelectedExamTitle] = useState("");

  const [formData, setFormData] = useState({
    id: "",
    text: "",
    type: "SINGLE_CHOICE" as CBTQuestionType,
    // number | "" supaya input bisa dikosongkan saat mengetik ulang
    points: 3 as number | "",
    position: 0,
    // Gambar soal (opsional): key file yang sudah diunggah, null = tanpa gambar
    imageKey: null as string | null,
    options: [
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
      { text: "", isCorrect: false },
    ] as CBTQuestionOption[],
  });
  const questionImageUrl = useFileUrl(formData.imageKey);

  const fetchExams = async (pageNum: number, searchStr: string) => {
    try {
      // sortBy: "updatedAt" - picker Bank Soal ini mau ujian yang baru
      // saja diedit muncul di paling atas (beda dari tabel Jadwal & Ujian
      // yang tetap default urut startAt, lihat listExams di backend).
      const res = await AdminCBTAPI.listExams({
        page: pageNum,
        perPage: 5,
        search: searchStr,
        sortBy: "updatedAt",
      });
      setExams(res.data);
      setExamMeta(res.meta);
      if (res.data.length > 0) {
        if (!selectedExamId) {
          setSelectedExamId(res.data[0].id);
          setSelectedExamTitle(examDisplayName(res.data[0]));
        } else {
          const current = res.data.find((e) => e.id === selectedExamId);
          if (current) {
            setSelectedExamTitle(examDisplayName(current));
          }
        }
      }
    } catch {
      /* ignore */
    } finally {
      setExamsLoading(false);
    }
  };

  const fetchQuestions = async (examId: string) => {
    if (!examId) return;
    try {
      setLoading(true);
      const data = await AdminCBTAPI.listQuestions(examId);
      setQuestions(data);
    } catch {
      toast.error("Gagal memuat soal");
    } finally {
      setLoading(false);
    }
  };

  // Debounce for Exam Selection Search in Bank Soal
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedExamSearch(examSearch);
      setExamPage(1);
    }, 400);

    return () => clearTimeout(handler);
  }, [examSearch]);

  useEffect(() => {
    // fetchExams also closes over selectedExamId (to keep the title in sync),
    // but it must NOT be a dep here: this effect should only re-run when the
    // page/search changes, exactly as before.
    fetchExams(examPage, debouncedExamSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examPage, debouncedExamSearch]);

  useEffect(() => {
    if (selectedExamId) {
      fetchQuestions(selectedExamId);
    }
  }, [selectedExamId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isTrueFalse = formData.type === "TRUE_FALSE";
    // Benar/Salah: instruksi opsional, diisi teks baku kalau dikosongkan
    const questionText = formData.text.trim() || (isTrueFalse ? DEFAULT_TF_INSTRUCTION : "");
    if (!questionText) return toast.error("Pertanyaan harus diisi");
    if (formData.points === "" || formData.points < 1 || formData.points > 10)
      return toast.error("Bobot nilai harus antara 1 - 10 poin");

    const filled = formData.options.filter((o) => o.text.trim());
    if (isChoiceType(formData.type)) {
      if (filled.length < MIN_CHOICE_OPTIONS)
        return toast.error(`Isi minimal ${MIN_CHOICE_OPTIONS} opsi jawaban`);
      const correctCount = filled.filter((o) => o.isCorrect).length;
      if (formData.type === "SINGLE_CHOICE" && correctCount !== 1)
        return toast.error("Tentukan 1 opsi sebagai jawaban benar");
      if (formData.type === "MULTIPLE_CHOICE" && correctCount < 2)
        return toast.error("PG kompleks butuh minimal 2 jawaban benar");
    }
    if (formData.type === "SHORT_ANSWER" && filled.length === 0) {
      return toast.error("Isi minimal 1 jawaban benar untuk isian singkat");
    }
    if (formData.type === "TRUE_FALSE" && filled.length < MIN_TF_STATEMENTS) {
      return toast.error(`Isi minimal ${MIN_TF_STATEMENTS} pernyataan`);
    }

    try {
      // Isian singkat: semua isian = jawaban yang diterima (isCorrect true).
      // Esai: tanpa opsi, dinilai manual di Hasil Ujian.
      const options =
        formData.type === "ESSAY"
          ? []
          : filled.map((o, position) => ({
              text: o.text.trim(),
              isCorrect: formData.type === "SHORT_ANSWER" ? true : o.isCorrect,
              position,
            }));

      const payload = {
        examId: selectedExamId,
        text: questionText,
        type: formData.type,
        points: formData.points,
        position: formData.position,
        imageKey: formData.imageKey,
        options,
      };

      if (formData.id) {
        await AdminCBTAPI.updateQuestion(formData.id, payload);
        toast.success("Soal berhasil diperbarui");
      } else {
        await AdminCBTAPI.createQuestion(payload);
        toast.success("Soal berhasil ditambahkan");
      }
      setShowModal(false);
      fetchQuestions(selectedExamId);
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menyimpan soal"));
    }
  };

  const handleEdit = (q: CBTQuestion) => {
    // Pilihan ganda: tampilkan minimal 3 baris opsi supaya bisa langsung dilengkapi
    const filledOptions = [...q.options];
    if (isChoiceType(q.type)) {
      while (filledOptions.length < MIN_CHOICE_OPTIONS) {
        filledOptions.push({ text: "", isCorrect: false, position: filledOptions.length });
      }
    } else if (q.type === "SHORT_ANSWER" && filledOptions.length === 0) {
      filledOptions.push({ text: "", isCorrect: true, position: 0 });
    } else if (q.type === "TRUE_FALSE") {
      while (filledOptions.length < MIN_TF_STATEMENTS) {
        filledOptions.push({ text: "", isCorrect: true, position: filledOptions.length });
      }
    }

    setFormData({
      id: q.id,
      text: q.text,
      type: q.type,
      points: q.points,
      position: q.position,
      imageKey: q.imageKey ?? null,
      options: filledOptions,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus soal ini?")) return;
    try {
      await AdminCBTAPI.deleteQuestion(id);
      toast.success("Soal berhasil dihapus");
      fetchQuestions(selectedExamId);
    } catch {
      toast.error("Gagal menghapus soal");
    }
  };

  const updateOptionText = (index: number, text: string) => {
    const updated = [...formData.options];
    updated[index].text = text;
    setFormData({ ...formData, options: updated });
  };

  // PG biasa: radio (satu kunci); PG kompleks: checkbox (bisa beberapa kunci)
  const setOptionCorrect = (index: number) => {
    const updated = formData.options.map((opt, i) =>
      formData.type === "MULTIPLE_CHOICE"
        ? i === index
          ? { ...opt, isCorrect: !opt.isCorrect }
          : opt
        : { ...opt, isCorrect: i === index }
    );
    setFormData({ ...formData, options: updated });
  };

  // Benar/Salah: kunci tiap pernyataan dipilih sendiri-sendiri
  const setStatementKey = (index: number, isCorrect: boolean) => {
    const updated = formData.options.map((opt, i) => (i === index ? { ...opt, isCorrect } : opt));
    setFormData({ ...formData, options: updated });
  };

  const addOption = () => {
    setFormData({
      ...formData,
      options: [
        ...formData.options,
        {
          text: "",
          isCorrect: formData.type === "SHORT_ANSWER" || formData.type === "TRUE_FALSE",
          position: formData.options.length,
        },
      ],
    });
  };

  const removeOption = (index: number) => {
    setFormData({
      ...formData,
      options: formData.options
        .filter((_, i) => i !== index)
        .map((opt, position) => ({ ...opt, position })),
    });
  };

  // Ganti jenis soal: opsi disesuaikan. PG <-> PG kompleks tetap memakai opsi
  // yang sudah diketik (kunci PG biasa dipangkas jadi satu).
  const changeType = (type: CBTQuestionType) => {
    if (type === formData.type) return;
    let options = defaultOptionsFor(type);
    if (isChoiceType(type) && isChoiceType(formData.type)) {
      let kept = false;
      options = formData.options.map((opt) => {
        if (type === "SINGLE_CHOICE" && opt.isCorrect) {
          if (kept) return { ...opt, isCorrect: false };
          kept = true;
        }
        return opt;
      });
    }
    setFormData({ ...formData, type, points: questionTypeInfo(type).points, options });
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>Bank Soal</h2>
          <div
            className="cbt-exam-picker"
            style={{ position: "relative", zIndex: showExamDropdown ? 40 : 1 }}
          >
            <button
              type="button"
              className={`searchable-dropdown-trigger${showExamDropdown ? " open" : ""}${selectedExamTitle ? " active" : ""}`}
              aria-expanded={showExamDropdown}
              onClick={() => setShowExamDropdown(!showExamDropdown)}
            >
              <span className="text">{selectedExamTitle || "Pilih ujian"}</span>
              <ChevronDown size={16} className="chevron" />
            </button>

            {showExamDropdown && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  width: "100%",
                  minWidth: "300px",
                  backgroundColor: "#fff",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  marginTop: "4px",
                  boxShadow:
                    "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                  padding: "0.75rem",
                }}
              >
                <input
                  type="text"
                  placeholder="Cari ujian..."
                  value={examSearch}
                  onChange={(e) => {
                    setExamSearch(e.target.value);
                    setExamPage(1);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    marginBottom: "0.5rem",
                    fontSize: "0.875rem",
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                    maxHeight: "200px",
                    overflowY: "auto",
                  }}
                >
                  {exams.map((exam) => {
                    const titleWithComp = examDisplayName(exam);
                    return (
                      <div
                        key={exam.id}
                        onClick={() => {
                          setSelectedExamId(exam.id);
                          setSelectedExamTitle(titleWithComp);
                          setShowExamDropdown(false);
                        }}
                        style={{
                          padding: "0.5rem 0.75rem",
                          borderRadius: "4px",
                          cursor: "pointer",
                          fontSize: "0.875rem",
                          backgroundColor: selectedExamId === exam.id ? "#f1f5f9" : "transparent",
                        }}
                      >
                        {titleWithComp}
                      </div>
                    );
                  })}
                  {exams.length === 0 && (
                    <div
                      style={{
                        padding: "0.5rem 0.75rem",
                        fontSize: "0.875rem",
                        color: "#64748b",
                        textAlign: "center",
                      }}
                    >
                      Tidak ditemukan ujian
                    </div>
                  )}
                </div>

                {examMeta && examMeta.totalPages > 1 && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: "0.75rem",
                      borderTop: "1px solid #f1f5f9",
                      paddingTop: "0.5rem",
                      fontSize: "0.75rem",
                    }}
                  >
                    <button
                      type="button"
                      disabled={examPage <= 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExamPage(examPage - 1);
                      }}
                      style={{
                        padding: "0.25rem 0.5rem",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        cursor: "pointer",
                      }}
                    >
                      Prev
                    </button>
                    <span>
                      Hal {examPage} dari {examMeta.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={examPage >= examMeta.totalPages}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExamPage(examPage + 1);
                      }}
                      style={{
                        padding: "0.25rem 0.5rem",
                        borderRadius: "4px",
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        cursor: "pointer",
                      }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {selectedExamId && (
          <button
            className="btn-create"
            onClick={() => {
              setFormData({
                id: "",
                text: "",
                type: "SINGLE_CHOICE",
                points: 3,
                position: questions.length,
                imageKey: null,
                options: [
                  { text: "", isCorrect: false, position: 0 },
                  { text: "", isCorrect: false, position: 1 },
                  { text: "", isCorrect: false, position: 2 },
                  { text: "", isCorrect: false, position: 3 },
                ],
              });
              setShowModal(true);
            }}
          >
            <Plus size={16} /> Tambah Soal
          </button>
        )}
      </div>

      {loading || examsLoading ? (
        <SkeletonLines lines={5} label="Memuat daftar soal" />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {questions.map((q, idx) => (
            <div
              key={q.id}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "1.5rem",
                backgroundColor: "#ffffff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "1rem",
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      padding: "0.25rem 0.5rem",
                      borderRadius: "4px",
                      backgroundColor: "#f1f5f9",
                      marginRight: "0.5rem",
                    }}
                  >
                    Soal #{idx + 1}
                  </span>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      padding: "0.25rem 0.5rem",
                      borderRadius: "4px",
                      backgroundColor: questionTypeInfo(q.type).bg,
                      color: questionTypeInfo(q.type).color,
                      marginRight: "0.5rem",
                    }}
                  >
                    {questionTypeInfo(q.type).label}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    Bobot: <strong>{q.points}</strong> poin
                  </span>
                </div>
                <div>
                  <button
                    onClick={() => handleEdit(q)}
                    style={{
                      marginRight: "0.5rem",
                      border: "none",
                      backgroundColor: "transparent",
                      color: "#3b82f6",
                      cursor: "pointer",
                    }}
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(q.id)}
                    style={{
                      border: "none",
                      backgroundColor: "transparent",
                      color: "#ef4444",
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  fontSize: "1.05rem",
                  fontWeight: 600,
                  marginBottom: "1rem",
                  whiteSpace: "pre-line",
                }}
              >
                {renderFormattedText(q.text)}
              </div>

              {q.imageKey && (
                <AuthImage
                  fileKey={q.imageKey}
                  alt={`Gambar soal ${idx + 1}`}
                  className="question-card-image"
                  zoomable
                />
              )}

              {isChoiceType(q.type) && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.75rem",
                    paddingLeft: "1rem",
                  }}
                >
                  {q.options.map((opt, i) => (
                    <div
                      key={opt.id || i}
                      style={{
                        padding: "0.75rem",
                        borderRadius: "8px",
                        border: "1px solid",
                        borderColor: opt.isCorrect ? "#10b981" : "#e2e8f0",
                        backgroundColor: opt.isCorrect ? "#f0fdf4" : "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                      }}
                    >
                      <span
                        style={{ fontWeight: 700, color: opt.isCorrect ? "#15803d" : "#64748b" }}
                      >
                        {String.fromCharCode(65 + i)}.
                      </span>
                      <span>{renderFormattedText(opt.text)}</span>
                      {opt.isCorrect && (
                        <CheckCircle2 size={16} style={{ marginLeft: "auto", color: "#10b981" }} />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {q.type === "SHORT_ANSWER" && (
                <div style={{ paddingLeft: "1rem", fontSize: "0.9rem", color: "#64748b" }}>
                  Jawaban diterima:{" "}
                  <strong style={{ color: "#0f172a" }}>
                    {q.options.length > 0
                      ? q.options.map((o) => o.text).join(" / ")
                      : "(belum diisi)"}
                  </strong>
                </div>
              )}

              {q.type === "ESSAY" && (
                <div style={{ paddingLeft: "1rem", fontSize: "0.9rem", color: "#64748b" }}>
                  Dinilai manual oleh admin di Hasil Ujian.
                </div>
              )}

              {q.type === "TRUE_FALSE" && (
                <div className="tf-table-wrap tf-table-indent">
                  <table className="tf-table">
                    <thead>
                      <tr>
                        <th className="tf-no">No</th>
                        <th>Pernyataan</th>
                        <th className="tf-key">Kunci</th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.options.map((opt, i) => (
                        <tr key={opt.id || i}>
                          <td className="tf-no">{i + 1}</td>
                          <td>{renderFormattedText(opt.text)}</td>
                          <td className="tf-key">
                            <span className={`tf-key-pill ${opt.isCorrect ? "true" : "false"}`}>
                              {opt.isCorrect ? "Benar" : "Salah"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}

          {questions.length === 0 && (
            <div className="empty-state cbt-empty">
              <span className="icon">
                <BookOpen size={22} />
              </span>
              {selectedExamId ? (
                <>
                  <b>Belum ada soal</b>
                  <span>Klik “Tambah Soal” untuk membuat soal pertama ujian ini.</span>
                </>
              ) : (
                <>
                  <b>Pilih ujian dulu</b>
                  <span>Pilih ujian di atas untuk melihat dan mengelola soalnya.</span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {showModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "880px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <h3 className="cbt-modal-title">{formData.id ? "Edit" : "Tambah"} Soal Ujian</h3>
            <form className="cbt-form" onSubmit={handleSubmit}>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Jenis Soal
                </label>
                <div className="qtype-grid" role="radiogroup">
                  {QUESTION_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      role="radio"
                      aria-checked={formData.type === t.value}
                      className={`qtype-card ${formData.type === t.value ? "active" : ""}`}
                      onClick={() => changeType(t.value)}
                    >
                      <b>{t.label}</b>
                      <span>{t.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  {formData.type === "TRUE_FALSE" ? (
                    <>
                      Instruksi / Bacaan
                      <span className="optional-tag">(opsional)</span>
                    </>
                  ) : (
                    <>
                      Pertanyaan
                      <span className="required">*</span>
                    </>
                  )}
                </label>
                <textarea
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  className="cbt-input"
                  style={{ minHeight: "80px" }}
                  placeholder={
                    formData.type === "TRUE_FALSE"
                      ? `Contoh: ${DEFAULT_TF_INSTRUCTION} (dipakai otomatis kalau dikosongkan)`
                      : "Tulis pertanyaan..."
                  }
                  required={formData.type !== "TRUE_FALSE"}
                />
              </div>

              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Gambar Soal
                  <span className="optional-tag">(opsional)</span>
                </label>
                <ImageUploadField
                  id="question-image"
                  src={formData.imageKey ? questionImageUrl : null}
                  alt="Gambar soal"
                  emptyText="Klik atau seret gambar ke sini"
                  emptyHint="JPG/PNG, maks 2MB. Tampil di bawah teks pertanyaan."
                  onSelect={async (file) => {
                    if (file.size > 2 * 1024 * 1024) {
                      toast.error("Ukuran gambar maksimal 2MB");
                      return;
                    }
                    try {
                      const key = await AdminCBTAPI.uploadQuestionImage(file);
                      setFormData((prev) => ({ ...prev, imageKey: key }));
                    } catch (err) {
                      toast.error(getErrorMessage(err, "Gagal mengunggah gambar"));
                    }
                  }}
                  onRemove={() => setFormData((prev) => ({ ...prev, imageKey: null }))}
                />
              </div>

              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: 600 }}>
                  Bobot Nilai
                </label>
                {/* Aturan penilaian jenis soal ini, supaya admin tahu kapan
                    peserta dapat poin penuh dan kapan 0 */}
                <div className="score-rule-row">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.points}
                    onChange={(e) => {
                      // Hanya angka 1-10; 0 di depan dibuang, lebih dari 10 jadi 10
                      const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
                      setFormData({
                        ...formData,
                        points: digits === "" ? "" : Math.min(10, Number(digits)),
                      });
                    }}
                    placeholder="1-10"
                    className="cbt-input"
                    style={{ width: "120px", flexShrink: 0 }}
                    required
                  />
                  <p className="score-rule">{scoreRuleText(formData.type, formData.points || 0)}</p>
                </div>
              </div>

              {isChoiceType(formData.type) && (
                <div className="qopt-section">
                  <label className="qopt-label">Opsi Jawaban & Kunci Jawaban</label>
                  <p className="qopt-hint">
                    {formData.type === "MULTIPLE_CHOICE"
                      ? "Centang semua jawaban benar (minimal 2)."
                      : "Pilih 1 jawaban benar."}{" "}
                    Jumlah opsi {MIN_CHOICE_OPTIONS}-{MAX_CHOICE_OPTIONS} (A-E).
                  </p>
                  <div className="qopt-list">
                    {formData.options.map((opt, i) => (
                      <div key={i} className="qopt-row">
                        <span className="qopt-letter">{String.fromCharCode(65 + i)}</span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => updateOptionText(i, e.target.value)}
                          placeholder={`Opsi ${String.fromCharCode(65 + i)}`}
                          required={i < MIN_CHOICE_OPTIONS}
                        />
                        <label className={`qopt-correct ${opt.isCorrect ? "on" : ""}`}>
                          <input
                            type={formData.type === "MULTIPLE_CHOICE" ? "checkbox" : "radio"}
                            name="correctOpt"
                            checked={opt.isCorrect}
                            onChange={() => setOptionCorrect(i)}
                          />
                          Benar
                        </label>
                        <button
                          type="button"
                          className="qopt-remove"
                          onClick={() => removeOption(i)}
                          disabled={formData.options.length <= MIN_CHOICE_OPTIONS}
                          aria-label={`Hapus opsi ${String.fromCharCode(65 + i)}`}
                          title="Hapus opsi"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  {formData.options.length < MAX_CHOICE_OPTIONS && (
                    <button type="button" className="qopt-add" onClick={addOption}>
                      <Plus size={15} /> Tambah Opsi{" "}
                      {String.fromCharCode(65 + formData.options.length)}
                    </button>
                  )}
                </div>
              )}

              {formData.type === "SHORT_ANSWER" && (
                <div className="qopt-section">
                  <label className="qopt-label">Jawaban yang Diterima</label>
                  <p className="qopt-hint">
                    Jawaban peserta benar kalau sama dengan salah satu isian ini. Huruf besar/kecil
                    dan spasi berlebih diabaikan (mis. "jakarta" = "Jakarta"). Jawaban lain yang
                    sebenarnya benar bisa dikoreksi manual di Hasil Ujian.
                  </p>
                  <div className="qopt-list">
                    {formData.options.map((opt, i) => (
                      <div key={i} className="qopt-row">
                        <span className="qopt-letter">{i + 1}</span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => updateOptionText(i, e.target.value)}
                          placeholder={i === 0 ? "mis. Jakarta" : "Alternatif, mis. DKI Jakarta"}
                          required={i === 0}
                        />
                        <button
                          type="button"
                          className="qopt-remove"
                          onClick={() => removeOption(i)}
                          disabled={formData.options.length <= 1}
                          aria-label={`Hapus jawaban ${i + 1}`}
                          title="Hapus jawaban"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  {formData.options.length < MAX_SHORT_ANSWERS && (
                    <button type="button" className="qopt-add" onClick={addOption}>
                      <Plus size={15} /> Tambah Jawaban Alternatif
                    </button>
                  )}
                </div>
              )}

              {formData.type === "TRUE_FALSE" && (
                <div className="qopt-section">
                  <label className="qopt-label">Pernyataan & Kunci Jawaban</label>
                  <p className="qopt-hint">
                    Peserta menandai setiap pernyataan Benar atau Salah. Jumlah pernyataan{" "}
                    {MIN_TF_STATEMENTS}-{MAX_TF_STATEMENTS}.
                  </p>
                  <div className="qopt-list">
                    {formData.options.map((opt, i) => (
                      <div key={i} className="qopt-row">
                        <span className="qopt-letter">{i + 1}</span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => updateOptionText(i, e.target.value)}
                          placeholder={`Pernyataan ${i + 1}`}
                          required={i < MIN_TF_STATEMENTS}
                        />
                        <div className="tf-toggle" role="radiogroup" aria-label="Kunci jawaban">
                          <button
                            type="button"
                            className={opt.isCorrect ? "on true" : ""}
                            aria-pressed={opt.isCorrect}
                            onClick={() => setStatementKey(i, true)}
                          >
                            Benar
                          </button>
                          <button
                            type="button"
                            className={!opt.isCorrect ? "on false" : ""}
                            aria-pressed={!opt.isCorrect}
                            onClick={() => setStatementKey(i, false)}
                          >
                            Salah
                          </button>
                        </div>
                        <button
                          type="button"
                          className="qopt-remove"
                          onClick={() => removeOption(i)}
                          disabled={formData.options.length <= MIN_TF_STATEMENTS}
                          aria-label={`Hapus pernyataan ${i + 1}`}
                          title="Hapus pernyataan"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  {formData.options.length < MAX_TF_STATEMENTS && (
                    <button type="button" className="qopt-add" onClick={addOption}>
                      <Plus size={15} /> Tambah Pernyataan
                    </button>
                  )}
                </div>
              )}

              {formData.type === "ESSAY" && (
                <div className="qopt-section">
                  <p className="qopt-note">
                    Soal esai tidak punya kunci jawaban. Jawaban peserta dinilai manual oleh admin
                    di menu <b>Hasil Ujian</b> → <b>Koreksi</b>. Ranking & pengumuman baru bisa
                    dibuat setelah semua jawaban esai dikoreksi.
                  </p>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    border: "1px solid #cbd5e1",
                    borderRadius: "8px",
                    backgroundColor: "#fff",
                    cursor: "pointer",
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "0.5rem 1rem",
                    border: "none",
                    borderRadius: "8px",
                    backgroundColor: "#2EC4B6",
                    color: "#fff",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ====================================================
6. REALTIME MONITORING VIEW
==================================================== */
function MonitoringView() {
  const [monitoringData, setMonitoringData] = useState<CBTMonitoringData[]>([]);
  const [exams, setExams] = useState<CBTExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  // Skeleton hanya saat pertama kali / ganti ujian / ganti halaman, bukan
  // setiap polling 5 detik (supaya tabel tidak berkedip).
  const [loading, setLoading] = useState(true);

  const fetchExams = useCallback(async () => {
    try {
      const res = await AdminCBTAPI.listExams({ perPage: 100 });
      setExams(res.data);
    } catch {
      /* ignore */
    }
  }, []);

  const fetchMonitoring = useCallback(async () => {
    try {
      const res = await AdminCBTAPI.getMonitoring({
        examId: selectedExamId || undefined,
        page,
        perPage,
      });
      setMonitoringData(res.data);
      setMeta(res.meta);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [selectedExamId, page, perPage]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  // Ganti ujian yang dipantau -> kembali ke halaman 1, supaya tidak nyangkut
  // di halaman yang mungkin tidak ada di data ujian barunya.
  useEffect(() => {
    setPage(1);
  }, [selectedExamId]);

  useEffect(() => {
    setLoading(true);
  }, [selectedExamId, page, perPage]);

  // Poll monitoring data every 5 seconds
  useEffect(() => {
    fetchMonitoring();
    const interval = setInterval(fetchMonitoring, 5000);
    return () => clearInterval(interval);
  }, [fetchMonitoring]);

  const formatRemainingTime = (ms: number) => {
    if (ms <= 0) return "Habis";
    const totalSecs = Math.floor(ms / 1000);
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const getStatusColor = (status: CBTMonitoringData["status"]) => {
    switch (status) {
      case "Waiting":
        return { bg: "#f1f5f9", text: "#64748b" };
      case "In Progress":
        return { bg: "#dbeafe", text: "#1d4ed8" };
      case "Finished":
        return { bg: "#dcfce7", text: "#15803d" };
      case "Auto Submitted":
        return { bg: "#fee2e2", text: "#b91c1c" };
      case "Disconnected":
        return { bg: "#fef3c7", text: "#d97706" };
      default:
        return { bg: "#f1f5f9", text: "#64748b" };
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a" }}>
            Monitoring Ujian Realtime
          </h2>
          <ExamPickerDropdown
            exams={exams}
            selectedExamId={selectedExamId}
            onSelect={setSelectedExamId}
          />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            color: "#64748b",
            fontSize: "0.9rem",
          }}
        >
          <RefreshCw size={14} className="animate-spin" />
          <span>Update otomatis setiap 5 detik</span>
        </div>
      </div>

      <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <th style={{ padding: "1rem" }}>Nomor Peserta</th>
              <th style={{ padding: "1rem" }}>Nama Peserta</th>
              <th style={{ padding: "1rem" }}>Ujian</th>
              <th style={{ padding: "1rem" }}>Lomba</th>
              <th style={{ padding: "1rem" }}>Status</th>
              <th style={{ padding: "1rem" }}>Sisa Waktu</th>
              <th style={{ padding: "1rem" }}>Progres Jawaban</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <TableStateRow colSpan={7} loading title="" loadingText="Memuat data monitoring" />
            )}
            {!loading &&
              monitoringData.map((row) => {
                const statusStyle = getStatusColor(row.status);
                return (
                  <tr key={row.assignmentId} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "1rem", fontWeight: 600 }}>
                      {row.participant.participantNumber}
                    </td>
                    <td style={{ padding: "1rem" }}>{row.participant.name}</td>
                    <td style={{ padding: "1rem" }}>
                      {row.exam.title}
                      {row.exam.level && (
                        <span className="exam-level-badge inline">{row.exam.level}</span>
                      )}
                    </td>
                    <td style={{ padding: "1rem", color: "#64748b" }}>
                      {row.competitionTitle || "-"}
                    </td>
                    <td style={{ padding: "1rem" }}>
                      <span
                        style={{
                          padding: "0.25rem 0.6rem",
                          borderRadius: "9999px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          backgroundColor: statusStyle.bg,
                          color: statusStyle.text,
                        }}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td style={{ padding: "1rem", fontFamily: "monospace", fontWeight: 700 }}>
                      {row.status === "In Progress" || row.status === "Disconnected"
                        ? formatRemainingTime(row.remainingMs)
                        : "-"}
                    </td>
                    <td style={{ padding: "1rem", fontWeight: 600 }}>
                      {row.status !== "Waiting" ? `${row.answeredCount} Terjawab` : "-"}
                    </td>
                  </tr>
                );
              })}
            {!loading && monitoringData.length === 0 && (
              <TableStateRow
                colSpan={7}
                icon={Play}
                title="Belum ada peserta untuk dipantau"
                description="Peserta yang sudah di-assign ke ujian akan tampil di sini beserta progresnya."
              />
            )}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        <div></div>

        {meta && meta.totalPages > 1 ? (
          <Pagination page={page} totalPages={meta.totalPages} onChange={setPage} />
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
  );
}

/* ====================================================
7. HASIL & EXPORT VIEW
==================================================== */
function ResultsView() {
  const [results, setResults] = useState<CBTResultData[]>([]);
  const [exams, setExams] = useState<CBTExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [loading, setLoading] = useState(false);
  // Daftar ujian untuk pilihan di atas belum selesai dimuat
  const [examsLoading, setExamsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);

  // Koreksi manual esai — auto-grading exact-match sudah jalan saat peserta
  // submit, modal ini untuk admin meninjau/override kalau exact-match-nya
  // keliru (mis. peserta benar tapi beda kapitalisasi/spasi).
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [essayAnswers, setEssayAnswers] = useState<CBTEssayAnswer[]>([]);
  const [essayLoading, setEssayLoading] = useState(false);
  const [essayDrafts, setEssayDrafts] = useState<Record<string, string>>({});
  const [savingAnswerId, setSavingAnswerId] = useState<string | null>(null);
  const [rankingLoading, setRankingLoading] = useState(false);

  // Cutoff kelulusan Stage — diisi di modal Hitung Ranking, disimpan ke
  // ExamStage lewat updateStage (field passingCutoff) sebelum ranking dihitung,
  // supaya ranking & status Lulus/Tidak Lulus muncul dalam satu aksi.
  const [rankingOpen, setRankingOpen] = useState(false);
  const [cutoffInput, setCutoffInput] = useState("");

  // Publish Pengumuman — 1 modal, 3 mode (auto-generate PDF dari sistem,
  // upload PDF manual, atau isi URL langsung). Lihat publishStageAnnouncement
  // di admin-cbt.service.js untuk penjelasan slot pengumuman yang dipakai.
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishMode, setPublishMode] = useState<"auto" | "upload" | "url">("auto");
  const [publishFile, setPublishFile] = useState<File | null>(null);
  const [publishUrl, setPublishUrl] = useState("");
  const [publishing, setPublishing] = useState(false);

  // Ranking dihitung per Stage (bisa gabungan >1 exam dalam satu tahap),
  // bukan otomatis tiap submit — lihat komentar recomputeStageRanking di
  // admin-cbt.service.js. Stage-nya diturunkan dari exam yang lagi dipilih
  // di dropdown.
  const selectedExam = exams.find((exam) => exam.id === selectedExamId);
  const selectedStageId = selectedExam?.stage?.id || "";
  const selectedStageCutoff = selectedExam?.stage?.passingCutoff ?? null;
  const selectedCompetitionId = selectedExam?.competitionId || "";

  const fetchExams = async () => {
    try {
      const res = await AdminCBTAPI.listExams({ perPage: 100 });
      setExams(res.data);
    } catch {
      /* ignore */
    } finally {
      setExamsLoading(false);
    }
  };

  const fetchResults = useCallback(async () => {
    // Sengaja tidak fetch/tampilkan apa pun sebelum admin memilih satu ujian
    // — daftar "semua ujian dari semua lomba" gabung jadi satu tabel besar
    // yang membingungkan, jadi defaultnya kosong dengan ajakan untuk memilih.
    if (!selectedExamId) {
      setResults([]);
      setMeta(null);
      return;
    }
    try {
      setLoading(true);
      const res = await AdminCBTAPI.getResults({ examId: selectedExamId, page, perPage });
      setResults(res.data);
      setMeta(res.meta);
    } catch {
      toast.error("Gagal memuat hasil ujian");
    } finally {
      setLoading(false);
    }
  }, [selectedExamId, page, perPage]);

  useEffect(() => {
    fetchExams();
  }, []);

  // Ganti ujian yang ditampilkan -> kembali ke halaman 1.
  useEffect(() => {
    setPage(1);
  }, [selectedExamId]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleExport = async () => {
    try {
      const blob = await AdminCBTAPI.exportResults({ examId: selectedExamId || undefined });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `hasil-ujian-${selectedExamId || "all"}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch {
      toast.error("Gagal mengekspor hasil");
    }
  };

  const handleExportPdf = async () => {
    try {
      const blob = await AdminCBTAPI.exportResultsPdf({ examId: selectedExamId || undefined });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `hasil-ujian-${selectedExamId || "all"}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch {
      toast.error("Gagal mengekspor PDF");
    }
  };

  const openRankingModal = () => {
    setCutoffInput(selectedStageCutoff ? String(selectedStageCutoff) : "");
    setRankingOpen(true);
  };

  const handleRecomputeRanking = async () => {
    if (!selectedStageId) return;
    const cutoff = cutoffInput === "" ? null : Number(cutoffInput);
    setRankingLoading(true);
    try {
      // Simpan cutoff dulu (kalau berubah), baru hitung ranking - status
      // Lulus/Tidak Lulus dihitung dari rank & cutoff tahap ini
      if (cutoff !== selectedStageCutoff) {
        await AdminCBTAPI.updateStage(selectedStageId, { passingCutoff: cutoff });
        await fetchExams();
      }
      const res = await AdminCBTAPI.recomputeStageRanking(selectedStageId);
      toast.success(
        res.groups && res.groups > 1
          ? `Ranking dihitung untuk ${res.participantsRanked} peserta (${res.groups} kelompok jenjang/lomba, masing-masing dirangking terpisah)`
          : `Ranking dihitung untuk ${res.participantsRanked} peserta`
      );
      setRankingOpen(false);
      fetchResults();
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menghitung ranking"));
    } finally {
      setRankingLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedStageId) return;
    if (!selectedCompetitionId) {
      toast.error("Ujian ini belum terhubung ke kompetisi manapun");
      return;
    }
    if (publishMode === "upload" && !publishFile) {
      toast.error("Pilih file PDF terlebih dahulu");
      return;
    }
    if (publishMode === "url" && !publishUrl.trim()) {
      toast.error("Isi URL pengumuman terlebih dahulu");
      return;
    }
    setPublishing(true);
    try {
      await AdminCBTAPI.publishStageAnnouncement(selectedStageId, {
        mode: publishMode,
        competitionId: selectedCompetitionId,
        file: publishFile || undefined,
        announcementLink: publishUrl.trim() || undefined,
      });
      toast.success("Pengumuman berhasil dipublish ke peserta");
      setPublishOpen(false);
      setPublishFile(null);
      setPublishUrl("");
      setPublishMode("auto");
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal mempublish pengumuman"));
    } finally {
      setPublishing(false);
    }
  };

  const openEssayGrading = async (attemptId: string) => {
    setGradingAttemptId(attemptId);
    setEssayLoading(true);
    try {
      const data = await AdminCBTAPI.getEssayAnswers(attemptId);
      setEssayAnswers(data.questions);
      const drafts: Record<string, string> = {};
      data.questions.forEach((q) => {
        if (q.answerId) drafts[q.answerId] = String(q.pointsEarned ?? 0);
      });
      setEssayDrafts(drafts);
    } catch {
      toast.error("Gagal memuat jawaban esai");
      setGradingAttemptId(null);
    } finally {
      setEssayLoading(false);
    }
  };

  const closeEssayGrading = () => {
    setGradingAttemptId(null);
    setEssayAnswers([]);
    setEssayDrafts({});
  };

  const saveEssayGrade = async (answerId: string, maxPoints: number) => {
    const raw = Number(essayDrafts[answerId]);
    const pointsEarned = Number.isFinite(raw) ? Math.max(0, Math.min(maxPoints, raw)) : 0;
    setSavingAnswerId(answerId);
    try {
      await AdminCBTAPI.gradeEssayAnswer(answerId, {
        pointsEarned,
        isCorrect: pointsEarned > 0,
      });
      toast.success("Nilai tersimpan");
      setEssayAnswers((prev) =>
        prev.map((q) =>
          q.answerId === answerId
            ? { ...q, pointsEarned, isCorrect: pointsEarned > 0, gradedManually: true }
            : q
        )
      );
      fetchResults();
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal menyimpan nilai"));
    } finally {
      setSavingAnswerId(null);
    }
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>
          Hasil Ujian & Export
        </h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <button
            className="cbt-btn"
            onClick={openRankingModal}
            disabled={!selectedStageId || rankingLoading}
            title={
              !selectedStageId
                ? "Pilih ujian yang tergabung ke sebuah tahapan (stage) dulu"
                : "Hitung ulang ranking untuk semua ujian pada tahapan ini"
            }
          >
            <Award size={16} /> Hitung Ranking
          </button>
          <button className="cbt-btn" onClick={handleExport}>
            {/* Endpoint-nya menghasilkan Excel (.xlsx) */}
            <FileSpreadsheet size={16} /> Export Excel
          </button>
          <button className="cbt-btn" onClick={handleExportPdf}>
            <FileDown size={16} /> Export PDF
          </button>
          <button
            className="btn-create"
            onClick={() => setPublishOpen(true)}
            disabled={!selectedStageId || !selectedCompetitionId}
            title={
              !selectedStageId
                ? "Pilih ujian yang tergabung ke sebuah tahapan (stage) dulu"
                : !selectedCompetitionId
                  ? "Ujian ini belum terhubung ke kompetisi manapun"
                  : "Publish pengumuman hasil ke peserta"
            }
          >
            <Megaphone size={16} /> Publish Pengumuman
          </button>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <ExamPickerDropdown
          exams={exams}
          selectedExamId={selectedExamId}
          onSelect={setSelectedExamId}
        />
      </div>

      {examsLoading ? (
        <TableSkeleton rows={5} columns={8} label="Memuat data hasil ujian" />
      ) : !selectedExamId ? (
        <div className="empty-state cbt-empty">
          <span className="icon">
            <FileDown size={22} />
          </span>
          <b>Pilih ujian dulu</b>
          <span>Pilih ujian di atas untuk melihat hasil, menghitung ranking, dan export.</span>
        </div>
      ) : loading ? (
        <TableSkeleton rows={5} columns={8} label="Memuat data hasil ujian" />
      ) : (
        <>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "1rem" }}>Nomor Peserta</th>
                  <th style={{ padding: "1rem" }}>Nama Peserta</th>
                  <th style={{ padding: "1rem" }}>Ujian</th>
                  <th style={{ padding: "1rem" }}>Lomba</th>
                  <th style={{ padding: "1rem" }}>Jumlah Jawaban</th>
                  <th style={{ padding: "1rem" }}>Selesai Pada</th>
                  <th style={{ padding: "1rem", textAlign: "right" }}>Nilai Akhir</th>
                  <th style={{ padding: "1rem", textAlign: "center" }}>Ranking</th>
                  <th style={{ padding: "1rem", textAlign: "center" }}>Status</th>
                  <th style={{ padding: "1rem" }}></th>
                </tr>
              </thead>
              <tbody>
                {results.map((row) => (
                  <tr key={row.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "1rem", fontWeight: 600 }}>{row.participantNumber}</td>
                    <td style={{ padding: "1rem" }}>{row.participantName}</td>
                    <td style={{ padding: "1rem" }}>
                      {row.examTitle}
                      {row.level && <span className="exam-level-badge inline">{row.level}</span>}
                    </td>
                    <td style={{ padding: "1rem", color: "#64748b" }}>
                      {row.competitionTitle || "-"}
                    </td>
                    <td style={{ padding: "1rem" }}>{row.answerCount} Terjawab</td>
                    <td style={{ padding: "1rem" }}>
                      {row.finishedAt ? new Date(row.finishedAt).toLocaleString("id-ID") : "-"}
                    </td>
                    <td
                      style={{
                        padding: "1rem",
                        textAlign: "right",
                        fontWeight: 700,
                        fontSize: "1.1rem",
                        color: "#2EC4B6",
                      }}
                    >
                      {row.score !== null ? row.score : "-"}
                    </td>
                    <td style={{ padding: "1rem", textAlign: "center", fontWeight: 700 }}>
                      {row.rank !== null ? `#${row.rank}` : "-"}
                    </td>
                    <td style={{ padding: "1rem", textAlign: "center" }}>
                      {row.status ? (
                        <span
                          style={{
                            display: "inline-block",
                            whiteSpace: "nowrap",
                            padding: "0.25rem 0.6rem",
                            borderRadius: "9999px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            backgroundColor: row.status === "LULUS" ? "#dcfce7" : "#fef2f2",
                            color: row.status === "LULUS" ? "#166534" : "#b91c1c",
                          }}
                        >
                          {row.status === "LULUS" ? "Lulus" : "Tidak Lulus"}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td style={{ padding: "1rem" }}>
                      <button
                        onClick={() => openEssayGrading(row.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          border: "1px solid #cbd5e1",
                          backgroundColor: "#fff",
                          borderRadius: "6px",
                          padding: "0.4rem 0.7rem",
                          cursor: "pointer",
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <Edit2 size={14} /> Koreksi
                      </button>
                      {(row.pendingEssayCount ?? 0) > 0 && (
                        <span className="essay-pending-badge">
                          {row.pendingEssayCount} esai belum dinilai
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {results.length === 0 && (
                  <TableStateRow
                    colSpan={10}
                    icon={FileDown}
                    title="Belum ada hasil ujian"
                    description="Hasil muncul setelah peserta menyelesaikan ujian ini."
                  />
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div></div>

            {meta && meta.totalPages > 1 ? (
              <Pagination page={page} totalPages={meta.totalPages} onChange={setPage} />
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
        </>
      )}

      {gradingAttemptId && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#fff",
              padding: "2rem",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "640px",
              maxHeight: "85vh",
              overflowY: "auto",
            }}
          >
            <h3 className="cbt-modal-title" style={{ marginBottom: "0.25rem" }}>
              Koreksi Esai & Isian Singkat
            </h3>
            <p style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "1.5rem" }}>
              Esai wajib dinilai di sini sebelum ranking & pengumuman. Isian singkat sudah dinilai
              otomatis — ubah poinnya kalau ada jawaban benar yang tidak tercantum di kunci. Nilai
              akhir peserta dihitung ulang begitu disimpan.
            </p>

            {essayLoading ? (
              <SkeletonLines lines={4} label="Memuat jawaban esai" />
            ) : essayAnswers.length === 0 ? (
              <div style={{ color: "#64748b" }}>
                Ujian ini tidak punya soal esai atau isian singkat.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                {essayAnswers.map((q) => (
                  <div
                    key={q.questionId}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      padding: "1rem",
                    }}
                  >
                    <div className="essay-q-head">
                      <span
                        className="essay-q-type"
                        style={{
                          backgroundColor: questionTypeInfo(q.type ?? "ESSAY").bg,
                          color: questionTypeInfo(q.type ?? "ESSAY").color,
                        }}
                      >
                        {questionTypeInfo(q.type ?? "ESSAY").label}
                      </span>
                      {q.type !== "SHORT_ANSWER" && q.answerId && q.pointsEarned === null && (
                        <span className="essay-pending-badge">Belum dinilai</span>
                      )}
                    </div>
                    <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>
                      {renderFormattedText(q.text)}
                    </div>
                    {q.type === "SHORT_ANSWER" && (
                      <div
                        style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "0.25rem" }}
                      >
                        Jawaban diterima:{" "}
                        <strong>
                          {(q.answerKeys?.length ? q.answerKeys : [q.answerKey ?? "-"]).join(" / ")}
                        </strong>
                      </div>
                    )}
                    <div style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}>
                      Jawaban peserta: <strong>{q.submittedAnswer || "(tidak dijawab)"}</strong>
                      {q.type === "SHORT_ANSWER" && q.isCorrect !== null && (
                        <span
                          style={{
                            marginLeft: "0.5rem",
                            color: q.isCorrect ? "#10b981" : "#ef4444",
                            fontWeight: 600,
                          }}
                        >
                          {q.isCorrect ? "Cocok otomatis" : "Tidak cocok otomatis"}
                        </span>
                      )}
                      {q.gradedManually && (
                        <span style={{ marginLeft: "0.5rem", color: "#f59e0b", fontWeight: 600 }}>
                          (dikoreksi manual)
                        </span>
                      )}
                    </div>

                    {q.answerId ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={essayDrafts[q.answerId] ?? ""}
                          onChange={(e) => {
                            // Hanya angka 0 sampai bobot soal; lebih dari bobot jadi bobot
                            const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                            const value =
                              digits === "" ? "" : String(Math.min(q.points, Number(digits)));
                            setEssayDrafts((prev) => ({
                              ...prev,
                              [q.answerId as string]: value,
                            }));
                          }}
                          style={{
                            width: "80px",
                            padding: "0.4rem",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                          }}
                        />
                        <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
                          / {q.points} poin
                        </span>
                        <button
                          onClick={() => saveEssayGrade(q.answerId as string, q.points)}
                          disabled={savingAnswerId === q.answerId}
                          style={{
                            marginLeft: "auto",
                            backgroundColor: "#2EC4B6",
                            color: "#fff",
                            border: "none",
                            borderRadius: "6px",
                            padding: "0.4rem 0.9rem",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: "0.85rem",
                          }}
                        >
                          {savingAnswerId === q.answerId ? "Menyimpan..." : "Simpan"}
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                        Peserta belum menjawab soal ini.
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.5rem" }}>
              <button
                onClick={closeEssayGrading}
                style={{
                  padding: "0.5rem 1.2rem",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  backgroundColor: "#fff",
                  cursor: "pointer",
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {rankingOpen && (
        <div className="modal-overlay" onClick={() => !rankingLoading && setRankingOpen(false)}>
          <div className="cbt-ranking-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="cbt-modal-title">Hitung Ranking</h3>
            <p className="cbt-ranking-desc">
              Ranking dihitung per jenjang untuk semua ujian di tahap ini.
            </p>
            <label htmlFor="cbt-cutoff-input" className="cbt-ranking-label">
              Jumlah lolos ke tahap berikutnya (per jenjang)
            </label>
            <input
              id="cbt-cutoff-input"
              className="cbt-input"
              type="text"
              inputMode="numeric"
              placeholder="cth. 10"
              value={cutoffInput}
              onChange={(e) =>
                setCutoffInput(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 4))
              }
              autoFocus
            />
            <p className="cbt-ranking-hint">
              {cutoffInput
                ? `${cutoffInput} besar tiap jenjang dinyatakan Lulus, sisanya Tidak Lulus.`
                : "Kosongkan kalau tidak perlu status Lulus/Tidak Lulus."}
            </p>
            <div className="cbt-ranking-actions">
              <button
                type="button"
                className="cbt-btn"
                onClick={() => setRankingOpen(false)}
                disabled={rankingLoading}
              >
                Batal
              </button>
              <button
                type="button"
                className="cbt-btn primary"
                onClick={handleRecomputeRanking}
                disabled={rankingLoading}
              >
                {rankingLoading ? "Menghitung..." : "Hitung"}
              </button>
            </div>
          </div>
        </div>
      )}

      {publishOpen && (
        <div className="modal-overlay" onClick={() => !publishing && setPublishOpen(false)}>
          <div className="cbt-publish-modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="cbt-modal-title">Publish Pengumuman</h3>

            <div className="cbt-publish-alert">
              <AlertTriangle size={18} />
              <p>
                Peserta yang terdaftar di lomba ini akan bisa melihat <b>nilai</b>, <b>ranking</b>,
                dan <b>status kelulusan</b> mereka setelah dipublish.
              </p>
            </div>

            <p className="cbt-publish-label">Format pengumuman</p>
            <div className="cbt-publish-options" role="radiogroup">
              {(
                [
                  {
                    value: "auto",
                    icon: <FileText size={20} />,
                    title: "PDF Otomatis",
                    desc: "Dibuat sistem: semua peserta + status lulus/tidak.",
                  },
                  {
                    value: "upload",
                    icon: <FileUp size={20} />,
                    title: "Upload PDF",
                    desc: "Unggah file PDF pengumuman sendiri.",
                  },
                  {
                    value: "url",
                    icon: <Link2 size={20} />,
                    title: "URL",
                    desc: "Tautkan ke halaman di luar sistem.",
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`cbt-publish-option${publishMode === opt.value ? " active" : ""}`}
                >
                  <input
                    type="radio"
                    name="publishMode"
                    checked={publishMode === opt.value}
                    onChange={() => setPublishMode(opt.value)}
                  />
                  <span className="cbt-publish-option-icon">{opt.icon}</span>
                  <strong>{opt.title}</strong>
                  <span>{opt.desc}</span>
                </label>
              ))}
            </div>

            {publishMode === "upload" && (
              <div className="cbt-publish-field">
                <FileUploadField
                  id="publish-file"
                  fileName={publishFile?.name ?? null}
                  fileSize={publishFile?.size}
                  accept="application/pdf"
                  extensions={["pdf"]}
                  emptyText="Klik atau seret file PDF ke sini"
                  emptyHint="Format PDF"
                  onSelect={(file) => setPublishFile(file)}
                  onRemove={() => setPublishFile(null)}
                />
              </div>
            )}

            {publishMode === "url" && (
              <div className="cbt-publish-field">
                <label htmlFor="publish-url" className="cbt-publish-label">
                  Link pengumuman
                </label>
                <input
                  id="publish-url"
                  type="url"
                  className="cbt-input"
                  placeholder="https://..."
                  value={publishUrl}
                  onChange={(e) => setPublishUrl(e.target.value)}
                />
              </div>
            )}

            <div className="cbt-ranking-actions">
              <button
                type="button"
                className="cbt-btn"
                onClick={() => setPublishOpen(false)}
                disabled={publishing}
              >
                Batal
              </button>
              <button
                type="button"
                className="cbt-btn primary"
                onClick={handlePublish}
                disabled={publishing}
              >
                <Megaphone size={16} />
                {publishing ? "Mempublish..." : "Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
