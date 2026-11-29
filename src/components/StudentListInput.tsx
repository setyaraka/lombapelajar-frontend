import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { id as localeId } from "date-fns/locale";
import { Plus, Trash2 } from "lucide-react";
import type { StudentInput } from "../services/collective.service";
import { emptyStudent, isStudentComplete } from "../helper/student";
import { toLocalYMD } from "../helper/date";

// Daftar siswa (nama + tanggal lahir) untuk pendaftaran kolektif.
export default function StudentListInput({
  students,
  onChange,
  showErrors = false,
  startNumber = 1,
  noun = "siswa",
}: {
  students: StudentInput[];
  onChange: (students: StudentInput[]) => void;
  showErrors?: boolean;
  // Nomor baris pertama (mis. 2 kalau baris 1 dipakai pendaftar sendiri)
  startNumber?: number;
  // "siswa" atau "mahasiswa", mengikuti jenjang
  noun?: string;
}) {
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
  const update = (index: number, data: Partial<StudentInput>) =>
    onChange(students.map((s, i) => (i === index ? { ...s, ...data } : s)));

  const remove = (index: number) => onChange(students.filter((_, i) => i !== index));

  return (
    <div className="student-list">
      {students.map((student, index) => {
        const invalid = showErrors && !isStudentComplete(student);
        const no = startNumber + index;
        return (
          <div key={index} className="student-row">
            <span className="student-no">{no}</span>
            <input
              className={invalid && !student.name.trim() ? "input-error" : ""}
              type="text"
              placeholder={`Nama lengkap ${noun}`}
              aria-label={`Nama ${noun} ${no}`}
              value={student.name}
              onChange={(e) => update(index, { name: e.target.value })}
            />
            <DatePicker
              // "YYYY-MM-DD" dibaca sebagai tanggal lokal (bukan UTC) supaya tidak mundur sehari
              selected={student.birthDate ? new Date(`${student.birthDate}T00:00:00`) : null}
              onChange={(date: Date | null) =>
                update(index, { birthDate: date ? toLocalYMD(date) : "" })
              }
              locale={localeId}
              dateFormat="dd/MM/yyyy"
              placeholderText="Tanggal lahir"
              maxDate={new Date()}
              showYearDropdown
              showMonthDropdown
              dropdownMode="select"
              className={invalid && !student.birthDate ? "input-error" : ""}
              title={`Tanggal lahir ${noun} ${no}`}
            />
            <button
              type="button"
              className="icon-btn danger"
              aria-label={`Hapus ${noun} ${no}`}
              title={`Hapus ${noun}`}
              disabled={students.length === 1}
              onClick={() => remove(index)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        );
      })}

      <button
        type="button"
        className="student-add"
        onClick={() => onChange([...students, emptyStudent()])}
      >
        <Plus size={16} />
        Tambah {Noun}
      </button>
    </div>
  );
}
