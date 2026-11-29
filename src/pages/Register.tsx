import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { register } from "../services/auth.service";
import LoadingButton from "../components/LoadingButton";
import { Eye, EyeOff } from "lucide-react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { id as localeId } from "date-fns/locale";
import { toLocalYMD } from "../helper/date";
import { getErrorMessage } from "../helper/errorHandler";

type FormData = {
  nama: string;
  birthDate: string;
  school: string;
  username: string;
  email: string;
  password: string;
  password_confirmation: string;
};

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState<FormData>({
    nama: "",
    birthDate: "",
    school: "",
    username: "",
    email: "",
    password: "",
    password_confirmation: "",
  });

  const [error, setError] = useState("");
  // Error dari server yang menyangkut satu field (username/email sudah dipakai),
  // ditampilkan tepat di bawah field-nya supaya langsung terlihat
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; email?: string }>({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (e.target.name in fieldErrors) {
      setFieldErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.password !== form.password_confirmation) {
      setError("Password tidak sama");
      return;
    }

    if (form.password.length < 8) {
      setError("Password minimal 8 karakter");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setFieldErrors({});

      await register({
        name: form.nama,
        username: form.username.trim().toLowerCase(),
        email: form.email.trim() || undefined,
        password: form.password,
        birthDate: form.birthDate,
        school: form.school,
      });

      navigate("/login");
    } catch (err) {
      const message = getErrorMessage(err);
      if (/username/i.test(message)) setFieldErrors({ username: message });
      else if (/email/i.test(message)) setFieldErrors({ email: message });
      else setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <img src="/logo.png" alt="logo" />

        <h2 className="auth-title">Daftar Akun</h2>
        <p className="auth-subtitle">Isi data diri untuk membuat akun</p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>Nama Lengkap</label>
            <input
              name="nama"
              placeholder="Budi Santoso"
              value={form.nama}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Tanggal Lahir</label>
            <DatePicker
              selected={form.birthDate ? new Date(form.birthDate) : null}
              onChange={(date: Date | null) =>
                setForm((prev) => ({
                  ...prev,
                  birthDate: date ? toLocalYMD(date) : "",
                }))
              }
              locale={localeId}
              dateFormat="dd/MM/yyyy"
              placeholderText="Pilih tanggal lahir"
              className="datepicker-input"
              showYearDropdown
              showMonthDropdown
              dropdownMode="select"
              scrollableYearDropdown
              yearDropdownItemNumber={100}
              maxDate={new Date()}
              required
            />
          </div>

          <div className="form-group">
            <label>Sekolah / Instansi</label>
            <input
              name="school"
              placeholder="Nama sekolah / kampus"
              value={form.school}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Username</label>
            <input
              name="username"
              placeholder="budisantoso"
              autoCapitalize="none"
              autoComplete="username"
              value={form.username}
              onChange={handleChange}
              className={fieldErrors.username ? "input-error" : ""}
              pattern="[a-zA-Z0-9._\-]{4,30}"
              title="4-30 karakter: huruf, angka, titik, underscore, atau strip"
              required
            />
            {fieldErrors.username ? (
              <div className="field-error">{fieldErrors.username}, coba username lain.</div>
            ) : (
              <small className="form-hint">Dipakai untuk login. 4-30 karakter, tanpa spasi.</small>
            )}
          </div>

          <div className="form-group">
            <label>Email (opsional)</label>
            <input
              type="email"
              name="email"
              placeholder="email@gmail.com"
              value={form.email}
              onChange={handleChange}
              className={fieldErrors.email ? "input-error" : ""}
            />
            {fieldErrors.email && <div className="field-error">{fieldErrors.email}</div>}
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder={showPassword ? "Masukan password" : "********"}
                value={form.password}
                onChange={handleChange}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label>Konfirmasi Password</label>
            <div className="password-wrapper">
              <input
                type={showConfirmPassword ? "text" : "password"}
                name="password_confirmation"
                placeholder={showConfirmPassword ? "Ulangi password" : "********"}
                value={form.password_confirmation}
                onChange={handleChange}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && <p className="form-error">{error}</p>}

          <LoadingButton loading={loading} loadingText="Mendaftarkan...">
            Daftar
          </LoadingButton>
        </form>

        <div className="auth-footer">
          Sudah punya akun? <a href="/login">Login</a>
        </div>
      </div>
    </div>
  );
}
