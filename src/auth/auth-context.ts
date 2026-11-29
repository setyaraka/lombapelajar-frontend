import { createContext } from "react";
import type { User } from "../api/types";

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  // Perbarui data user di memori setelah backend mengubahnya (mis. nama sekolah)
  updateUser: (data: Partial<User>) => void;
}

export const AuthContext = createContext<AuthContextType | null>(null);
