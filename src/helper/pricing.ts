import type { DiscountType } from "../services/competition.service";

// Sama dengan helper/pricing.js di backend. Di frontend hanya untuk
// pratinjau; total yang dipakai tetap hasil hitungan backend.
export type DiscountSetting = {
  price: number;
  discountEnabled: boolean;
  discountMinStudents: number | null;
  discountType: DiscountType | null;
  discountValue: number | null;
};

export const getDiscountPerStudent = (c: DiscountSetting, studentCount: number) => {
  if (!c.discountEnabled || !c.discountType || !c.discountValue) return 0;
  if (!c.discountMinStudents || studentCount < c.discountMinStudents) return 0;

  const discount =
    c.discountType === "PERCENT" ? Math.round((c.price * c.discountValue) / 100) : c.discountValue;
  return Math.min(Math.max(discount, 0), c.price);
};

export const calculateCollectiveTotal = (
  c: DiscountSetting,
  studentCount: number,
  { isAddition = false }: { isAddition?: boolean } = {}
) => {
  const discountPerStudent = isAddition ? 0 : getDiscountPerStudent(c, studentCount);
  return {
    unitPrice: c.price,
    discountPerStudent,
    totalAmount: (c.price - discountPerStudent) * studentCount,
  };
};

// noun: "siswa" atau "mahasiswa", mengikuti jenjang
export const describeDiscount = (c: DiscountSetting, noun = "siswa") => {
  if (!c.discountEnabled || !c.discountType || !c.discountValue || !c.discountMinStudents) {
    return null;
  }
  const value =
    c.discountType === "PERCENT"
      ? `${c.discountValue}%`
      : `${formatRupiah(c.discountValue)} per ${noun}`;
  return `Diskon ${value} untuk pendaftaran kolektif minimal ${c.discountMinStudents} ${noun}`;
};

export const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

// Rincian nominal pembayaran, mis. "3 × Rp 36.000 (diskon Rp 4.000/siswa)".
// Dipakai di tabel & modal bukti admin supaya hitungannya terlihat sama.
export const formatPaymentBreakdown = (
  count: number,
  unitPrice: number,
  discountPerStudent: number,
  // "siswa" atau "mahasiswa", mengikuti jenjang
  noun = "siswa"
) =>
  `${count} × ${formatRupiah(unitPrice - discountPerStudent)}` +
  (discountPerStudent > 0 ? ` (diskon ${formatRupiah(discountPerStudent)}/${noun})` : "");

// Link WhatsApp ke admin lomba dengan pesan konfirmasi pembayaran.
export const buildWhatsAppLink = (phone: string | null | undefined, message: string) => {
  if (!phone) return null;
  let cleanPhone = phone.replace(/[^0-9]/g, "");
  if (cleanPhone.startsWith("0")) cleanPhone = "62" + cleanPhone.substring(1);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
};
