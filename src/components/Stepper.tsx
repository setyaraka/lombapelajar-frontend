import { Check } from "lucide-react";

const STEPS = [
  { title: "Data Peserta", hint: "Jenis pendaftaran & data peserta" },
  { title: "Pembayaran", hint: "Transfer & upload bukti" },
];

// Langkah pendaftaran lomba. Langkah yang sudah lewat diberi centang,
// langkah aktif berwarna utama, langkah berikutnya abu-abu.
export default function Stepper({ step }: { step: number }) {
  return (
    <ol className="reg-stepper">
      {STEPS.map((s, i) => {
        const no = i + 1;
        const state = no < step ? "done" : no === step ? "active" : "upcoming";
        return (
          <li
            key={s.title}
            className={`reg-step ${state}`}
            aria-current={state === "active" ? "step" : undefined}
          >
            <span className="reg-step-circle">{state === "done" ? <Check size={18} /> : no}</span>
            <span className="reg-step-text">
              <b>{s.title}</b>
              <small>{s.hint}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
