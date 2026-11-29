// Nomor HP Indonesia disimpan dalam format internasional tanpa "+",
// mis. "6281234567890" (format yang dipakai link wa.me).
//
// Aturan panjang (Wikipedia "Telephone numbers in Indonesia"): nomor ponsel
// setelah +62 diawali 8 dan panjangnya 9-12 digit tergantung operator
// (NSN ponsel maksimal 12 digit).
export const PHONE_MIN_DIGITS = 9;
export const PHONE_MAX_DIGITS = 12;

// Bagian setelah +62 untuk ditampilkan di input. Menerima data lama yang
// masih berformat "0812...", "62812...", atau "+62 812-...". Digit lebih dari
// batas maksimal dipotong, jadi tidak bisa diketik/ditempel.
export const toLocalPhone = (value: string | null | undefined) => {
  let digits = (value ?? "").replace(/\D/g, "");
  if (digits.startsWith("62")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, PHONE_MAX_DIGITS);
};

export const toInternationalPhone = (local: string) => {
  const digits = toLocalPhone(local);
  return digits ? `62${digits}` : "";
};

// Pesan error untuk nomor yang tidak valid, null kalau valid / kosong.
export const getPhoneError = (value: string) => {
  const local = toLocalPhone(value);
  if (!local) return null;
  if (!local.startsWith("8")) return "harus diawali angka 8 (contoh: 81234567890)";
  if (local.length < PHONE_MIN_DIGITS) {
    return `terlalu pendek, minimal ${PHONE_MIN_DIGITS} digit setelah +62`;
  }
  return null;
};
