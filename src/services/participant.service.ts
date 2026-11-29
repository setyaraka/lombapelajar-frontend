import api from "../api/axios";

export const getParticipants = async (params: {
  page: number;
  perPage: number;
  search: string;
  status: string;
  // "" = semua, "individual" atau "collective"
  type?: string;
}) => {
  const res = await api.get("/admin/registrations", { params });
  return res.data;
};

// Admin mengoreksi jenjang pendaftaran individu. removedAssignments = jumlah
// penugasan ujian jenjang lama yang dilepas.
export const updateParticipantLevel = async (id: string, level: string) => {
  const res = await api.patch<{ level: string; removedAssignments: number }>(
    `/admin/registrations/${id}/level`,
    { level }
  );
  return res.data;
};

export const updateParticipantStatus = async (
  id: string,
  status: string,
  // Wajib saat status REJECTED
  rejectionReason?: string
) => {
  await api.patch(`/admin/participants/${id}/status`, { status, rejectionReason });
};
