import { Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import CreateCompetitionModal from "./CreateCompetitionModal";
import CompetitionParticipantsModal, { type Participant } from "./CompetitionParticipantsModal";
import Pagination from "../Pagination";
import RowsPerPage from "../RowsPerPage";
import TableStateRow from "../TableStateRow";
import SearchableDropdown from "../SearchableDropdown";
import {
  deleteCompetition,
  getCompetitionParticipants,
  getCompetitions,
} from "../../services/competition.service";

type Competition = {
  id: string;
  title: string;
  category: string;
  level: string[];
  participants: number;
  deadline: string;
  status: "open" | "closed";
};

export default function CompetitionsTab() {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(false);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [participantOpen, setParticipantOpen] = useState(false);
  const [selectedCompetition, setSelectedCompetition] = useState<Competition | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [participantLoading, setParticipantLoading] = useState(false);
  const [participantsPage, setParticipantsPage] = useState(1);
  const [participantsPerPage, setParticipantsPerPage] = useState(10);
  const [participantsTotalPages, setParticipantsTotalPages] = useState(1);

  const loadCompetitions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCompetitions({
        page,
        perPage,
        search,
        level,
        category,
      });

      setCompetitions(res.data);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, level, category]);

  const openParticipants = (c: Competition) => {
    setSelectedCompetition(c);
    setParticipantOpen(true);
    setParticipantsPage(1);
  };

  useEffect(() => {
    loadCompetitions();
  }, [loadCompetitions]);

  useEffect(() => {
    if (!participantOpen || !selectedCompetition) return;

    let cancelled = false;

    (async () => {
      setParticipantLoading(true);
      try {
        const res = await getCompetitionParticipants(selectedCompetition.id, {
          page: participantsPage,
          perPage: participantsPerPage,
        });

        if (cancelled) return;
        setParticipants(res.data);
        setParticipantsTotalPages(res.totalPages);
      } finally {
        if (!cancelled) setParticipantLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [participantOpen, selectedCompetition, participantsPage, participantsPerPage]);

  return (
    <>
      <CreateCompetitionModal
        open={open}
        competitionId={editingId}
        onClose={() => {
          setOpen(false);
          setEditingId(null);
        }}
        onSuccess={loadCompetitions}
      />

      <CompetitionParticipantsModal
        open={participantOpen}
        onClose={() => setParticipantOpen(false)}
        competitionTitle={selectedCompetition?.title}
        participants={participants}
        loading={participantLoading}
        page={participantsPage}
        totalPages={participantsTotalPages}
        perPage={participantsPerPage}
        onPageChange={setParticipantsPage}
        onPerPageChange={(v) => {
          setParticipantsPage(1);
          setParticipantsPerPage(v);
        }}
      />

      {/* FILTER + aksi tambah lomba di baris judul */}
      <div className="card filter-card">
        <div className="filter-header">
          <div className="filter-title">Filter Lomba</div>
          <button type="button" className="btn-create" onClick={() => setOpen(true)}>
            <Plus size={18} />
            Tambah Lomba
          </button>
        </div>

        <div className="filter-row">
          <div className="table-controls">
            <input
              placeholder="Cari nama lomba..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>

          <SearchableDropdown
            allLabel="Semua Jenjang"
            searchPlaceholder="Cari jenjang..."
            value={level}
            onChange={(v) => {
              setPage(1);
              setLevel(v);
            }}
            options={[
              { value: "SD", label: "SD" },
              { value: "SMP", label: "SMP" },
              { value: "SMA", label: "SMA" },
              { value: "MAHASISWA", label: "MAHASISWA" },
            ]}
          />

          <SearchableDropdown
            allLabel="Semua Kategori"
            searchPlaceholder="Cari kategori..."
            value={category}
            onChange={(v) => {
              setPage(1);
              setCategory(v);
            }}
            options={[
              { value: "Akademik", label: "Akademik" },
              { value: "Bahasa", label: "Bahasa" },
              { value: "Sains", label: "Sains" },
            ]}
          />
        </div>
      </div>

      {/* TABLE */}
      <div className="card">
        <table className="competitions-table">
          <thead>
            <tr>
              <th>Nama Lomba</th>
              <th>Kategori</th>
              <th>Jenjang</th>
              <th>Deadline</th>
              <th>Status</th>
              <th>Total Peserta</th>
              <th>Aksi</th>
            </tr>
          </thead>

          <tbody>
            {loading || competitions.length === 0 ? (
              <TableStateRow
                colSpan={7}
                loading={loading}
                icon={Trophy}
                title="Belum ada lomba"
                description="Klik “+ Tambah Lomba” untuk membuat lomba pertama."
                filtered={Boolean(search || level || category)}
              />
            ) : (
              competitions.map((c) => (
                <tr key={c.id}>
                  <td data-label="Lomba">{c.title.toLocaleUpperCase()}</td>
                  <td data-label="Kategori">{c.category.toLocaleUpperCase()}</td>
                  <td data-label="Jenjang">{c.level.join(", ").toLocaleUpperCase()}</td>
                  <td data-label="Deadline">
                    {new Date(c.deadline).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}
                  </td>

                  <td data-label="Status">
                    <span className={`status-pill ${c.status === "open" ? "approved" : "closed"}`}>
                      {c.status === "open" ? "Dibuka" : "Ditutup"}
                    </span>
                  </td>

                  <td data-label="Peserta">
                    <button
                      className="btn-link participant-count-link"
                      onClick={() => openParticipants(c)}
                      title="Lihat peserta lomba ini"
                    >
                      {c.participants}
                    </button>
                  </td>

                  <td data-label="Aksi" className="actions">
                    <button
                      type="button"
                      className="icon-action edit"
                      title="Edit lomba"
                      aria-label={`Edit lomba ${c.title}`}
                      onClick={() => {
                        setEditingId(c.id);
                        setOpen(true);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-action delete"
                      title="Hapus lomba"
                      aria-label={`Hapus lomba ${c.title}`}
                      onClick={async () => {
                        if (!confirm("Yakin hapus lomba?")) return;

                        await deleteCompetition(c.id);

                        if (competitions.length === 1 && page > 1) {
                          setPage((p) => p - 1);
                        } else {
                          loadCompetitions();
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* FOOTER */}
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
    </>
  );
}
