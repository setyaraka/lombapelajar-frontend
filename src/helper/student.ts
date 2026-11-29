import type { StudentInput } from "../services/collective.service";

export const emptyStudent = (): StudentInput => ({ name: "", birthDate: "" });

export const isStudentComplete = (s: StudentInput) => s.name.trim() !== "" && s.birthDate !== "";
