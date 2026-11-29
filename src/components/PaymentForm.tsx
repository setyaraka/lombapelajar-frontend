import type { ReactNode } from "react";
import LoadingButton from "./LoadingButton";
import ProofFileInput from "./ProofFileInput";
export type CompetitionPaymentInfo = {
  title: string;
  price: number;
  bankName?: string | null;
  bankNumber?: string | null;
  bankHolder?: string | null;
  qris?: string | null;
};

export default function PaymentForm({
  competition,
  totalAmount,
  priceDetail,
  proofFile,
  onProofChange,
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
  back: () => void;
  submit: () => void;
  loading: boolean;
}) {
  const formatRupiah = (n?: number) => (n ? `Rp ${n.toLocaleString("id-ID")}` : "-");

  return (
    <div className="card form-control register-active">
      <div className="title">Pembayaran</div>

      <div className="bank-box">
        {competition ? (
          <>
            <p style={{ marginBottom: 10, fontWeight: 500 }}>
              Silakan pilih salah satu metode pembayaran berikut:
            </p>

            <div className="grid">
              {competition.bankName && (
                <div className="method-box">
                  <div style={{ fontSize: 13, color: "#64748b", marginBottom: 4 }}>
                    Transfer Bank:
                  </div>
                  <b>
                    {competition.bankName} - {competition.bankNumber}
                  </b>
                  <br />
                  a.n {competition.bankHolder}
                </div>
              )}

              {competition.qris && (
                <div className="method-box">
                  <div style={{ fontSize: 13, color: "#64748b", marginBottom: 8 }}>Scan QRIS:</div>
                  <img
                    src={`${import.meta.env.VITE_API_URL}/files/${competition.qris}`}
                    alt="QRIS"
                    style={{
                      maxWidth: "50%",
                      borderRadius: 12,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    }}
                  />
                </div>
              )}
            </div>

            <div style={{ marginTop: 15, paddingTop: 15, borderTop: "1px dashed #ddd" }}>
              {priceDetail}
              Total Biaya:{" "}
              <b style={{ color: "var(--primary)", fontSize: 18 }}>{formatRupiah(totalAmount)}</b>
            </div>
          </>
        ) : (
          <>Memuat informasi pembayaran...</>
        )}
      </div>

      {/* UPLOAD */}
      <label>Upload Bukti Pembayaran</label>
      <ProofFileInput file={proofFile} onChange={onProofChange} />

      <div className="competitions-footer mt-2">
        <button type="button" className="btn secondary" onClick={back}>
          Kembali
        </button>

        <LoadingButton
          type="button"
          loading={loading}
          className="btn edit"
          disabled={!proofFile || !competition}
          onClick={submit}
        >
          Kirim Pendaftaran
        </LoadingButton>
      </div>
    </div>
  );
}
