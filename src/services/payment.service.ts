import api from "../api/axios";

export const uploadPaymentProof = async (registrationId: string, file: File) => {
  const fd = new FormData();
  fd.append("file", file);

  const res = await api.post(`/payments/${registrationId}/upload`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return res.data;
};

// Upload bukti bayar langsung ke storage (R2) lewat presigned URL, lalu
// kembalikan fileKey-nya untuk dikirim ke endpoint pendaftaran.
export const uploadProofFile = async (file: File): Promise<string> => {
  const { uploadUrl, fileKey } = await api
    .post("/payments/upload-url", { fileType: file.type })
    .then((res) => res.data);

  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new Error("Upload bukti pembayaran gagal, coba lagi");

  return fileKey;
};
