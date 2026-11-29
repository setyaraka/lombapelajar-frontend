import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import LoadingButton from "../components/LoadingButton";
import { useAuth } from "../auth/useAuth";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import toast from "react-hot-toast";
import { ExamResume } from "../components/exam/ExamResume";
import { ExamAPI } from "../services/exam.service";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!username || !password) {
      toast.error("Isi username & password");
      return;
    }

    try {
      setLoading(true);

      const loggedInUser = await login(username.trim(), password);

      if (loggedInUser.role === "ADMIN") {
        navigate("/admin/participants");
      } else {
        const activeAttempt = ExamResume.read();
        if (activeAttempt) {
          try {
            await ExamAPI.getCurrentAttempt({ attemptId: activeAttempt.attemptId });
            navigate(`/exam/${activeAttempt.attemptId}`);
            return;
          } catch {
            ExamResume.forget();
          }
        }
        navigate("/");
      }
    } catch {
      toast.error("Username atau password salah");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-main">
      <img src="/logo.png" alt="Maestro.id" className="auth-mobile-logo" />
      <h1 className="auth-main-title">Masuk</h1>
      <p className="auth-main-subtitle">Silakan login untuk melanjutkan</p>

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="form-group">
          <label htmlFor="login-username">Username</label>
          <div className="auth-input">
            <User size={18} />
            <input
              id="login-username"
              type="text"
              placeholder="Masukan username"
              autoCapitalize="none"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <div className="auth-input">
            <Lock size={18} />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder={showPassword ? "Masukan password" : "********"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="auth-input-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <LoadingButton loading={loading} loadingText="Masuk...">
          Masuk
        </LoadingButton>
      </form>

      <div className="auth-footer">
        Belum punya akun? <Link to="/register">Daftar disini</Link>
      </div>
    </div>
  );
}
