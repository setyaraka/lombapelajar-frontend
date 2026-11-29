import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Clock } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { Skeleton } from "../components/Skeleton";
import { ExamAPI, type ExamResult } from "../services/exam.service";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function AnnouncementPage() {
  const { id } = useParams();
  const [result, setResult] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!id) return;

      try {
        const data = await ExamAPI.getResult(id);
        setResult(data);
      } catch {
        setResult(null);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [id]);

  if (loading) {
    // Skeleton memakai shell & kartu yang sama dengan tampilan akhir, supaya
    // kartu tetap di tengah, footer tetap di bawah, dan tidak ada lompatan layout.
    return (
      <div className="announcement-page">
        <Header />
        <main className="container announcement-shell">
          <div
            className="detail-card announcement-card"
            role="status"
            aria-label="Memuat pengumuman"
          >
            <Skeleton width={110} height={13} />
            <Skeleton width={180} height={30} radius={10} />
            <div className="announcement-skeleton-box">
              <Skeleton width={56} height={56} radius={999} />
              <Skeleton width="55%" height={20} />
              <Skeleton width="70%" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="announcement-page">
      <Header />
      <main className="container announcement-shell">
        <div className="detail-card announcement-card">
          <p className="exam-eyebrow">Pengumuman</p>
          <h1>Hasil Ujian</h1>

          {!result || !result.announced ? (
            <div className="announcement-empty">
              <div className="announcement-empty-icon">
                <Clock size={26} />
              </div>
              <h2>Hasil ujian belum diumumkan</h2>
              <p>
                {result
                  ? "Ujianmu sudah selesai dikumpulkan. Hasil akan tampil di halaman ini setelah diumumkan."
                  : "Silakan menunggu jadwal pengumuman."}
              </p>
              {result?.announcementAt && (
                <span className="announcement-date">
                  <CalendarClock size={16} />
                  Diumumkan {formatDateTime(result.announcementAt)}
                </span>
              )}
            </div>
          ) : (
            <>
              <div className="announcement-result">
                <div>
                  <span>Status</span>
                  <strong>{result.status ?? "-"}</strong>
                </div>
                <div>
                  <span>Nilai</span>
                  <strong>{result.score ?? "-"}</strong>
                </div>
                <div>
                  <span>Peringkat</span>
                  <strong>{result.rank ?? "-"}</strong>
                </div>
              </div>
              {result.announcementAt && (
                <span className="announcement-date">
                  <CalendarClock size={16} />
                  Diumumkan {formatDateTime(result.announcementAt)}
                </span>
              )}
            </>
          )}

          {id && (
            <div className="announcement-actions">
              <Link to={`/competition/${id}`} className="btn secondary">
                <ArrowLeft size={18} />
                Kembali ke detail lomba
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
