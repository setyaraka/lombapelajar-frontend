import { Outlet } from "react-router-dom";
import AuthBrand from "./AuthBrand";

// Kerangka bersama halaman login & daftar akun. Kartu + panel logo tetap
// terpasang saat berpindah antara /login dan /register; yang berganti hanya
// isi kolom kanan (<Outlet />), jadi tidak ada efek berkedip.
export default function AuthLayout() {
  return (
    <div className="auth-page">
      <div className="auth-split">
        <AuthBrand />
        <Outlet />
      </div>
    </div>
  );
}
