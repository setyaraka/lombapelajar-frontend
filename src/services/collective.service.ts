import api from "../api/axios";

export type CollectiveStatus = "pending" | "verified" | "rejected";
export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export type StudentInput = {
  name: string;
  birthDate: string; // YYYY-MM-DD
};

export type CollectivePayment = {
  id: string;
  isAddition: boolean;
  studentCount: number;
  unitPrice: number;
  discountPerStudent: number;
  totalAmount: number;
  fileKey: string;
  status: PaymentStatus;
  uploadedAt: string;
  reviewedAt: string | null;
};

export type CollectiveStudent = {
  id: string;
  paymentId: string;
  name: string;
  birthDate: string;
  paymentStatus: PaymentStatus;
  username: string | null;
  initialPassword: string | null;
  accountCreated: boolean;
};

export type CollectiveGroup = {
  id: string;
  competition: {
    id: string;
    title: string;
    price: number;
    deadline: string;
    whatsapp: string | null;
    bankName: string | null;
    bankNumber: string | null;
    bankHolder: string | null;
    qris: string | null;
  };
  registrant: { id: string; name: string; username: string; email: string | null };
  level: string;
  school: string;
  mentorName: string | null;
  createdAt: string;
  status: CollectiveStatus;
  registrationOpen: boolean;
  payments: CollectivePayment[];
  students: CollectiveStudent[];
};

export type CollectiveGroupSummary = {
  id: string;
  competition: string;
  registrantName: string;
  school: string;
  level: string;
  studentCount: number;
  pendingPayments: number;
  status: CollectiveStatus;
  createdAt: string;
};

const downloadBlob = (data: Blob, filename: string) => {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const CollectiveAPI = {
  create: async (
    competitionId: string,
    payload: { level: string; mentorName: string; students: StudentInput[]; fileKey: string }
  ) => {
    const res = await api.post<CollectiveGroup>(
      `/collective/competitions/${competitionId}`,
      payload
    );
    return res.data;
  },
  listMine: async (params?: { competitionId?: string }) => {
    const res = await api.get<CollectiveGroup[]>("/collective/me", { params });
    return res.data;
  },
  getMine: async (groupId: string) => {
    const res = await api.get<CollectiveGroup>(`/collective/${groupId}`);
    return res.data;
  },
  addStudents: async (groupId: string, payload: { students: StudentInput[]; fileKey: string }) => {
    const res = await api.post<CollectiveGroup>(`/collective/${groupId}/students`, payload);
    return res.data;
  },
  reuploadProof: async (paymentId: string, fileKey: string) => {
    const res = await api.patch<CollectiveGroup>(`/collective/payments/${paymentId}/proof`, {
      fileKey,
    });
    return res.data;
  },
  updateStudent: async (studentId: string, payload: Partial<StudentInput>) => {
    const res = await api.patch<CollectiveGroup>(`/collective/students/${studentId}`, payload);
    return res.data;
  },
  downloadAccounts: async (groupId: string) => {
    const res = await api.get(`/collective/${groupId}/accounts/export`, { responseType: "blob" });
    downloadBlob(res.data, "akun-siswa.xlsx");
  },

  // ===== Admin =====
  adminList: async (params: {
    page: number;
    perPage: number;
    search?: string;
    status?: string;
  }) => {
    const res = await api.get<{
      data: CollectiveGroupSummary[];
      meta: { page: number; perPage: number; total: number; totalPages: number };
    }>("/admin/collective", { params });
    return res.data;
  },
  adminGet: async (groupId: string) => {
    const res = await api.get<CollectiveGroup>(`/admin/collective/${groupId}`);
    return res.data;
  },
  adminUpdatePaymentStatus: async (paymentId: string, status: "VERIFIED" | "REJECTED") => {
    const res = await api.patch<CollectiveGroup>(`/admin/collective/payments/${paymentId}/status`, {
      status,
    });
    return res.data;
  },
  adminDownloadAccounts: async (groupId: string) => {
    const res = await api.get(`/admin/collective/${groupId}/accounts/export`, {
      responseType: "blob",
    });
    downloadBlob(res.data, "akun-siswa.xlsx");
  },
};
