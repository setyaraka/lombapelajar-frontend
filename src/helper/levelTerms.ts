// Istilah yang mengikuti jenjang: jenjang MAHASISWA memakai "mahasiswa",
// "dosen pembimbing", dan "kampus" alih-alih "siswa", "guru pembimbing",
// dan "sekolah". Disamakan dengan helper/level-terms.js di backend.
export const isMahasiswa = (level?: string | null) =>
  (level ?? "").trim().toUpperCase() === "MAHASISWA";

export type LevelTerms = {
  student: string;
  Student: string;
  mentor: string;
  Mentor: string;
  school: string;
  School: string;
};

export const getLevelTerms = (level?: string | null): LevelTerms =>
  isMahasiswa(level)
    ? {
        student: "mahasiswa",
        Student: "Mahasiswa",
        mentor: "dosen pembimbing",
        Mentor: "Dosen Pembimbing",
        school: "kampus",
        School: "Kampus",
      }
    : {
        student: "siswa",
        Student: "Siswa",
        mentor: "guru pembimbing",
        Mentor: "Guru Pembimbing",
        school: "sekolah",
        School: "Sekolah",
      };
