import api from "../api/axios";

export type CreateRegistrationPayload = {
  level: string;
  mentorName: string;
  fileKey: string;
  // Hanya untuk akun yang belum punya nama sekolah (disimpan ke akun)
  school?: string;
};

export const createRegistration = async (
  competitionId: string,
  payload: CreateRegistrationPayload
) => {
  const res = await api.post(`/registrations/${competitionId}`, payload);
  return res.data;
};

// Upload ulang bukti bayar setelah ditolak admin
export const reuploadRegistrationProof = async (registrationId: string, fileKey: string) => {
  const res = await api.patch(`/registrations/${registrationId}/proof`, { fileKey });
  return res.data;
};

export const uploadCreation = async (registrationId: string, file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("registrationId", registrationId);

  const res = await api.post("/registrations/upload-creation", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return res.data;
};
