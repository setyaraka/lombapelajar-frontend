import { Eye, School } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Pagination from "../Pagination";
import RowsPerPage from "../RowsPerPage";
import TableStateRow from "../TableStateRow";
import SearchableDropdown from "../SearchableDropdown";
import CollectiveDetailModal from "./CollectiveDetailModal";
import LoadingButton from "../LoadingButton";
import PaymentStatusPill from "../PaymentStatusPill";
import { CollectiveAPI, type CollectiveGroupSummary } from "../../services/collective.service";

// Tab admin: daftar pendaftaran kolektif (per rombongan). Verifikasi
// pembayaran kolektif dilakukan di sini, bukan di tab Peserta.
export default function CollectiveTab() {
  const [groups, setGroups] = useState<CollectiveGroupSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await CollectiveAPI.adminList({ page, perPage, search, status: statusFilter });
      setGroups(res.data);
      setTotalPages(res.meta.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <CollectiveDetailModal
        groupId={selectedId}
        onClose={() => setSelectedId(null)}
        onChanged={load}
      />

      <div className="admin-tab-panel">
        <div>
          <div className="card filter-card">
            <div className="filter-title">Filter Pendaftaran Kolektif</div>

            <div className="filter-row">
              <div className="table-controls">
                <input
                  placeholder="Cari sekolah/kampus, pendaftar, atau lomba..."
                  value={search}
                  onChange={(e) => {
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                />
              </div>

              <SearchableDropdown
                allLabel="Semua Status"
                searchPlaceholder="Cari status..."
                value={statusFilter}
                onChange={(v) => {
                  setPage(1);
                  setStatusFilter(v);
                }}
                options={[
                  { value: "pending", label: "Menunggu" },
                  { value: "verified", label: "Diterima" },
                  { value: "rejected", label: "Ditolak" },
                ]}
              />
            </div>
          </div>

          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Sekolah/Kampus</th>
                  <th>Pendaftar</th>
                  <th>Lomba</th>
                  <th>Jenjang</th>
                  <th>Peserta</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading || groups.length === 0 ? (
                  <TableStateRow
                    colSpan={7}
                    loading={loading}
                    icon={School}
                    title="Belum ada pendaftaran kolektif"
                    description="Pendaftaran kolektif dari sekolah/kampus akan muncul di sini."
                    filtered={Boolean(search || statusFilter)}
                  />
                ) : (
                  groups.map((g) => (
                    <tr key={g.id}>
                      <td data-label="Sekolah/Kampus">{g.school}</td>
                      <td data-label="Pendaftar">{g.registrantName}</td>
                      <td data-label="Lomba">{g.competition}</td>
                      <td data-label="Jenjang">{g.level}</td>
                      <td data-label="Peserta">{g.studentCount}</td>
                      <td data-label="Status">
                        <PaymentStatusPill
                          status={g.status}
                          suffix={g.pendingPayments > 1 ? ` (${g.pendingPayments})` : ""}
                        />
                      </td>
                      <td data-label="Aksi">
                        <LoadingButton className="act-btn view" onClick={() => setSelectedId(g.id)}>
                          <Eye size={15} />
                          Detail
                        </LoadingButton>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div></div>
            {totalPages > 1 ? (
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            ) : (
              <div></div>
            )}
            <RowsPerPage
              value={perPage}
              onChange={(v) => {
                setPage(1);
                setPerPage(v);
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
