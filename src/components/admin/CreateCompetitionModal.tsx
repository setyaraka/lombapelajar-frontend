import { useCallback, useEffect, useRef, useState } from "react";
import { isMahasiswa } from "../../helper/levelTerms";
import {
  createCompetition,
  getCompetition,
  updateCompetition,
} from "../../services/competition.service";
import imageCompression from "browser-image-compression";
import LoadingButton from "../LoadingButton";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { id } from "date-fns/locale";
import toast from "react-hot-toast";
import { toLocalYMD } from "../../helper/date";
import type { DiscountType } from "../../services/competition.service";
import { getErrorMessage } from "../../helper/errorHandler";
import ImageUploadField from "./ImageUploadField";
import SearchableDropdown from "../SearchableDropdown";
import PhoneInput from "../PhoneInput";
import { getPhoneError, toInternationalPhone } from "../../helper/phone";
import { Check, Plus, Trash2, X } from "lucide-react";
import { formatRupiah as rupiah, getDiscountPerStudent } from "../../helper/pricing";

type Props = {
  open: boolean;
  onClose: () => void;
  competitionId?: string | null;
  onSuccess?: () => void;
};

// Field form dengan label di atas input. Label tetap terlihat walau field
// sudah terisi (beda dengan placeholder), penting saat mode Edit.
function Field({
  label,
  htmlFor,
  required,
  hint,
  full,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`form-field${full ? " full" : ""}`}>
      <label htmlFor={htmlFor}>
        {label}
        {required && <span className="required">*</span>}
      </label>
      {children}
      {hint && <small className="form-hint">{hint}</small>}
    </div>
  );
}

// Bagian-bagian form, dipakai untuk navigasi samping (scroll-spy)
const SECTIONS = [
  { id: "info", label: "Informasi Lomba" },
  { id: "registration", label: "Pendaftaran & Biaya" },
  { id: "payment", label: "Pembayaran" },
  { id: "requirements", label: "Persyaratan" },
  { id: "timeline", label: "Timeline" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];
type SectionStatus = "complete" | "incomplete" | "optional";

export default function CreateCompetitionModal({ open, onClose, competitionId, onSuccess }: Props) {
  const defaultPoster = "/default-poster.png";
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [levels, setLevels] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  // Diskon rombongan untuk pendaftaran kolektif
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountMinStudents, setDiscountMinStudents] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("");

  const [requirements, setRequirements] = useState<string[]>([""]);
  const [timeline, setTimeline] = useState([{ title: "", startDate: "", endDate: "" }]);

  const [bankName, setBankName] = useState("");
  const [bankNumber, setBankNumber] = useState("");
  const [bankHolder, setBankHolder] = useState("");

  const [poster, setPoster] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  const [paymentMethods, setPaymentMethods] = useState<string[]>(["BANK"]);
  const [qris, setQris] = useState<File | null>(null);
  const [qrisPreview, setQrisPreview] = useState<string | null>(null);
  const [qrisUrl, setQrisUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(false);

  // Navigasi samping: section yang sedang terlihat di area scroll
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState<SectionId>("info");
  const navRef = useRef<HTMLElement>(null);
  // Setelah klik navigasi / fokus input, section aktif "dikunci" sebentar
  // supaya tidak langsung ditimpa oleh event scroll (mis. smooth scroll yang
  // tidak bisa sampai ke section pendek di bagian bawah). Dilepas begitu user
  // scroll sendiri (wheel / touch).
  const lockUntilRef = useRef(0);

  // Di HP navigasi berupa baris chip yang bisa digeser: pastikan chip aktif
  // selalu terlihat saat konten di-scroll.
  useEffect(() => {
    navRef.current
      ?.querySelector(".competition-nav-item.active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeSection]);

  const addRequirement = () => setRequirements([...requirements, ""]);
  const removeRequirement = (i: number) =>
    setRequirements(requirements.filter((_, idx) => idx !== i));

  const addTimeline = () => setTimeline([...timeline, { title: "", startDate: "", endDate: "" }]);
  const removeTimeline = (i: number) => setTimeline(timeline.filter((_, idx) => idx !== i));

  const formatRupiah = (value: string) => {
    if (!value) return "";

    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
    }).format(Number(value));
  };

  // Contoh perhitungan di bawah setting diskon, supaya admin langsung
  // melihat efek angka yang diisi (rumus sama dengan helper/pricing.ts).
  // Istilah peserta mengikuti jenjang yang dipilih: khusus mahasiswa ->
  // "mahasiswa", campuran dengan mahasiswa -> "peserta", selain itu "siswa".
  const noun =
    levels.length > 0 && levels.every((lv) => isMahasiswa(lv))
      ? "mahasiswa"
      : levels.some((lv) => isMahasiswa(lv))
        ? "peserta"
        : "siswa";
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  const discountExample = (() => {
    const count = Number(discountMinStudents);
    const unitPrice = Number(price);
    if (count < 2 || !unitPrice || !Number(discountValue)) {
      return `Isi harga, minimal ${noun}, dan besar potongan untuk melihat contoh perhitungan.`;
    }
    const perStudent = getDiscountPerStudent(
      {
        price: unitPrice,
        discountEnabled: true,
        discountMinStudents: count,
        discountType,
        discountValue: Number(discountValue),
      },
      count
    );
    return (
      `Contoh: daftar ${count} ${noun} × ${rupiah(unitPrice)} → potongan ${rupiah(perStudent)}/${noun} ` +
      `→ total ${rupiah((unitPrice - perStudent) * count)} (normal ${rupiah(unitPrice * count)}). ` +
      `${Noun} susulan tidak mendapat diskon.`
    );
  })();

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    setPrice(raw);
  };

  const resetForm = useCallback(() => {
    setTitle("");
    setCategory("");
    setLevels([]);
    setDeadline("");
    setPrice("");
    setPoster(null);
    setPreview(null);
    setDescription("");
    setWhatsapp("");

    setDiscountEnabled(false);
    setDiscountMinStudents("");
    setDiscountType("PERCENT");
    setDiscountValue("");

    setBankName("");
    setBankNumber("");
    setBankHolder("");

    setPaymentMethods(["BANK"]);
    setQris(null);
    setQrisPreview(null);
    setQrisUrl(null);

    setRequirements([""]);
    setTimeline([{ title: "", startDate: "", endDate: "" }]);
  }, []);

  const handleUpload = async (file: File) => {
    try {
      const compressedFile = await imageCompression(file, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });

      setPoster(compressedFile);

      const previewUrl = URL.createObjectURL(compressedFile);
      setPreview(previewUrl);
    } catch {
      toast.error("Gagal memproses gambar");
    }
  };

  const handleQrisUpload = async (file: File) => {
    try {
      const compressedFile = await imageCompression(file, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });

      setQris(compressedFile);

      const previewUrl = URL.createObjectURL(compressedFile);
      setQrisPreview(previewUrl);
    } catch {
      toast.error("Gagal memproses QRIS");
    }
  };

  const submit = async () => {
    const formData = new FormData();

    if (levels.length === 0) return toast.error("Pilih minimal satu jenjang!");
    if (paymentMethods.length === 0) return toast.error("Pilih minimal satu metode pembayaran!");

    if (paymentMethods.includes("BANK")) {
      if (!bankName || !bankNumber || !bankHolder) {
        return toast.error("Lengkapi data rekening bank!");
      }
    }

    if (paymentMethods.includes("QRIS")) {
      if (!qris && !qrisUrl) {
        return toast.error("Upload file QRIS!");
      }
    }

    const whatsappError = getPhoneError(whatsapp);
    if (whatsappError) {
      return toast.error(`Nomor WhatsApp panitia ${whatsappError}`);
    }

    if (discountEnabled) {
      if (Number(discountMinStudents) < 2) {
        return toast.error(`Minimal ${noun} untuk diskon harus 2 atau lebih`);
      }
      if (!Number(discountValue)) return toast.error("Isi nilai diskon!");
      if (discountType === "PERCENT" && Number(discountValue) > 100) {
        return toast.error("Diskon persen maksimal 100%");
      }
      if (discountType === "NOMINAL" && Number(discountValue) > Number(price)) {
        return toast.error("Diskon nominal tidak boleh melebihi harga pendaftaran");
      }
    }
    formData.append("discountEnabled", String(discountEnabled));
    formData.append("discountMinStudents", discountMinStudents);
    formData.append("discountType", discountType);
    formData.append("discountValue", discountValue);

    formData.append("title", title);
    formData.append("category", category);
    formData.append("level", JSON.stringify(levels));
    formData.append("deadline", deadline);
    formData.append("price", price);
    formData.append("description", description);
    formData.append("whatsapp", whatsapp);

    if (paymentMethods.includes("BANK")) {
      formData.append("bankName", bankName);
      formData.append("bankNumber", bankNumber);
      formData.append("bankHolder", bankHolder);
    } else {
      formData.append("bankName", "");
      formData.append("bankNumber", "");
      formData.append("bankHolder", "");
    }

    if (poster) {
      formData.append("poster", poster);
    } else {
      // "" = poster dihapus / tidak ada (backend menyimpannya sebagai null)
      formData.append("poster", posterUrl ?? "");
    }

    if (paymentMethods.includes("QRIS")) {
      if (qris) {
        formData.append("qris", qris);
      } else if (qrisUrl) {
        formData.append("qris", qrisUrl);
      }
    } else {
      formData.append("qris", "");
    }

    // Baris timeline yang benar-benar kosong diabaikan; baris yang baru terisi
    // sebagian (nama tanpa tanggal atau sebaliknya) harus dilengkapi dulu.
    const filledTimeline = timeline.filter((t) => t.title.trim() || t.startDate || t.endDate);
    const incomplete = filledTimeline.find((t) => !t.title.trim() || !t.startDate || !t.endDate);
    if (incomplete) {
      return toast.error(
        incomplete.title.trim()
          ? `Lengkapi periode tanggal untuk tahap "${incomplete.title.trim()}"`
          : "Isi nama tahap untuk setiap periode di Timeline"
      );
    }

    formData.append("requirements", JSON.stringify(requirements));
    formData.append(
      "timeline",
      JSON.stringify(filledTimeline.map((t) => ({ ...t, title: t.title.trim() })))
    );

    setLoading(true);
    try {
      if (competitionId) {
        await updateCompetition(competitionId, formData);
        toast.success("Lomba berhasil diupdate!");
      } else {
        await createCompetition(formData);
        toast.success("Lomba berhasil dibuat!");
      }

      onSuccess?.();
      onClose();
      resetForm();
      setPosterUrl(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = useCallback(() => {
    onClose();
    resetForm();
    setPosterUrl(null);
  }, [onClose, resetForm]);

  useEffect(() => {
    if (!open) return;
    contentRef.current?.scrollTo({ top: 0 });
    setActiveSection("info");
  }, [open, competitionId]);

  useEffect(() => {
    if (!open || !competitionId) return;

    const load = async () => {
      const data = await getCompetition(competitionId);

      setTitle(data.title);
      setCategory(data.category);
      setLevels(Array.isArray(data.level) ? data.level : [data.level]);
      setDeadline(data.deadline.slice(0, 10));
      setPrice(String(data.price));
      setPoster(null);
      setDescription(data.description || "");
      // Data lama bisa berformat "0812..."; disamakan ke "62812..."
      setWhatsapp(toInternationalPhone(data.whatsapp || ""));

      setDiscountEnabled(Boolean(data.discountEnabled));
      setDiscountMinStudents(data.discountMinStudents ? String(data.discountMinStudents) : "");
      setDiscountType(data.discountType ?? "PERCENT");
      setDiscountValue(data.discountValue ? String(data.discountValue) : "");

      setRequirements(data.requirements?.map((r) => r.text) || [""]);

      setTimeline(
        data.timelines?.map((t) => ({
          title: t.title,
          startDate: t.startDate.slice(0, 10),
          endDate: t.endDate.slice(0, 10),
        })) || [{ title: "", startDate: "", endDate: "" }]
      );

      setBankName(data.bankName || "");
      setBankNumber(data.bankNumber || "");
      setBankHolder(data.bankHolder || "");
      setQrisUrl(data.qris || null);

      const methods = [];
      if (data.bankName) methods.push("BANK");
      if (data.qris) methods.push("QRIS");
      setPaymentMethods(methods.length > 0 ? methods : ["BANK"]);

      setPoster(null);
      setPosterUrl(data.poster);
    };

    load();
  }, [open, competitionId]);

  useEffect(() => {
    if (!open) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, handleClose]);

  if (!open) return null;

  const posterSrc = preview
    ? preview
    : posterUrl
      ? `${import.meta.env.VITE_API_URL}/files/${posterUrl}`
      : defaultPoster;
  const qrisSrc = qrisPreview ? qrisPreview : `${import.meta.env.VITE_API_URL}/files/${qrisUrl}`;

  // Kelengkapan field wajib per section (indikator di navigasi samping).
  // Aturannya mengikuti validasi di submit().
  const timelinePartial = timeline.some(
    (t) =>
      (t.title.trim() || t.startDate || t.endDate) && !(t.title.trim() && t.startDate && t.endDate)
  );
  const sectionStatus: Record<SectionId, SectionStatus> = {
    info: title.trim() && category && levels.length > 0 ? "complete" : "incomplete",
    registration:
      deadline &&
      Number(price) > 0 &&
      (!discountEnabled || (Number(discountMinStudents) >= 2 && Number(discountValue) > 0))
        ? "complete"
        : "incomplete",
    payment:
      paymentMethods.length > 0 &&
      (!paymentMethods.includes("BANK") || (bankName && bankNumber && bankHolder)) &&
      (!paymentMethods.includes("QRIS") || qris || qrisUrl)
        ? "complete"
        : "incomplete",
    requirements: "optional",
    timeline: timelinePartial ? "incomplete" : "optional",
  };

  const activateSection = (sectionId: SectionId) => {
    lockUntilRef.current = Date.now() + 1000;
    setActiveSection(sectionId);
  };

  const scrollToSection = (sectionId: SectionId) => {
    const container = contentRef.current;
    const target = container?.querySelector<HTMLElement>(`[data-section="${sectionId}"]`);
    if (!container || !target) return;
    activateSection(sectionId);
    container.scrollTo({ top: target.offsetTop - 8, behavior: "smooth" });
  };

  // Section aktif = section terakhir yang judulnya sudah melewati "garis
  // acuan". Di tengah form garisnya 80px dari atas; mendekati dasar, garis
  // ikut turun sampai ke bawah area scroll, supaya section pendek di bagian
  // bawah (mis. Persyaratan) tetap mendapat giliran aktif.
  const handleContentScroll = () => {
    const container = contentRef.current;
    if (!container || Date.now() < lockUntilRef.current) return;

    const { scrollTop, clientHeight, scrollHeight } = container;
    const baseOffset = 80;
    const zone = clientHeight / 2;
    const distanceToBottom = scrollHeight - clientHeight - scrollTop;
    const progress = distanceToBottom < zone ? 1 - Math.max(distanceToBottom, 0) / zone : 0;
    const line = scrollTop + baseOffset + (clientHeight - baseOffset - 8) * progress;

    let current: SectionId = SECTIONS[0].id;
    for (const section of SECTIONS) {
      const el = container.querySelector<HTMLElement>(`[data-section="${section.id}"]`);
      if (el && el.offsetTop <= line) current = section.id;
    }
    setActiveSection((prev) => (prev === current ? prev : current));
  };

  // Fokus ke input mana pun ikut menyalakan section tempat input itu berada
  const handleContentFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const section = (e.target as HTMLElement).closest<HTMLElement>("[data-section]");
    if (section?.dataset.section) activateSection(section.dataset.section as SectionId);
  };

  const releaseSectionLock = () => {
    lockUntilRef.current = 0;
  };

  return (
    <div className="modal-overlay">
      <div className="modal large competition-modal">
        <div className="modal-header competition-modal-header">
          <div>
            <h2>{competitionId ? "Edit Lomba" : "Tambah Lomba"}</h2>
            <p>
              Kolom bertanda <span className="required">*</span> wajib diisi.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={handleClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body competition-body">
          <nav className="competition-nav" aria-label="Bagian form" ref={navRef}>
            <span className="competition-nav-title">Bagian form</span>
            {SECTIONS.map((section) => {
              const status = sectionStatus[section.id];
              return (
                <button
                  key={section.id}
                  type="button"
                  className={`competition-nav-item${activeSection === section.id ? " active" : ""}`}
                  onClick={() => scrollToSection(section.id)}
                  aria-current={activeSection === section.id ? "true" : undefined}
                >
                  <span>{section.label}</span>
                  {status === "complete" && (
                    <Check size={15} className="nav-status complete" aria-label="Lengkap" />
                  )}
                  {status === "incomplete" && (
                    <span className="nav-status incomplete" title="Belum lengkap" />
                  )}
                </button>
              );
            })}
            <div className="competition-nav-legend">
              <span>
                <Check size={13} className="nav-status complete" /> Kolom wajib lengkap
              </span>
              <span>
                <span className="nav-status incomplete" /> Ada kolom wajib yang kosong
              </span>
            </div>
          </nav>

          <div
            className="competition-content"
            ref={contentRef}
            onScroll={handleContentScroll}
            onFocus={handleContentFocus}
            onWheel={releaseSectionLock}
            onTouchMove={releaseSectionLock}
          >
            {/* ===== INFORMASI LOMBA ===== */}
            <section className="form-block" data-section="info">
              <div className="form-section-title">Informasi Lomba</div>
              <div className="form-grid">
                <Field label="Nama lomba" htmlFor="title" required>
                  <input
                    id="title"
                    placeholder="Contoh: Olimpiade Matematika 2026"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>

                <Field label="Kategori" htmlFor="category" required>
                  <SearchableDropdown
                    id="category"
                    placeholder="Pilih kategori"
                    value={category}
                    onChange={setCategory}
                    options={[
                      { value: "akademi", label: "Akademik" },
                      { value: "bahasa", label: "Bahasa" },
                      { value: "sains", label: "Sains" },
                    ]}
                  />
                </Field>

                <div className="checkbox-group-wrapper full">
                  <label>
                    Jenjang<span className="required">*</span>
                  </label>
                  <div className="checkbox-group">
                    {["SD", "SMP", "SMA", "MAHASISWA"].map((lv) => (
                      <label key={lv} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={levels.includes(lv)}
                          onChange={(e) => {
                            if (e.target.checked) setLevels([...levels, lv]);
                            else setLevels(levels.filter((l) => l !== lv));
                          }}
                        />
                        <span>{lv}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <Field label="Deskripsi" htmlFor="description" full>
                  <textarea
                    id="description"
                    placeholder="Jelaskan lomba secara singkat..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>

                <Field label="Poster lomba" htmlFor="poster" full>
                  <ImageUploadField
                    id="poster"
                    src={preview || posterUrl ? posterSrc : null}
                    alt={title || "Poster lomba"}
                    fallbackSrc={defaultPoster}
                    emptyText="Klik atau seret poster ke sini"
                    emptyHint="JPG / PNG · otomatis dikompres maks 1 MB"
                    onSelect={handleUpload}
                    onRemove={() => {
                      setPoster(null);
                      setPreview(null);
                      setPosterUrl(null);
                    }}
                  />
                </Field>
              </div>
            </section>

            {/* ===== PENDAFTARAN & BIAYA ===== */}
            <section className="form-block" data-section="registration">
              <div className="form-section-title">Pendaftaran & Biaya</div>
              <div className="form-grid">
                <Field
                  label="Deadline pendaftaran"
                  htmlFor="deadline"
                  hint="Setelah tanggal ini peserta tidak bisa mendaftar atau upload ulang bukti."
                  required
                >
                  <div className="deadline-picker-cell">
                    <DatePicker
                      id="deadline"
                      selected={deadline ? new Date(deadline) : null}
                      onChange={(date: Date | null) => setDeadline(date ? toLocalYMD(date) : "")}
                      locale={id}
                      dateFormat="dd/MM/yyyy"
                      placeholderText="Pilih tanggal"
                      // Deadline tidak boleh sebelum hari ini (hari ini masih boleh,
                      // karena deadline berlaku sampai akhir hari WIB)
                      minDate={new Date()}
                      className="datepicker-input"
                      // Dirender di body supaya kalender tidak tertutup field lain
                      // di modal (mis. dropdown jenis diskon)
                      portalId="datepicker-portal"
                    />
                  </div>
                </Field>

                <Field label={`Biaya pendaftaran per ${noun}`} htmlFor="price" required>
                  <div className="input-affix">
                    <span className="affix">Rp</span>
                    <input
                      id="price"
                      placeholder="Contoh: 50.000"
                      inputMode="numeric"
                      value={formatRupiah(price)}
                      onChange={handlePriceChange}
                    />
                  </div>
                </Field>

                <div className="checkbox-group-wrapper full">
                  <label>Diskon rombongan (pendaftaran kolektif)</label>
                  <div className="checkbox-group">
                    <label className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={discountEnabled}
                        onChange={(e) => setDiscountEnabled(e.target.checked)}
                      />
                      <span>Aktifkan diskon untuk lomba ini</span>
                    </label>
                  </div>
                </div>

                {discountEnabled && (
                  <div className="discount-settings full">
                    <div className="discount-row">
                      <div className="discount-field">
                        <label htmlFor="discountMinStudents">Minimal {noun}</label>
                        <input
                          id="discountMinStudents"
                          placeholder="Contoh: 10"
                          inputMode="numeric"
                          value={discountMinStudents}
                          onChange={(e) =>
                            setDiscountMinStudents(e.target.value.replace(/\D/g, ""))
                          }
                        />
                      </div>
                      <div className="discount-field">
                        <label htmlFor="discountType">Jenis potongan</label>
                        <SearchableDropdown
                          id="discountType"
                          value={discountType}
                          onChange={(v) => {
                            if (v === discountType) return;
                            setDiscountType(v as DiscountType);
                            // Nilai lama tidak relevan lagi (10% bukan Rp10)
                            setDiscountValue("");
                          }}
                          options={[
                            { value: "PERCENT", label: "Persen (%)" },
                            { value: "NOMINAL", label: `Nominal per ${noun} (Rp)` },
                          ]}
                        />
                      </div>
                      <div className="discount-field">
                        <label htmlFor="discountValue">Besar potongan</label>
                        <div className="input-affix">
                          {discountType === "NOMINAL" && <span className="affix">Rp</span>}
                          <input
                            id="discountValue"
                            placeholder={
                              discountType === "PERCENT" ? "Contoh: 10" : "Contoh: 5.000"
                            }
                            inputMode="numeric"
                            value={
                              discountType === "NOMINAL"
                                ? formatRupiah(discountValue)
                                : discountValue
                            }
                            onChange={(e) => setDiscountValue(e.target.value.replace(/\D/g, ""))}
                          />
                          {discountType === "PERCENT" && <span className="affix">%</span>}
                        </div>
                      </div>
                    </div>
                    <small className="form-hint">{discountExample}</small>
                  </div>
                )}
              </div>
            </section>

            {/* ===== PEMBAYARAN ===== */}
            <section className="form-block" data-section="payment">
              <div className="form-section-title">Pembayaran</div>
              <div className="form-grid">
                <div className="checkbox-group-wrapper full">
                  <label>
                    Metode pembayaran<span className="required">*</span>
                  </label>
                  <div className="checkbox-group">
                    {["BANK", "QRIS"].map((m) => (
                      <label key={m} className="checkbox-item">
                        <input
                          type="checkbox"
                          checked={paymentMethods.includes(m)}
                          onChange={() => {
                            if (paymentMethods.includes(m)) {
                              if (paymentMethods.length > 1) {
                                setPaymentMethods(paymentMethods.filter((item) => item !== m));
                              } else {
                                toast.error("Minimal pilih satu metode pembayaran");
                              }
                            } else {
                              setPaymentMethods([...paymentMethods, m]);
                            }
                          }}
                        />
                        <span>{m === "BANK" ? "Transfer Bank" : "QRIS"}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {paymentMethods.includes("BANK") && (
                  <>
                    <Field label="Nama bank" htmlFor="bankName" required full>
                      <input
                        id="bankName"
                        placeholder="Contoh: BCA"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      />
                    </Field>

                    <Field label="Nomor rekening" htmlFor="bankNumber" required>
                      <input
                        id="bankNumber"
                        placeholder="Contoh: 1234567890"
                        inputMode="numeric"
                        value={bankNumber}
                        onChange={(e) => setBankNumber(e.target.value)}
                      />
                    </Field>

                    <Field label="Atas nama rekening" htmlFor="bankHolder" required>
                      <input
                        id="bankHolder"
                        placeholder="Contoh: Panitia Lomba"
                        value={bankHolder}
                        onChange={(e) => setBankHolder(e.target.value)}
                      />
                    </Field>
                  </>
                )}

                {paymentMethods.includes("QRIS") && (
                  <Field label="Gambar QRIS" htmlFor="qris" required full>
                    <ImageUploadField
                      id="qris"
                      src={qrisPreview || qrisUrl ? qrisSrc : null}
                      alt="QRIS"
                      emptyText="Klik atau seret gambar QRIS ke sini"
                      emptyHint="JPG / PNG · otomatis dikompres maks 1 MB"
                      onSelect={handleQrisUpload}
                      onRemove={() => {
                        setQris(null);
                        setQrisPreview(null);
                        setQrisUrl(null);
                      }}
                    />
                  </Field>
                )}

                <Field
                  label="Nomor WhatsApp panitia"
                  htmlFor="whatsapp"
                  hint="Opsional. 9–12 digit setelah +62, diawali 8. Dipakai tombol 'Konfirmasi via WhatsApp' setelah peserta upload bukti bayar."
                  full
                >
                  <PhoneInput id="whatsapp" value={whatsapp} onChange={setWhatsapp} />
                </Field>
              </div>
            </section>

            {/* ===== PERSYARATAN ===== */}
            <section className="form-block form-list-section" data-section="requirements">
              <div className="form-section-head">
                <div className="form-section-title">Persyaratan</div>
                <small className="form-hint">Satu syarat per baris.</small>
              </div>
              <div className="form-list">
                {requirements.map((r, i) => (
                  <div key={i} className="form-list-row">
                    <span className="form-list-no">{i + 1}</span>
                    <input
                      placeholder="Contoh: Siswa aktif SD/SMP/SMA"
                      aria-label={`Syarat ${i + 1}`}
                      value={r}
                      onChange={(e) => {
                        const copy = [...requirements];
                        copy[i] = e.target.value;
                        setRequirements(copy);
                      }}
                    />
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => removeRequirement(i)}
                      aria-label={`Hapus syarat ${i + 1}`}
                      title="Hapus"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className="add-link" onClick={addRequirement}>
                <Plus size={16} /> Tambah syarat
              </button>
            </section>

            {/* ===== TIMELINE ===== */}
            <section className="form-block form-list-section" data-section="timeline">
              <div className="form-section-head">
                <div className="form-section-title">Timeline</div>
                <small className="form-hint">
                  Isi nama tahap dan periode tanggalnya, mis. "Pendaftaran" 1–30 November.
                </small>
              </div>
              <div className="form-list">
                {timeline.map((t, i) => (
                  <div key={i} className="form-list-row timeline-row">
                    <span className="form-list-no">{i + 1}</span>
                    <input
                      placeholder="Nama tahap, mis. Pendaftaran"
                      aria-label={`Nama tahap ${i + 1}`}
                      value={t.title}
                      onChange={(e) => {
                        const copy = [...timeline];
                        copy[i].title = e.target.value;
                        setTimeline(copy);
                      }}
                    />
                    <div className="form-list-date">
                      <DatePicker
                        portalId="datepicker-portal"
                        // Jadwal timeline tidak boleh sebelum hari ini
                        minDate={new Date()}
                        selectsRange={true}
                        startDate={t.startDate ? new Date(t.startDate) : undefined}
                        endDate={t.endDate ? new Date(t.endDate) : undefined}
                        onChange={(update: [Date | null, Date | null]) => {
                          const [start, end] = update;
                          const copy = [...timeline];
                          copy[i].startDate = start ? toLocalYMD(start) : "";
                          copy[i].endDate = end ? toLocalYMD(end) : "";
                          setTimeline(copy);
                        }}
                        locale={id}
                        dateFormat="dd/MM/yyyy"
                        placeholderText="Pilih rentang tanggal"
                        className="datepicker-input"
                      />
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => removeTimeline(i)}
                      aria-label={`Hapus tahap ${i + 1}`}
                      title="Hapus"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className="add-link" onClick={addTimeline}>
                <Plus size={16} /> Tambah tahap
              </button>
            </section>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn secondary" onClick={handleClose}>
            Batal
          </button>
          <LoadingButton loading={loading} className="btn approve" onClick={submit}>
            Simpan
          </LoadingButton>
        </div>
      </div>
    </div>
  );
}
