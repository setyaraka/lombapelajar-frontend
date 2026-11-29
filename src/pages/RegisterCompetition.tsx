import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Stepper from "../components/Stepper";
import ParticipantForm from "../components/ParticipantForm";
import PaymentForm from "../components/PaymentForm";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { emptyStudent } from "../helper/student";
import { createRegistration } from "../services/registration.service";
import { getCompetition, type DiscountType } from "../services/competition.service";
import { CollectiveAPI, type StudentInput } from "../services/collective.service";
import { uploadProofFile } from "../services/payment.service";
import { getErrorMessage } from "../helper/errorHandler";
import {
  buildWhatsAppLink,
  calculateCollectiveTotal,
  describeDiscount,
  formatRupiah,
} from "../helper/pricing";
import { useAuth } from "../auth/useAuth";
import toast from "react-hot-toast";

export type RegistrationType = "individual" | "collective";

export type RegisterForm = {
  type: RegistrationType;
  level: string;
  mentorName: string;
  students: StudentInput[];
  paymentProof?: File | null;
};

type CompetitionPaymentInfo = {
  id: string;
  title: string;
  price: number;
  level: string[];
  whatsapp: string | null;
  bankName?: string | null;
  bankNumber?: string | null;
  bankHolder?: string | null;
  qris?: string | null;
  discountEnabled: boolean;
  discountMinStudents: number | null;
  discountType: DiscountType | null;
  discountValue: number | null;
};

type SubmitResult = { type: RegistrationType; totalAmount: number; groupId?: string };

export default function RegisterCompetition() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [competition, setCompetition] = useState<CompetitionPaymentInfo | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const [form, setForm] = useState<RegisterForm>({
    type: searchParams.get("type") === "collective" ? "collective" : "individual",
    level: "",
    mentorName: "",
    students: [emptyStudent()],
    paymentProof: null,
  });

  const updateForm = (data: Partial<RegisterForm>) => setForm((prev) => ({ ...prev, ...data }));

  // LOAD COMPETITION DETAIL
  useEffect(() => {
    if (!id) return;

    const load = async () => {
      try {
        const c = await getCompetition(id);

        setCompetition({
          id: c.id,
          title: c.title,
          price: c.price,
          level: c.level,
          whatsapp: c.whatsapp,
          bankName: c.bankName,
          bankNumber: c.bankNumber,
          bankHolder: c.bankHolder,
          qris: c.qris,
          discountEnabled: c.discountEnabled,
          discountMinStudents: c.discountMinStudents,
          discountType: c.discountType,
          discountValue: c.discountValue,
        });
        // Kalau lomba hanya punya satu jenjang, langsung pilihkan
        if (c.level.length === 1) setForm((prev) => ({ ...prev, level: c.level[0] }));
      } catch {
        toast.error("Lomba tidak ditemukan");
        navigate("/");
      }
    };

    load();
  }, [id, navigate]);

  const pricing = useMemo(() => {
    if (!competition) return null;
    if (form.type === "individual") {
      return {
        unitPrice: competition.price,
        discountPerStudent: 0,
        totalAmount: competition.price,
      };
    }
    return calculateCollectiveTotal(competition, form.students.length);
  }, [competition, form.type, form.students.length]);

  const submit = async () => {
    if (!id || !competition || !form.paymentProof || !pricing) return;

    try {
      setLoading(true);

      const fileKey = await uploadProofFile(form.paymentProof);

      if (form.type === "individual") {
        await createRegistration(id, {
          level: form.level,
          mentorName: form.mentorName.trim(),
          fileKey,
        });
        setResult({ type: "individual", totalAmount: pricing.totalAmount });
      } else {
        const group = await CollectiveAPI.create(id, {
          level: form.level,
          mentorName: form.mentorName.trim(),
          students: form.students.map((s) => ({ name: s.name.trim(), birthDate: s.birthDate })),
          fileKey,
        });
        // Pakai total dari backend (sumber kebenaran harga)
        setResult({
          type: "collective",
          totalAmount: group.payments[0]?.totalAmount ?? pricing.totalAmount,
          groupId: group.id,
        });
      }

      toast.success("Pendaftaran berhasil dikirim!");
      setStep(3);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const priceDetail =
    pricing && form.type === "collective" ? (
      <div className="price-summary">
        <div>
          <span>
            {form.students.length} siswa x {formatRupiah(pricing.unitPrice)}
          </span>
          <span>{formatRupiah(pricing.unitPrice * form.students.length)}</span>
        </div>
        {pricing.discountPerStudent > 0 && (
          <div className="discount">
            <span>Diskon rombongan ({formatRupiah(pricing.discountPerStudent)} / siswa)</span>
            <span>- {formatRupiah(pricing.discountPerStudent * form.students.length)}</span>
          </div>
        )}
      </div>
    ) : null;

  const waLink = competition
    ? buildWhatsAppLink(
        competition.whatsapp,
        `Halo admin, saya ${user?.name ?? ""} sudah mendaftar ${
          result?.type === "collective" ? `kolektif (${form.students.length} siswa) ` : ""
        }lomba "${competition.title}" dan mengunggah bukti pembayaran sebesar ${formatRupiah(
          result?.totalAmount ?? 0
        )}. Mohon dicek, terima kasih.`
      )
    : null;

  return (
    <div className="layout-page">
      <Header />

      <div className="container">
        {/* HEADER INFO */}
        <div className="card event-card">
          <div className="event-info">
            <h2>{competition?.title ?? "Memuat lomba..."}</h2>
            <div className="event-meta">
              <span className="badge">
                {form.type === "collective" ? "Pendaftaran Kolektif" : "Peserta"}
              </span>
              <span>Lengkapi data dengan benar</span>
            </div>
          </div>

          <div className="deadline">
            <small>Status</small>
            <b>{step === 3 ? "Terkirim" : loading ? "Memproses..." : "Belum dikirim"}</b>
          </div>
        </div>

        {step < 3 && (
          <>
            {/* STEP INFO */}
            <div className="register-status">
              Langkah {step} dari 2 • {step === 1 ? "Isi Data Peserta" : "Upload Pembayaran"}
            </div>

            <Stepper step={step} />
          </>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <ParticipantForm
            form={form}
            updateForm={updateForm}
            levels={competition?.level ?? []}
            discountInfo={competition ? describeDiscount(competition) : null}
            school={user?.school}
            next={() => setStep(2)}
          />
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <PaymentForm
            competition={competition}
            totalAmount={pricing?.totalAmount ?? 0}
            priceDetail={priceDetail}
            proofFile={form.paymentProof}
            onProofChange={(file) => updateForm({ paymentProof: file })}
            back={() => setStep(1)}
            submit={submit}
            loading={loading}
          />
        )}

        {/* STEP 3: BERHASIL */}
        {step === 3 && result && (
          <div className="card form-control register-active success-box">
            <div className="title">Pendaftaran Terkirim</div>
            <p>
              Bukti pembayaran sebesar <b>{formatRupiah(result.totalAmount)}</b> sudah kami terima
              dan menunggu verifikasi admin.
              {result.type === "collective" &&
                " Setelah di-ACC, username & password tiap siswa bisa dilihat dan diunduh di halaman pendaftaran kolektif."}
            </p>
            <p>Agar lebih cepat diproses, konfirmasi pembayaran ke admin lewat WhatsApp.</p>

            <div className="success-actions">
              {waLink && (
                <a className="btn approve" href={waLink} target="_blank" rel="noopener noreferrer">
                  Konfirmasi via WhatsApp
                </a>
              )}
              {result.groupId ? (
                <Link className="btn secondary" to={`/collective/${result.groupId}`}>
                  Lihat Pendaftaran Kolektif
                </Link>
              ) : (
                <Link className="btn secondary" to={`/competition/${id}`}>
                  Kembali ke Detail Lomba
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
