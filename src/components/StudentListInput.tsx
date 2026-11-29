import type { StudentInput } from "../services/collective.service";
import { emptyStudent, isStudentComplete } from "../helper/student";

// Daftar siswa (nama + tanggal lahir) untuk pendaftaran kolektif.
export default function StudentListInput({
  students,
  onChange,
  showErrors = false,
}: {
  students: StudentInput[];
  onChange: (students: StudentInput[]) => void;
  showErrors?: boolean;
}) {
  const update = (index: number, data: Partial<StudentInput>) =>
    onChange(students.map((s, i) => (i === index ? { ...s, ...data } : s)));

  const remove = (index: number) => onChange(students.filter((_, i) => i !== index));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="student-list">
      {students.map((student, index) => {
        const invalid = showErrors && !isStudentComplete(student);
        return (
          <div key={index} className="student-row">
            <span className="student-no">{index + 1}.</span>
            <input
              className={invalid && !student.name.trim() ? "input-error" : ""}
              type="text"
              placeholder="Nama lengkap siswa"
              value={student.name}
              onChange={(e) => update(index, { name: e.target.value })}
            />
            <input
              className={invalid && !student.birthDate ? "input-error" : ""}
              type="date"
              max={today}
              aria-label={`Tanggal lahir siswa ${index + 1}`}
              value={student.birthDate}
              onChange={(e) => update(index, { birthDate: e.target.value })}
            />
            <button
              type="button"
              className="btn-icon"
              aria-label={`Hapus siswa ${index + 1}`}
              disabled={students.length === 1}
              onClick={() => remove(index)}
            >
              ✕
            </button>
          </div>
        );
      })}

      <button
        type="button"
        className="btn-add"
        onClick={() => onChange([...students, emptyStudent()])}
      >
        + Tambah Siswa
      </button>
    </div>
  );
}
