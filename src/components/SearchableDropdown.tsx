import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

// `hint`: keterangan kecil di bawah label pilihan (mis. lomba & tahap ujian),
// ikut dicari tapi tidak tampil di tombol pemicu
type Option = { value: string; label: string; hint?: string };

// Dropdown seragam untuk seluruh website (pengganti <select> bawaan browser):
// klik untuk buka, pilihan bisa di-scroll, tertutup otomatis kalau diklik di
// luar atau tekan Escape. Kotak pencarian otomatis muncul kalau pilihannya
// banyak (> 6), atau bisa dipaksa lewat prop `searchable`.
//
// - `allLabel`: tambahkan pilihan "Semua ..." bernilai "" (untuk filter)
// - `placeholder`: teks saat belum ada yang dipilih (untuk form)
export default function SearchableDropdown({
  options,
  value,
  onChange,
  allLabel,
  placeholder = "Pilih...",
  searchPlaceholder = "Cari...",
  searchable,
  id,
  invalid = false,
  placement = "bottom",
  className = "",
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  allLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  id?: string;
  invalid?: boolean;
  placement?: "bottom" | "top";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Klik di luar area dropdown (trigger + panel) menutupnya.
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const showSearch = searchable ?? options.length > 6;
  const selected = options.find((o) => o.value === value);
  const triggerLabel = selected ? selected.label : (allLabel ?? placeholder);
  const isPlaceholder = !selected && !allLabel;

  const filtered = options.filter((o) =>
    `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(search.toLowerCase())
  );

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    setSearch("");
  };

  return (
    <div
      ref={containerRef}
      className={`searchable-dropdown ${className}`}
      style={{ position: "relative", zIndex: open ? 40 : 1 }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        id={id}
        type="button"
        className={[
          "searchable-dropdown-trigger",
          open && "open",
          value && "active",
          isPlaceholder && "placeholder",
          invalid && "invalid",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="text">{triggerLabel}</span>
        <ChevronDown size={16} className="chevron" />
      </button>

      {open && (
        <div className={`sd-panel ${placement === "top" ? "top" : ""}`}>
          {showSearch && (
            <div className="sd-search">
              <Search size={15} />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={search}
                autoFocus
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}

          <div className="sd-list" role="listbox">
            {allLabel !== undefined && (
              <button
                type="button"
                role="option"
                aria-selected={value === ""}
                className={`sd-option${value === "" ? " selected" : ""}`}
                onClick={() => choose("")}
              >
                <span>{allLabel}</span>
                {value === "" && <Check size={15} />}
              </button>
            )}
            {filtered.map((option) => (
              <button
                type="button"
                role="option"
                key={option.value}
                aria-selected={value === option.value}
                className={`sd-option${value === option.value ? " selected" : ""}`}
                onClick={() => choose(option.value)}
              >
                {option.hint ? (
                  <span className="sd-option-body">
                    <span>{option.label}</span>
                    <span className="sd-option-hint">{option.hint}</span>
                  </span>
                ) : (
                  <span>{option.label}</span>
                )}
                {value === option.value && <Check size={15} />}
              </button>
            ))}
            {filtered.length === 0 && <div className="sd-empty">Tidak ditemukan</div>}
          </div>
        </div>
      )}
    </div>
  );
}
