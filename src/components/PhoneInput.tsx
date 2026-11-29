import { toInternationalPhone, toLocalPhone } from "../helper/phone";

type Props = {
  id?: string;
  // Format internasional tanpa "+", mis. "6281234567890" ("" = kosong)
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
};

// Input nomor HP dengan awalan +62 tetap; user cukup mengetik sisanya.
// Kalau user tetap mengetik/menempel "0812..." atau "+62 812...", awalannya
// dibuang otomatis, dan digit di atas batas maksimal (12) tidak bisa masuk.
// Tidak memakai atribut maxLength karena teks yang ditempel (mis. dengan
// spasi/strip) bisa terpotong sebelum sempat dibersihkan.
export default function PhoneInput({
  id,
  value,
  onChange,
  placeholder = "81234567890",
  required,
}: Props) {
  return (
    <div className="phone-input">
      <span className="prefix">+62</span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder={placeholder}
        required={required}
        value={toLocalPhone(value)}
        onChange={(e) => onChange(toInternationalPhone(e.target.value))}
      />
    </div>
  );
}
