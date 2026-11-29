// Pill status pembayaran yang dipakai bersama oleh pendaftaran individu &
// kolektif, supaya label dan warnanya selalu sama di semua tabel/modal admin.
const STATUS: Record<string, { text: string; className: string }> = {
  PENDING: { text: "Menunggu", className: "pending" },
  VERIFIED: { text: "Diterima", className: "approved" },
  REJECTED: { text: "Ditolak", className: "rejected" },
};

export default function PaymentStatusPill({
  status,
  suffix,
}: {
  // Menerima "PENDING" maupun "pending"
  status: string;
  suffix?: string;
}) {
  const item = STATUS[status.toUpperCase()] ?? STATUS.PENDING;
  return (
    <span className={`status-pill ${item.className}`}>
      {item.text}
      {suffix}
    </span>
  );
}
