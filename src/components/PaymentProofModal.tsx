import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X, XCircle } from "lucide-react";
import { Skeleton } from "./Skeleton";
import LoadingButton from "./LoadingButton";
import PaymentStatusPill from "./PaymentStatusPill";
import RejectReasonModal from "./RejectReasonModal";
import { formatRupiah } from "../helper/pricing";

type Status = "PENDING" | "VERIFIED" | "REJECTED";

// Data bukti pembayaran, dipakai untuk individu maupun kolektif. Isi panel
// info (details) ditentukan pemanggil supaya modalnya tetap satu.
export type ProofData = {
  id: string;
  subtitle: string;
  imageUrl: string;
  status: Status;
  // Nominal yang seharusnya tertera di bukti transfer
  amount: { total: number; breakdown: string };
  details: { label: string; value: string }[];
};

type Props = {
  open: boolean;
  data: ProofData | null;
  onClose: () => void;
  // Modal ditutup setelah promise selesai (berhasil maupun gagal).
  // rejectionReason terisi saat menolak.
  changeStatus: (
    id: string,
    status: "VERIFIED" | "REJECTED",
    rejectionReason?: string
  ) => Promise<void>;
};

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="proof-field">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

export default function PaymentProofModal({ open, data, onClose, changeStatus }: Props) {
  const [imageLoading, setImageLoading] = useState(true);
  const [processing, setProcessing] = useState<"VERIFIED" | "REJECTED" | null>(null);
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!open) return;

    // Esc saat form alasan terbuka cukup menutup form alasannya saja
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !rejecting && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "auto";
    };
  }, [open, onClose, rejecting]);

  if (!open || !data) return null;

  const handleChangeStatus = async (status: "VERIFIED" | "REJECTED", reason?: string) => {
    try {
      setProcessing(status);
      await changeStatus(data.id, status, reason);
    } finally {
      setProcessing(null);
      onClose();
    }
  };

  // Portal ke body: modal ini juga dibuka dari dalam modal detail kolektif,
  // jadi harus lepas dari stacking context modal induknya.
  // stopPropagation: event React tetap merambat lewat portal ke induknya,
  // jadi tanpa ini klik di modal bukti ikut menutup modal detail kolektif.
  return createPortal(
    <div className="proof-modal" onClick={(e) => e.stopPropagation()}>
      <div className="proof-backdrop" onClick={onClose} />
      <RejectReasonModal
        open={rejecting}
        subtitle={data.subtitle}
        onClose={() => setRejecting(false)}
        onConfirm={(reason) => handleChangeStatus("REJECTED", reason)}
      />

      <div className="proof-container">
        {/* HEADER */}
        <div className="proof-header">
          <div>
            <h2>Bukti Pembayaran</h2>
            <p>{data.subtitle}</p>
          </div>

          <button type="button" onClick={onClose} className="icon-btn" aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        {/* BODY */}
        <div className="proof-body">
          {/* IMAGE */}
          <div className="proof-image">
            {imageLoading && <Skeleton height={320} radius={12} className="proof-skeleton" />}

            <img
              src={data.imageUrl}
              alt="Bukti Pembayaran"
              onLoadStart={() => setImageLoading(true)}
              onLoad={() => setImageLoading(false)}
              onError={() => setImageLoading(false)}
              style={{ display: imageLoading ? "none" : "block" }}
            />
          </div>

          {/* INFO */}
          <div className="proof-info">
            <div className="proof-amount">
              <span>Harus dibayar</span>
              <b>{formatRupiah(data.amount.total)}</b>
              <small>{data.amount.breakdown}</small>
              <p>Cocokkan dengan nominal di bukti transfer sebelum menerima.</p>
            </div>
            {data.details.map((d) => (
              <Info key={d.label} label={d.label} value={d.value} />
            ))}
            <div className="proof-field">
              <span>Status</span>
              <PaymentStatusPill status={data.status} />
            </div>

            {data.status === "PENDING" && (
              <div className="proof-actions">
                <LoadingButton
                  className="act-btn approve"
                  loading={processing === "VERIFIED"}
                  disabled={processing !== null}
                  onClick={() => handleChangeStatus("VERIFIED")}
                >
                  <Check size={15} />
                  Terima
                </LoadingButton>
                <LoadingButton
                  className="act-btn reject"
                  loading={processing === "REJECTED"}
                  disabled={processing !== null}
                  onClick={() => setRejecting(true)}
                >
                  <XCircle size={15} />
                  Tolak
                </LoadingButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
