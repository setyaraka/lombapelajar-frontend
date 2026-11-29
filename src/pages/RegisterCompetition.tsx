import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Stepper from "../components/Stepper";
import { Skeleton } from "../components/Skeleton";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, MessageCircle } from "lucide-react";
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
import { getLevelTerms } from "../helper/levelTerms";
import toast from "react-hot-toast";

export type RegistrationType = "individual" | "collective";

export type RegisterForm = {
  type: RegistrationType;
  level: string;
  mentorName: string;
  // Nama sekolah, hanya diisi kalau akun belum punya sekolah (disimpan ke akun)
  school: string;
  students: StudentInput[];
  // Kolektif: pendaftar ikut sebagai peserta (akunnya sendiri, ikut ditagih)
  includeSelf: boolean;
  // Diisi kalau includeSelf dan akun belum punya tanggal lahir ("YYYY-MM-DD")
  selfBirthDate: string;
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
  const { user, updateUser } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [competition, setCompetition] = useState<CompetitionPaymentInfo | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  // Akun ini sudah punya pendaftaran individu di lomba ini -> hanya kolektif
  const [hasIndividual, setHasIndividual] = useState(false);
  // Pendaftaran individu akun ini ditolak -> boleh pindah ikut rombongan
  const [individualRejected, setIndividualRejected] = useState(false);
  // Akun ini sudah ikut sebagai peserta di salah satu rombongannya (lomba ini)
  const [selfInGroup, setSelfInGroup] = useState(false);
  // Jenjang yang sudah punya rombongan kolektif milik akun ini di lomba ini
  const [usedCollectiveLevels, setUsedCollectiveLevels] = useState<string[]>([]);

  const [form, setForm] = useState<RegisterForm>({
    type: searchParams.get("type") === "collective" ? "collective" : "individual",
    level: "",
    mentorName: "",
    school: "",
    students: [emptyStudent()],
    includeSelf: false,
    selfBirthDate: "",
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
        // Pendaftaran sebelumnya milik akun ini: dipakai untuk mengisi otomatis
        // nama pembimbing, mengunci mode kolektif, dan menyaring jenjang.
        const myGroups = await CollectiveAPI.listMine().catch(() => []);
        const individual = c.registrations?.[0];
        const groupsHere = myGroups.filter((g) => g.competition.id === c.id);
        const usedLevels = groupsHere.map((g) => g.level);
        const previousMentor = individual?.mentorName || myGroups[0]?.mentorName || "";

        setHasIndividual(Boolean(individual));
        setIndividualRejected(individual?.status === "REJECTED");
        setSelfInGroup(groupsHere.some((g) => g.students.some((st) => st.isRegistrant)));
        setUsedCollectiveLevels(usedLevels);
        setForm((prev) => ({
          ...prev,
          type:
            individual || groupsHere.some((g) => g.students.some((st) => st.isRegistrant))
              ? "collective"
              : prev.type,
          mentorName: prev.mentorName || previousMentor,
          // Kalau lomba hanya punya satu jenjang, langsung pilihkan
          level: c.level.length === 1 ? c.level[0] : prev.level,
        }));
      } catch {
        toast.error("Lomba tidak ditemukan");
        navigate("/");
      }
    };

    load();
  }, [id, navigate]);

  // Sudah jadi peserta lomba ini: individu yang tidak ditolak, atau sudah
  // ikut di rombongan lain. Baris "kamu" tetap tampil tapi tidak ditagih.
  const selfParticipant = (hasIndividual && !individualRejected) || selfInGroup;
  // Admin (superadmin) juga boleh ikut sebagai peserta, mis. untuk uji coba
  const canIncludeSelf = !selfParticipant;
  const includeSelf = form.type === "collective" && canIncludeSelf && form.includeSelf;
  const collectiveCount = form.students.length + (includeSelf ? 1 : 0);
  const terms = getLevelTerms(form.level);

  const pricing = useMemo(() => {
    if (!competition) return null;
    if (form.type === "individual") {
      return {
        unitPrice: competition.price,
        discountPerStudent: 0,
        totalAmount: competition.price,
      };
    }
    return calculateCollectiveTotal(competition, collectiveCount);
  }, [competition, form.type, collectiveCount]);

  const submit = async () => {
    if (!id || !competition || !form.paymentProof || !pricing) return;

    try {
      setLoading(true);

      const fileKey = await uploadProofFile(form.paymentProof);
      // Nama sekolah dari form hanya dikirim kalau akun belum punya
      const schoolInput = user?.school ? undefined : form.school.trim();

      if (form.type === "individual") {
        await createRegistration(id, {
          level: form.level,
          mentorName: form.mentorName.trim(),
          fileKey,
          school: schoolInput,
        });
        setResult({ type: "individual", totalAmount: pricing.totalAmount });
      } else {
        const group = await CollectiveAPI.create(id, {
          level: form.level,
          mentorName: form.mentorName.trim(),
          students: form.students.map((s) => ({ name: s.name.trim(), birthDate: s.birthDate })),
          fileKey,
          school: schoolInput,
          includeSelf,
          selfBirthDate: includeSelf && !user?.birthDate ? form.selfBirthDate : undefined,
        });
        // Pakai total dari backend (sumber kebenaran harga)
        setResult({
          type: "collective",
          totalAmount: group.payments[0]?.totalAmount ?? pricing.totalAmount,
          groupId: group.id,
        });
      }

      // Backend menyimpan nama sekolah ke akun - samakan data user di memori
      if (schoolInput) updateUser({ school: schoolInput });
      if (includeSelf && !user?.birthDate && form.selfBirthDate) {
        updateUser({ birthDate: form.selfBirthDate });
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
            {collectiveCount} {terms.student} x {formatRupiah(pricing.unitPrice)}
            {includeSelf && " (termasuk kamu)"}
          </span>
          <span>{formatRupiah(pricing.unitPrice * collectiveCount)}</span>
        </div>
        {pricing.discountPerStudent > 0 && (
          <div className="discount">
            <span>
              Diskon rombongan ({formatRupiah(pricing.discountPerStudent)} / {terms.student})
            </span>
            <span>- {formatRupiah(pricing.discountPerStudent * collectiveCount)}</span>
          </div>
        )}
      </div>
    ) : null;

  const waLink = competition
    ? buildWhatsAppLink(
        competition.whatsapp,
        `Halo admin, saya ${user?.name ?? ""} sudah mendaftar ${
          result?.type === "collective" ? `kolektif (${collectiveCount} ${terms.student}) ` : ""
        }lomba "${competition.title}" dan mengunggah bukti pembayaran sebesar ${formatRupiah(
          result?.totalAmount ?? 0
        )}. Mohon dicek, terima kasih.`
      )
    : null;

  return (
    <div className="layout-page">
      <Header />

      <div className="container">
        {/* Kembali ke detail lomba (di halaman sukses sudah ada tombolnya sendiri) */}
        {step < 3 && (
          <Link className="back-link" to={`/competition/${id}`}>
            <ArrowLeft size={16} />
            Kembali ke detail lomba
          </Link>
        )}

        {/* HEADER INFO */}
        <div className="card event-card">
          <div className="event-info">
            <h2>
              {competition ? (
                competition.title
              ) : (
                <Skeleton width={260} height={30} radius={10} className="on-dark" />
              )}
            </h2>
            <div className="event-meta">
              <span className="badge">
                {form.type === "collective" ? "Pendaftaran Kolektif" : "Peserta"}
              </span>
              {step < 3 && <span>Lengkapi data dengan benar</span>}
            </div>
          </div>

          {step < 3 && (
            <div className="deadline">
              <small>Status</small>
              <b>{loading ? "Memproses..." : "Belum dikirim"}</b>
            </div>
          )}
        </div>

        {step < 3 && (
          <>
            <Stepper step={step} />
          </>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <ParticipantForm
            form={form}
            updateForm={updateForm}
            levels={
              form.type === "collective"
                ? (competition?.level ?? []).filter((lv) => !usedCollectiveLevels.includes(lv))
                : (competition?.level ?? [])
            }
            // Sudah jadi peserta (individu, atau ikut di rombongannya) -> hanya kolektif
            lockCollective={hasIndividual || selfInGroup}
            self={
              user ? { name: user.name, username: user.username, birthDate: user.birthDate } : null
            }
            selfParticipant={selfParticipant}
            individualRejected={hasIndividual && individualRejected && !selfInGroup}
            canIncludeSelf={canIncludeSelf}
            hasCollectiveLevels={usedCollectiveLevels}
            discountInfo={competition ? describeDiscount(competition, terms.student) : null}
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
            onProofRemove={() => updateForm({ paymentProof: null })}
            back={() => setStep(1)}
            submit={submit}
            loading={loading}
          />
        )}

        {/* STEP 3: BERHASIL */}
        {step === 3 && result && (
          <div className="card register-success">
            <span className="register-success-icon">
              <CheckCircle2 size={36} />
            </span>
            <h2>Pendaftaran terkirim!</h2>
            <p className="lead">
              Bukti pembayaran <b>{formatRupiah(result.totalAmount)}</b> sedang menunggu verifikasi
              admin.
            </p>

            <div className="register-next">
              <span className="register-next-title">Selanjutnya</span>
              <ol>
                <li className="current">
                  <span className="dot">
                    <Clock size={14} />
                  </span>
                  <div>
                    <b>Verifikasi admin</b>
                    <span>
                      Status pendaftaran bisa dicek di halaman{" "}
                      {result.type === "collective" ? "pendaftaran kolektif" : "detail lomba"}.
                    </span>
                  </div>
                </li>
                <li>
                  <span className="dot">2</span>
                  <div>
                    <b>
                      {result.type === "collective"
                        ? `Akun ${terms.student} dibuat`
                        : "Siap ikut lomba"}
                    </b>
                    <span>
                      {result.type === "collective"
                        ? `Setelah di-ACC, username & password tiap ${terms.student} bisa diunduh di halaman pendaftaran kolektif.${includeSelf ? " Kamu ikut lomba memakai akunmu sendiri." : ""}`
                        : "Setelah di-ACC, kamu bisa mengikuti lomba dari halaman detail lomba."}
                    </span>
                  </div>
                </li>
              </ol>
            </div>

            <div className="register-success-actions">
              {waLink && (
                <a className="btn-wa" href={waLink} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={18} />
                  Konfirmasi via WhatsApp
                </a>
              )}
              {result.groupId ? (
                <Link className="cbt-btn" to={`/collective/${result.groupId}`}>
                  Lihat Pendaftaran Kolektif
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <Link className="cbt-btn" to={`/competition/${id}`}>
                  Kembali ke Detail Lomba
                  <ArrowRight size={16} />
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
