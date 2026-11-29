import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../services/auth.service";
import LoadingButton from "../components/LoadingButton";
import { AtSign, CalendarDays, Eye, EyeOff, Lock, Mail, School, User } from "lucide-react";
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
    <div className="auth-main">
      <img src="/logo.png" alt="Maestro.id" className="auth-mobile-logo" />
      <h1 className="auth-main-title">Daftar Akun</h1>
      <p className="auth-main-subtitle">Isi data diri untuk membuat akun</p>

      <form onSubmit={handleSubmit} className="auth-form auth-form-grid">
        <div className="form-group span-2">
          <label htmlFor="reg-nama">Nama Lengkap</label>
          <div className="auth-input">
            <User size={18} />
            <input
              id="reg-nama"
              name="nama"
              placeholder="Budi Santoso"
              autoComplete="name"
              value={form.nama}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-birth">Tanggal Lahir</label>
          <div className="auth-input">
            <CalendarDays size={18} />
            <DatePicker
              id="reg-birth"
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
              className="datepicker-input auth-date"
              showYearDropdown
              showMonthDropdown
              dropdownMode="select"
              scrollableYearDropdown
              yearDropdownItemNumber={100}
              maxDate={new Date()}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-school">Sekolah / Instansi</label>
          <div className="auth-input">
            <School size={18} />
            <input
              id="reg-school"
              name="school"
              placeholder="Nama sekolah / kampus"
              value={form.school}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-username">Username</label>
          <div className="auth-input">
            <AtSign size={18} />
            <input
              id="reg-username"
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
          </div>
          {fieldErrors.username ? (
            <div className="field-error">{fieldErrors.username}, coba yang lain.</div>
          ) : (
            <small className="form-hint">Dipakai untuk login. 4-30 karakter, tanpa spasi.</small>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="reg-email">
            Email <span className="label-optional">(opsional)</span>
          </label>
          <div className="auth-input">
            <Mail size={18} />
            <input
              id="reg-email"
              type="email"
              name="email"
              placeholder="email@gmail.com"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              className={fieldErrors.email ? "input-error" : ""}
            />
          </div>
          {fieldErrors.email && <div className="field-error">{fieldErrors.email}</div>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-password">Password</label>
          <div className="auth-input">
            <Lock size={18} />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder={showPassword ? "Minimal 8 karakter" : "********"}
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              required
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

        <div className="form-group">
          <label htmlFor="reg-password2">Konfirmasi Password</label>
          <div className="auth-input">
            <Lock size={18} />
            <input
              id="reg-password2"
              type={showConfirmPassword ? "text" : "password"}
              name="password_confirmation"
              placeholder={showConfirmPassword ? "Ulangi password" : "********"}
              autoComplete="new-password"
              value={form.password_confirmation}
              onChange={handleChange}
              required
            />
            <button
              type="button"
              className="auth-input-toggle"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? "Sembunyikan password" : "Tampilkan password"}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {error && <p className="form-error span-2">{error}</p>}

        <div className="span-2">
          <LoadingButton loading={loading} loadingText="Mendaftarkan...">
            Daftar
          </LoadingButton>
        </div>
      </form>

      <div className="auth-footer">
        Sudah punya akun? <Link to="/login">Login</Link>
      </div>
    </div>
  );
}
