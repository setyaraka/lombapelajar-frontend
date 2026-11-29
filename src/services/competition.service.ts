import api from "../api/axios";
import type { ExamStatus, ExamScheduleItem } from "./exam.service";

export type CreateCompetitionPayload = {
  title: string;
  category: string;
  level: string;
  deadline: string;
  price: string;
  poster?: File | null;
  description: string;
  requirements: string[];
  timeline: { title: string; startDate: string; endDate: string }[];
};

export type DiscountType = "PERCENT" | "NOMINAL";

export type CompetitionQuery = {
  page: number;
  perPage: number;
  search?: string;
  level?: string;
  category?: string;
  joined?: boolean;
};

export type CompetitionDetail = {
  id: string;
  title: string;
  description: string | null;
  poster: string | null;
  level: string[];
  category: string;
  deadline: string;
  price: number;
  whatsapp: string | null;
  announcementPoster: string | null;
  announcementLink: string | null;

  requirements: {
    id: string;
    text: string;
  }[];

  timelines: {
    id: string;
    title: string;
    startDate: string;
    endDate: string;
  }[];

  bankName: string;
  bankNumber: string;
  bankHolder: string;
  qris: string | null;
  discountEnabled: boolean;
  discountMinStudents: number | null;
  discountType: DiscountType | null;
  discountValue: number | null;
  registrationStatus: string | null;
  // Registrasi milik user yang login (maks. 1 per lomba)
  registrations?: {
    id: string;
    status: string;
    level: string | null;
    mentorName?: string | null;
  }[];
  creationFile: string | null;
  examStatus: ExamStatus | null;
  examSchedule: ExamScheduleItem[];
};

export const getCompetitions = async (params: CompetitionQuery) => {
  const res = await api.get("/competitions", { params });
  return res.data;
};

export const getCompetition = async (id: string): Promise<CompetitionDetail> => {
  const res = await api.get(`/competitions/${id}`);
  return res.data;
};

export const createCompetition = async (data: FormData) => {
  const res = await api.post("/competitions", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return res.data;
};

export const updateCompetition = async (id: string, data: FormData) => {
  const res = await api.put(`/competitions/${id}`, data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return res.data;
};

export const deleteCompetition = async (id: string) => {
  const res = await api.delete(`/competitions/${id}`);
  return res.data;
};

export const getCompetitionParticipants = async (
  id: string,
  params?: { page?: number; perPage?: number }
) => {
  const res = await api.get(`/competitions/${id}/participants`, { params });
  return res.data;
};

export const uploadJuknis = async (id: string, file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("competitionId", id);

  const res = await api.post("/competitions/upload-juknis", formData);

  return res.data;
};

export const updateAnnouncement = async (
  id: string,
  file: File | null,
  link: string,
  clearPoster: boolean
) => {
  const formData = new FormData();
  if (file) {
    formData.append("file", file);
  } else if (clearPoster) {
    formData.append("announcementPoster", "null");
  }
  formData.append("announcementLink", link);

  const res = await api.put(`/competitions/${id}/announcement`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return res.data;
};
