import { useState } from "react";
import type { RegisterForm } from "../pages/RegisterCompetition";
import toast from "react-hot-toast";
import StudentListInput from "./StudentListInput";
import { isStudentComplete } from "../helper/student";

export default function ParticipantForm({
  form,
  updateForm,
  levels,
  discountInfo,
  school,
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
  next: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showStudentErrors, setShowStudentErrors] = useState(false);

  const isCollective = form.type === "collective";

  const validate = () => {
    const e: Record<string, string> = {};

    if (!form.level) e.level = "Jenjang wajib dipilih";
    if (!form.mentorName.trim()) e.mentorName = "Nama guru pembimbing wajib diisi";
    if (isCollective && !form.students.every(isStudentComplete)) {
      e.students = "Nama dan tanggal lahir semua siswa wajib diisi";
    }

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
      <div className="mb-3">
        <label>Jenis Pendaftaran</label>
        <div className="reg-type-toggle">
          <button
            type="button"
            className={!isCollective ? "active" : ""}
            onClick={() => updateForm({ type: "individual" })}
          >
            <b>Individu</b>
            <span>Daftar untuk diri sendiri</span>
          </button>
          <button
            type="button"
            className={isCollective ? "active" : ""}
            onClick={() => updateForm({ type: "collective" })}
          >
            <b>Kolektif</b>
            <span>Guru/perwakilan mendaftarkan beberapa siswa</span>
          </button>
        </div>
      </div>

      {/* JENJANG */}
      <div className="mb-3">
        <label htmlFor="level">{isCollective ? "Jenjang Siswa" : "Jenjang"}</label>
        <select
          id="level"
          className={errors.level ? "input-error" : ""}
          value={form.level}
          onChange={(e) => updateForm({ level: e.target.value })}
        >
          <option value="">Pilih jenjang</option>
          {levels.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
        {isCollective && (
          <small className="form-hint">
            Semua siswa dalam satu pendaftaran kolektif harus satu jenjang.
          </small>
        )}
        {errors.level && <div className="field-error">{errors.level}</div>}
      </div>

      {/* GURU PEMBIMBING */}
      <div className="mb-3">
        <label htmlFor="mentorName">Nama Guru Pembimbing</label>
        <input
          id="mentorName"
          className={errors.mentorName ? "input-error" : ""}
          type="text"
          placeholder="Nama guru pembimbing"
          value={form.mentorName}
          onChange={(e) => updateForm({ mentorName: e.target.value })}
        />
        {errors.mentorName && <div className="field-error">{errors.mentorName}</div>}
      </div>

      {/* DAFTAR SISWA (KOLEKTIF) */}
      {isCollective && (
        <div className="mb-3">
          <label>Data Siswa</label>
          {school && (
            <small className="form-hint">
              Sekolah semua siswa mengikuti akun pendaftar: <b>{school}</b>
            </small>
          )}
          <StudentListInput
            students={form.students}
            onChange={(students) => updateForm({ students })}
            showErrors={showStudentErrors}
          />
          {discountInfo && <div className="info-note">{discountInfo}</div>}
          <small className="form-hint">
            Username & password tiap siswa dibuat otomatis setelah pembayaran di-ACC admin.
          </small>
          {errors.students && <div className="field-error">{errors.students}</div>}
        </div>
      )}

      <button type="button" className="btn approve mt-2" onClick={validate}>
        Lanjut ke Pembayaran
      </button>
    </div>
  );
}
