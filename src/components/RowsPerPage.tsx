import SearchableDropdown from "./SearchableDropdown";

type Props = {
  value: number;
  onChange: (v: number) => void;
  options?: number[];
};

export default function RowsPerPage({ value, onChange, options = [5, 10, 25, 50] }: Props) {
  return (
    <div className="rows-per-page">
      <span className="label">Baris per halaman</span>
      <SearchableDropdown
        className="compact"
        placement="top"
        value={String(value)}
        onChange={(v) => onChange(Number(v))}
        options={options.map((o) => ({ value: String(o), label: String(o) }))}
      />
    </div>
  );
}
