import { useEffect, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { id as localeId } from "date-fns/locale";
import type { RegisterForm } from "../pages/RegisterCompetition";
import toast from "react-hot-toast";
import StudentListInput from "./StudentListInput";
import SearchableDropdown from "./SearchableDropdown";
import { isStudentComplete } from "../helper/student";
import { getLevelTerms } from "../helper/levelTerms";
import { toLocalYMD } from "../helper/date";
import { ArrowRight, BadgePercent, Check, GraduationCap, Info, User, Users } from "lucide-react";

const REG_TYPES = [
  { type: "individual", title: "Individu", hint: "Daftar untuk diri sendiri", Icon: User },
  {
    type: "collective",
    title: "Kolektif",
    hint: "Daftarkan beberapa peserta sekaligus",
    Icon: Users,
  },
] as const;

export default function ParticipantForm({
  form,
  updateForm,
  levels,
  discountInfo,
  school,
  lockCollective = false,
  hasCollectiveLevels = [],
  self,
  selfParticipant = false,
  individualRejected = false,
  canIncludeSelf = false,
  next,
}: {
  form: RegisterForm;
  updateForm: (d: Partial<RegisterForm>) => void;
  // Jenjang yang tersedia di lomba ini (mis. ["SD", "SMP"])
  levels: string[];
  // Keterangan diskon rombongan, null kalau lomba tidak punya diskon
  discountInfo: string | null;
  // Sekolah pendaftar (dari akun) - dipakai untuk semua siswa kolektif
  school?: string | null;
  // Akun sudah terdaftar individu: pilihan "Individu" disembunyikan
  lockCollective?: boolean;
  // Jenjang yang sudah punya rombongan kolektif milik akun ini
  hasCollectiveLevels?: string[];
  // Akun pendaftar, untuk baris "kamu" di daftar siswa kolektif
  self?: { name: string; username: string; birthDate?: string | null } | null;
  // Pendaftar sudah jadi peserta lomba ini (individu menunggu/diterima, atau
  // sudah ikut di rombongan lain) - tampil di daftar tapi tidak ditagih lagi
  selfParticipant?: boolean;
  // Pendaftaran individu pendaftar ditolak - boleh pindah ikut rombongan
  individualRejected?: boolean;
  // Boleh mencentang "Saya juga ikut sebagai peserta" (bukan admin, belum peserta)
  canIncludeSelf?: boolean;
  next: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showStudentErrors, setShowStudentErrors] = useState(false);

  const isCollective = form.type === "collective";
  const singleLevel = levels.length === 1 ? levels[0] : null;
  const usedLevels = isCollective ? hasCollectiveLevels : [];
  const terms = getLevelTerms(form.level);
  const includeSelf = isCollective && canIncludeSelf && form.includeSelf;
  const needSelfBirthDate = includeSelf && !self?.birthDate;
  // Jumlah yang ditagih: siswa yang diinput + pendaftar kalau ikut
  const billedCount = form.students.length + (includeSelf ? 1 : 0);
  const showSelfRow = isCollective && Boolean(self) && (selfParticipant || includeSelf);

  // Jenjang otomatis terisi kalau hanya ada satu pilihan, dan dikosongkan
  // kalau pilihan sebelumnya tidak tersedia lagi (mis. ganti ke kolektif).
  useEffect(() => {
    if (singleLevel && form.level !== singleLevel) updateForm({ level: singleLevel });
    else if (!singleLevel && form.level && !levels.includes(form.level)) updateForm({ level: "" });
  }, [singleLevel, form.level, levels, updateForm]);

  const validate = () => {
    const e: Record<string, string> = {};

    if (!form.level) e.level = "Jenjang wajib dipilih";
    if (!form.mentorName.trim()) e.mentorName = `Nama ${terms.mentor} wajib diisi`;
    if (!school && !form.school.trim()) e.school = `Nama ${terms.school} wajib diisi`;
    if (isCollective && !form.students.every(isStudentComplete)) {
      e.students = `Nama dan tanggal lahir semua ${terms.student} wajib diisi`;
    }
    if (needSelfBirthDate && !form.selfBirthDate) e.selfBirthDate = "Tanggal lahirmu wajib diisi";

    setErrors(e);
    setShowStudentErrors(isCollective);

    if (Object.keys(e).length > 0) {
      toast.error("Masih ada data yang belum diisi");
      return;
    }

    next();
  };

  return (
    <div className="card form-control register-active">
      <div className="title">Data Peserta</div>

      {/* JENIS PENDAFTARAN */}
      {lockCollective ? (
        <div className="info-note with-icon">
          <Info size={18} />
          <span>
            {individualRejected
              ? 'Bukti bayar pendaftaran individumu ditolak. Kamu bisa ikut lewat rombongan ini (centang "Saya juga ikut sebagai peserta"), atau upload ulang bukti di halaman detail lomba.'
              : `Kamu sudah terdaftar sebagai peserta di lomba ini. Di sini kamu bisa mendaftarkan ${terms.student} lain secara kolektif.`}
          </span>
        </div>
      ) : (
        <div className="reg-field">
          <label>Jenis Pendaftaran</label>
          <div className="reg-type-toggle" role="radiogroup">
            {REG_TYPES.map(({ type, title, hint, Icon }) => {
              const active = form.type === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={active ? "active" : ""}
                  onClick={() => updateForm({ type })}
                >
                  <span className="reg-type-icon">
                    <Icon size={20} />
                  </span>
                  <span className="reg-type-text">
                    <b>{title}</b>
                    <span>{hint}</span>
                  </span>
                  <span className="reg-type-check">{active && <Check size={14} />}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* JENJANG */}
      <div className="reg-field">
        <label htmlFor="level">Jenjang</label>
        {levels.length === 0 ? (
          // Semua jenjang sudah punya rombongan milik akun ini
          <div className="warn-note">
            <Info size={16} />
            <span>
              Semua jenjang lomba ini sudah punya pendaftaran kolektif. Tambah peserta lewat halaman
              pendaftaran kolektif yang sudah ada.
            </span>
          </div>
        ) : singleLevel ? (
          // Hanya satu jenjang yang bisa dipilih: cukup ditampilkan
          <div id="level" className="level-fixed">
            <GraduationCap size={18} />
            <b>{singleLevel}</b>
            <span>
              {isCollective && usedLevels.length > 0
                ? "Jenjang yang belum punya rombongan"
                : `Lomba ini khusus jenjang ${singleLevel}`}
            </span>
          </div>
        ) : (
          <SearchableDropdown
            id="level"
            placeholder="Pilih jenjang"
            invalid={Boolean(errors.level)}
            value={form.level}
            onChange={(level) => updateForm({ level })}
            options={levels.map((level) => ({ value: level, label: level }))}
          />
        )}
        {isCollective && levels.length > 0 && (
          <small className="form-hint">
            Semua peserta dalam satu pendaftaran kolektif harus satu jenjang.
            {usedLevels.length > 0 &&
              ` Jenjang ${usedLevels.join(", ")} sudah punya rombongan — tambah pesertanya di halaman pendaftaran kolektif.`}
          </small>
        )}
        {errors.level && !singleLevel && <div className="field-error">{errors.level}</div>}
      </div>

      {/* GURU / DOSEN PEMBIMBING */}
      <div className="reg-field">
        <label htmlFor="mentorName">Nama {terms.Mentor}</label>
        <input
          id="mentorName"
          className={errors.mentorName ? "input-error" : ""}
          type="text"
          placeholder={`Nama ${terms.mentor}`}
          value={form.mentorName}
          onChange={(e) => updateForm({ mentorName: e.target.value })}
        />
        {errors.mentorName && <div className="field-error">{errors.mentorName}</div>}
      </div>

      {/* SEKOLAH: hanya untuk akun yang belum punya nama sekolah (mis. akun admin);
          setelah pendaftaran berhasil, nama sekolah tersimpan ke akun */}
      {!school && (
        <div className="reg-field">
          <label htmlFor="school">Nama {terms.School}</label>
          <input
            id="school"
            className={errors.school ? "input-error" : ""}
            type="text"
            placeholder={
              isCollective ? `Nama ${terms.school} ${terms.student}` : `Nama ${terms.school} kamu`
            }
            value={form.school}
            onChange={(e) => {
              updateForm({ school: e.target.value });
              if (errors.school) setErrors((prev) => ({ ...prev, school: "" }));
            }}
          />
          {errors.school ? (
            <div className="field-error">{errors.school}</div>
          ) : (
            <small className="form-hint">
              Akunmu belum punya nama {terms.school}.{" "}
              {isCollective
                ? `Isi ${terms.school} asal semua ${terms.student}`
                : `Isi ${terms.school}mu`}
              , nanti otomatis tersimpan ke akun jadi cukup sekali.
            </small>
          )}
        </div>
      )}

      {/* DAFTAR SISWA (KOLEKTIF) */}
      {isCollective && (
        <div className="reg-field">
          <div className="reg-field-head">
            <label>Data {terms.Student}</label>
            <span className="student-count">
              {billedCount} {terms.student}
            </span>
          </div>
          {school && (
            <small className="form-hint">
              {terms.School} semua {terms.student} mengikuti akun pendaftar: <b>{school}</b>
            </small>
          )}

          {/* Pendaftar ikut sebagai peserta (opsional) */}
          {canIncludeSelf && (
            <label className={`self-toggle ${form.includeSelf ? "active" : ""}`}>
              <input
                type="checkbox"
                checked={form.includeSelf}
                onChange={(e) => updateForm({ includeSelf: e.target.checked })}
              />
              <span className="self-toggle-box">{form.includeSelf && <Check size={14} />}</span>
              <span className="self-toggle-text">
                <b>Saya juga ikut sebagai peserta</b>
                <span>
                  Akunmu ikut didaftarkan sebagai {terms.student} dan dihitung dalam pembayaran.
                  Kosongkan kalau kamu hanya mendaftarkan (mis. {terms.mentor.split(" ")[0]}
                  /perwakilan).
                </span>
              </span>
            </label>
          )}

          {showSelfRow && self && (
            <div className="student-row self-row">
              <span className="student-no">1</span>
              {selfParticipant || self.birthDate ? (
                // Data diri sudah lengkap: satu kartu ringkas (nama + tanggal
                // lahir) selebar kolom input, bukan dua kotak terpisah
                <div className="self-row-card">
                  <div className="self-row-main">
                    <b>{self.name}</b>
                    <span className="self-tag">Kamu</span>
                  </div>
                  <span className="self-row-meta">
                    {[
                      self.birthDate &&
                        `Lahir ${new Date(self.birthDate).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          timeZone: "Asia/Jakarta",
                        })}`,
                      selfParticipant && "Sudah terdaftar, tidak ditagih lagi",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              ) : (
                <>
                  <div className="self-row-name">
                    <b>{self.name}</b>
                    <span className="self-tag">Kamu</span>
                  </div>
                  <DatePicker
                    selected={
                      form.selfBirthDate ? new Date(`${form.selfBirthDate}T00:00:00`) : null
                    }
                    onChange={(date: Date | null) =>
                      updateForm({ selfBirthDate: date ? toLocalYMD(date) : "" })
                    }
                    locale={localeId}
                    dateFormat="dd/MM/yyyy"
                    placeholderText="Tanggal lahirmu"
                    maxDate={new Date()}
                    showYearDropdown
                    showMonthDropdown
                    dropdownMode="select"
                    className={errors.selfBirthDate && !form.selfBirthDate ? "input-error" : ""}
                    title="Tanggal lahirmu"
                  />
                  <span className="self-row-spacer" aria-hidden="true" />
                </>
              )}
            </div>
          )}

          <StudentListInput
            students={form.students}
            onChange={(students) => updateForm({ students })}
            showErrors={showStudentErrors}
            startNumber={showSelfRow ? 2 : 1}
            noun={terms.student}
          />
          {discountInfo && (
            <div className="info-note with-icon">
              <BadgePercent size={18} />
              <span>{discountInfo}</span>
            </div>
          )}
          <small className="form-hint with-icon">
            <Info size={14} />
            Username & password tiap {terms.student} dibuat otomatis setelah pembayaran di-ACC
            admin.{includeSelf && " Kamu tetap memakai akunmu sendiri."}
          </small>
          {errors.selfBirthDate && !form.selfBirthDate && (
            <div className="field-error">{errors.selfBirthDate}</div>
          )}
          {errors.students && !form.students.every(isStudentComplete) && (
            <div className="field-error">{errors.students}</div>
          )}
        </div>
      )}

      <button type="button" className="btn reg-submit" onClick={validate}>
        Lanjut ke Pembayaran
        <ArrowRight size={18} />
      </button>
    </div>
  );
}
