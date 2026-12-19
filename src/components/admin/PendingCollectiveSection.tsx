import { Eye, School } from "lucide-react";
import { useEffect, useState } from "react";
import LoadingButton from "../LoadingButton";
import PaymentStatusPill from "../PaymentStatusPill";
import { CollectiveAPI, type CollectiveGroupSummary } from "../../services/collective.service";

type Props = {
  // Naik setiap ada perubahan (verifikasi/tolak di modal) supaya daftar dimuat ulang
  reloadKey: number;
  onOpen: (groupId: string) => void;
};

// Rombongan kolektif yang pembayarannya menunggu verifikasi. Siswa kolektif
// baru masuk ke tabel Peserta setelah pembayarannya di-ACC (akunnya dibuat
// saat itu), jadi sebelum itu rombongannya hanya tampil di sini.
export default function PendingCollectiveSection({ reloadKey, onOpen }: Props) {
  const [groups, setGroups] = useState<CollectiveGroupSummary[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    CollectiveAPI.adminList({ page: 1, perPage: 50, status: "pending" })
      .then((res) => {
        if (cancelled) return;
        setGroups(res.data);
        setTotal(res.meta.total ?? res.data.length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (groups.length === 0) return null;

  return (
    <div className="card pending-collective">
      <div className="pending-collective-head">
        <School size={18} />
        <div>
          <b>Pendaftaran kolektif menunggu verifikasi ({total})</b>
          <span>
            Siswa kolektif baru masuk ke tabel Peserta setelah pembayarannya diverifikasi.
          </span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Sekolah/Kampus</th>
            <th>Pendaftar</th>
            <th>Lomba</th>
            <th>Jenjang</th>
            <th>Siswa</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.id}>
              <td data-label="Sekolah/Kampus">{g.school}</td>
              <td data-label="Pendaftar">{g.registrantName}</td>
              <td data-label="Lomba">{g.competition}</td>
              <td data-label="Jenjang">{g.level}</td>
              <td data-label="Siswa">{g.studentCount}</td>
              <td data-label="Status">
                <PaymentStatusPill
                  status={g.status}
                  suffix={g.pendingPayments > 1 ? ` (${g.pendingPayments})` : ""}
                />
              </td>
              <td data-label="Aksi">
                <LoadingButton className="act-btn view" onClick={() => onOpen(g.id)}>
                  <Eye size={15} />
                  Periksa
                </LoadingButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
