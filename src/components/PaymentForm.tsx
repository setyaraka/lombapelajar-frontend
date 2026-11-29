import { useState, type ReactNode } from "react";
import { ArrowLeft, Check, Copy, Landmark, QrCode, Send } from "lucide-react";
import toast from "react-hot-toast";
import LoadingButton from "./LoadingButton";
import ProofFileInput from "./ProofFileInput";
import { Skeleton } from "./Skeleton";
export type CompetitionPaymentInfo = {
  title: string;
  price: number;
  bankName?: string | null;
  bankNumber?: string | null;
  bankHolder?: string | null;
  qris?: string | null;
};

const formatRupiah = (n?: number) => (n ? `Rp ${n.toLocaleString("id-ID")}` : "-");

export default function PaymentForm({
  competition,
  totalAmount,
  priceDetail,
  proofFile,
  onProofChange,
  onProofRemove,
  back,
  submit,
  loading,
}: {
  competition: CompetitionPaymentInfo | null;
  // Total yang harus dibayar (individu = harga lomba, kolektif = harga x siswa - diskon)
  totalAmount: number;
  // Rincian biaya opsional (mis. jumlah siswa & diskon)
  priceDetail?: ReactNode;
  proofFile: File | null | undefined;
  onProofChange: (file: File) => void;
  onProofRemove?: () => void;
  back: () => void;
  submit: () => void;
  loading: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copyAccount = async () => {
    if (!competition?.bankNumber) return;
    try {
      await navigator.clipboard.writeText(competition.bankNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Gagal menyalin, salin nomor rekening secara manual");
    }
  };

  return (
    <div className="card form-control register-active payment-form">
      <div className="title">Pembayaran</div>

      {!competition ? (
        <div className="payment-skeleton" role="status" aria-label="Memuat informasi pembayaran">
          <Skeleton height={96} radius={14} />
          <Skeleton height={76} radius={12} />
        </div>
      ) : (
        <>
          {/* TOTAL */}
          <div className="payment-total">
            <span className="payment-total-label">Total yang harus dibayar</span>
            <b className="payment-total-amount">{formatRupiah(totalAmount)}</b>
            {priceDetail}
          </div>

          {/* METODE */}
          <div className="reg-field">
            <label>Metode pembayaran</label>
            <div className="payment-methods">
              {competition.bankName && (
                <div className="payment-method bank">
                  <span className="payment-method-icon">
                    <Landmark size={18} />
                  </span>
                  <div className="payment-method-body">
                    <small>Transfer bank</small>
                    <b className="bank-name">{competition.bankName}</b>
                    <span>a.n {competition.bankHolder}</span>
                  </div>
                  <div className="account-box">
                    <small>Nomor rekening</small>
                    <div className="account-row">
                      <b>{competition.bankNumber}</b>
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={copyAccount}
                        title="Salin nomor rekening"
                      >
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        {copied ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {competition.qris && (
                <div className="payment-method">
                  <span className="payment-method-icon">
                    <QrCode size={18} />
                  </span>
                  <div className="payment-method-body">
                    <small>Scan QRIS</small>
                    <a
                      href={`${import.meta.env.VITE_API_URL}/files/${competition.qris}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Lihat ukuran penuh"
                    >
                      <img
                        className="qris-img"
                        src={`${import.meta.env.VITE_API_URL}/files/${competition.qris}`}
                        alt="QRIS"
                      />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* UPLOAD */}
      <div className="reg-field">
        <label htmlFor="payment-proof">Bukti pembayaran</label>
        <ProofFileInput file={proofFile} onChange={onProofChange} onRemove={onProofRemove} />
      </div>

      <div className="payment-actions">
        <button type="button" className="cbt-btn" onClick={back}>
          <ArrowLeft size={16} />
          Kembali
        </button>

        <LoadingButton
          type="button"
          loading={loading}
          className="btn reg-submit"
          disabled={!proofFile || !competition}
          onClick={submit}
        >
          Kirim Pendaftaran
          <Send size={16} />
        </LoadingButton>
      </div>
    </div>
  );
}
