import type { ExamScheduleItem } from "../services/exam.service";
import type { DiscountType } from "../services/competition.service";
import { describeDiscount } from "../helper/pricing";
import { isMahasiswa } from "../helper/levelTerms";

export type CompetitionDetailVM = {
  id: string;
  title: string;
  category: string;
  level: string;
  deadline: string;
  price: string;
  poster?: string | null;
  description: string;
  requirements: string[];
  juknis?: string;
  timeline: { title: string; date: string }[];
  registrationStatus: string | null;
  // Id registrasi individu milik user yang login (untuk upload ulang bukti)
  registrationId: string | null;
  // Alasan admin menolak bukti bayar individu (kalau ditolak)
  rejectionReason: string | null;
  // Pendaftaran masih dibuka (belum lewat deadline)
  registrationOpen: boolean;
  // Keterangan diskon rombongan, null kalau tidak ada
  discountInfo: string | null;
  creationFile: string | null;
  qris: string | null;
  whatsapp?: string | null;
  announcementPoster?: string | null;
  announcementLink?: string | null;
  examSchedule: ExamScheduleItem[];
};

export type CompetitionRequirementDTO = {
  id: string;
  text: string;
};

export type CompetitionTimelineDTO = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
};

export type CompetitionDetailDTO = {
  id: string;
  title: string;
  description: string | null;
  poster: string | null;
  level: string[];
  category: string;
  deadline: string;
  price: number;
  createdAt?: string;
  requirements: CompetitionRequirementDTO[];
  timelines: CompetitionTimelineDTO[];
  juknis?: string;
  registrationStatus: string | null;
  registrations?: { id: string }[];
  rejectionReason?: string | null;
  discountEnabled: boolean;
  discountMinStudents: number | null;
  discountType: DiscountType | null;
  discountValue: number | null;
  creationFile: string | null;
  qris: string | null;
  whatsapp?: string | null;
  announcementPoster?: string | null;
  announcementLink?: string | null;
  examSchedule: ExamScheduleItem[];
};

export function toCompetitionDetailVM(api: CompetitionDetailDTO): CompetitionDetailVM {
  return {
    id: api.id,
    title: api.title,
    category: api.category,
    level: Array.isArray(api.level) ? api.level.join(", ") : api.level,
    deadline: formatDate(api.deadline),
    price: formatRupiah(api.price),
    poster: api.poster,
    description: api.description || "",
    juknis: api.juknis || "",
    whatsapp: api.whatsapp,
    announcementPoster: api.announcementPoster,
    announcementLink: api.announcementLink,
    examSchedule: api.examSchedule,

    requirements: api.requirements.map((r) => r.text),

    timeline: api.timelines.map((t) => ({
      title: t.title,
      // Tahap satu hari cukup ditulis sekali, bukan "5 Des - 5 Des"
      date:
        formatDate(t.startDate) === formatDate(t.endDate)
          ? formatDate(t.startDate)
          : `${formatDate(t.startDate)} - ${formatDate(t.endDate)}`,
    })),
    registrationStatus: api.registrationStatus,
    registrationId: api.registrations?.[0]?.id ?? null,
    rejectionReason: api.rejectionReason ?? null,
    registrationOpen: new Date(api.deadline) >= new Date(),
    // Lomba khusus mahasiswa memakai istilah "mahasiswa"
    discountInfo: describeDiscount(
      api,
      api.level.length > 0 && api.level.every((lv) => isMahasiswa(lv)) ? "mahasiswa" : "siswa"
    ),
    creationFile: api.creationFile,
    qris: api.qris,
  };
}
/* helpers */
function formatDate(date: string) {
  return new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function formatRupiah(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}
