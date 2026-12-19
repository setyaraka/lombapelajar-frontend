import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, ChevronLeft, ChevronRight, Send } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { ExamSkeleton } from "../components/Skeleton";
import ExamTimer from "../components/exam/ExamTimer";
import QuestionNavigator from "../components/exam/QuestionNavigator";
import { useAnswerAutosave } from "../components/exam/AnswerAutosave";
import { useExamGuard } from "../components/exam/ExamGuard";
import { ExamResume } from "../components/exam/ExamResume";
import {
  ExamAPI,
  isQuestionAnswered,
  type ExamAnswerValue,
  type ExamAttemptPayload,
  type ExamQuestion,
} from "../services/exam.service";
import { renderFormattedText } from "../helper/format";
import AuthImage from "../components/AuthImage";

type AnswerValue = ExamAnswerValue;

const normalizeInitialAnswers = (questions: ExamQuestion[]) =>
  questions.reduce<Record<string, AnswerValue>>((acc, question) => {
    if (question.answer) acc[question.id] = question.answer;
    return acc;
  }, {});

export default function ExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [payload, setPayload] = useState<ExamAttemptPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeQuestionId, setActiveQuestionId] = useState("");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [savedAtMap, setSavedAtMap] = useState<Record<string, string>>({});
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const guard = useExamGuard();
  const autosave = useAnswerAutosave(attemptId || "", (questionId, savedAt) => {
    setSavedAtMap((prev) => ({ ...prev, [questionId]: savedAt }));
  });

  useEffect(() => {
    const load = async () => {
      if (!attemptId) return;

      try {
        const data = await ExamAPI.getCurrentAttempt({ attemptId });
        if (data.attempt.status !== "IN_PROGRESS") {
          navigate(`/competition/${data.exam.competitionId}/announcement`, { replace: true });
          return;
        }

        setPayload(data);
        setAnswers(normalizeInitialAnswers(data.attempt.questions));
        setSavedAtMap(
          data.attempt.answers.reduce<Record<string, string>>((acc, answer) => {
            acc[answer.questionId] = answer.savedAt;
            return acc;
          }, {})
        );
        setActiveQuestionId(data.attempt.lastQuestionId || data.attempt.questions[0]?.id || "");
        ExamResume.remember({ attemptId: data.attempt.id, competitionId: data.exam.competitionId });
      } catch {
        toast.error("Gagal memuat attempt ujian");
        navigate("/", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [attemptId, navigate]);

  const activeIndex = useMemo(() => {
    if (!payload) return -1;
    return payload.attempt.questions.findIndex((question) => question.id === activeQuestionId);
  }, [activeQuestionId, payload]);

  const activeQuestion = payload?.attempt.questions[activeIndex] || null;

  const answeredCount = payload
    ? payload.attempt.questions.filter((question) =>
        isQuestionAnswered(question, answers[question.id])
      ).length
    : 0;
  const unansweredCount = payload ? payload.attempt.questions.length - answeredCount : 0;

  const handleSelectQuestion = (questionId: string) => {
    setActiveQuestionId(questionId);
    if (attemptId) void ExamAPI.saveLastQuestion(attemptId, questionId).catch(() => undefined);
  };

  const handleAnswerChange = (question: ExamQuestion, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [question.id]: value }));
    autosave.scheduleSave(question.id, value, question.id);
    if (attemptId) {
      void ExamAPI.logActivity(attemptId, "ANSWER_CHANGED", { questionId: question.id }).catch(
        () => undefined
      );
    }
  };

  const submit = useCallback(
    async (auto = false) => {
      if (!payload || !attemptId || submitting) return;

      try {
        setSubmitting(true);
        await autosave.flushQueue();
        await ExamAPI.submitAttempt(attemptId, auto);
        ExamResume.forget();
        toast.success(
          auto ? "Waktu habis. Ujian otomatis dikumpulkan." : "Ujian berhasil dikumpulkan."
        );
        navigate(`/competition/${payload.exam.competitionId}/announcement`, { replace: true });
      } catch {
        toast.error("Gagal submit ujian. Coba lagi.");
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, autosave, navigate, payload, submitting]
  );

  if (loading || !payload || !activeQuestion) return <ExamSkeleton />;

  return (
    <div className="exam-page">
      <Header />

      {!guard.online && (
        <div className="exam-network-banner">
          Koneksi terputus. Jawaban akan dikirim kembali saat koneksi tersedia.
        </div>
      )}

      <main className="container exam-shell">
        <div className="exam-topbar">
          <div>
            <p className="exam-eyebrow">Ujian</p>
            <h1>{payload.exam.title}</h1>
          </div>

          {/* Aksi global (bukan per-soal), sengaja ditaruh di topbar yang
              sticky supaya selalu terlihat tanpa perlu scroll melewati
              panel Nomor Soal - terutama saat jumlah soalnya banyak. */}
          <div className="exam-topbar-right">
            {/* Terjawab & Sisa Waktu memakai kotak "label + angka" yang sama */}
            <div className="exam-stat">
              <span>Terjawab</span>
              <strong>
                {answeredCount}/{payload.attempt.questions.length} soal
              </strong>
            </div>

            <ExamTimer
              serverTime={payload.serverTime}
              expiredAt={payload.attempt.expiredAt}
              onExpire={() => void submit(true)}
            />

            <button
              type="button"
              className="btn exam-submit-btn"
              disabled={submitting}
              onClick={() => setShowSubmitConfirm(true)}
            >
              {submitting ? "Mengumpulkan..." : "Submit Ujian"}
            </button>
          </div>
        </div>

        <div className="exam-layout">
          <QuestionNavigator
            questions={payload.attempt.questions}
            activeQuestionId={activeQuestionId}
            answers={answers}
            onSelect={handleSelectQuestion}
          />

          <section className="exam-question-panel">
            <div className="exam-question-header">
              <span>
                Soal {activeIndex + 1}{" "}
                <span className="exam-question-of">dari {payload.attempt.questions.length}</span>
              </span>
              {/* Status simpan + jam terakhir tersimpan digabung di satu tempat */}
              <span className={`save-status ${autosave.status}`}>
                {autosave.status === "saving" && "Menyimpan..."}
                {autosave.status === "queued" && "Menunggu koneksi"}
                {autosave.status === "error" && "Gagal menyimpan"}
                {(autosave.status === "saved" || autosave.status === "idle") &&
                  savedAtMap[activeQuestion.id] &&
                  `✓ Tersimpan ${new Date(savedAtMap[activeQuestion.id]).toLocaleTimeString("id-ID")}`}
              </span>
            </div>

            <p className="exam-question-text">{renderFormattedText(activeQuestion.text)}</p>
            {activeQuestion.imageKey && (
              <AuthImage
                key={activeQuestion.imageKey}
                fileKey={activeQuestion.imageKey}
                alt={`Gambar soal ${activeIndex + 1}`}
                className="exam-question-image"
                zoomable
              />
            )}

            {activeQuestion.type === "SHORT_ANSWER" ? (
              // Isian singkat: satu baris, dinilai otomatis
              <input
                type="text"
                className="exam-short-answer"
                value={(answers[activeQuestion.id] as string) || ""}
                onChange={(e) => handleAnswerChange(activeQuestion, e.target.value)}
                placeholder="Tulis jawaban singkat..."
                autoComplete="off"
              />
            ) : activeQuestion.type === "TRUE_FALSE" ? (
              // Benar/Salah: satu baris per pernyataan, jawaban { idPernyataan: boolean }
              <div className="tf-table-wrap">
                <table className="tf-table tf-table-exam">
                  <thead>
                    <tr>
                      <th className="tf-no">No</th>
                      <th>Pernyataan</th>
                      <th className="tf-choice">Benar</th>
                      <th className="tf-choice">Salah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeQuestion.options.map((option, i) => {
                      const current = answers[activeQuestion.id];
                      const map =
                        current && typeof current === "object" && !Array.isArray(current)
                          ? current
                          : {};
                      const choose = (value: boolean) =>
                        handleAnswerChange(activeQuestion, { ...map, [option.id]: value });
                      return (
                        <tr
                          key={option.id}
                          className={typeof map[option.id] === "boolean" ? "answered" : ""}
                        >
                          <td className="tf-no">{i + 1}</td>
                          <td>{renderFormattedText(option.text)}</td>
                          {[true, false].map((value) => (
                            <td key={String(value)} className="tf-choice">
                              <input
                                type="radio"
                                className="exam-radio"
                                name={`${activeQuestion.id}-${option.id}`}
                                checked={map[option.id] === value}
                                onChange={() => choose(value)}
                                aria-label={`Pernyataan ${i + 1}: ${value ? "Benar" : "Salah"}`}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : activeQuestion.type === "ESSAY" ? (
              <textarea
                className="exam-essay"
                value={(answers[activeQuestion.id] as string) || ""}
                onChange={(e) => handleAnswerChange(activeQuestion, e.target.value)}
                placeholder="Tulis jawaban Anda..."
              />
            ) : (
              <div className="exam-options">
                {activeQuestion.type === "MULTIPLE_CHOICE" && (
                  <p className="exam-multi-hint">
                    Pilih semua jawaban yang benar (bisa lebih dari satu).
                  </p>
                )}
                {activeQuestion.options.map((option) => {
                  const currentAnswer = answers[activeQuestion.id];
                  const checked = Array.isArray(currentAnswer)
                    ? currentAnswer.includes(option.id)
                    : currentAnswer === option.id;

                  return (
                    <label key={option.id} className="exam-option">
                      <input
                        type={activeQuestion.type === "MULTIPLE_CHOICE" ? "checkbox" : "radio"}
                        name={activeQuestion.id}
                        checked={checked}
                        onChange={(e) => {
                          if (activeQuestion.type === "MULTIPLE_CHOICE") {
                            const previous = Array.isArray(currentAnswer) ? currentAnswer : [];
                            const next = e.target.checked
                              ? [...previous, option.id]
                              : previous.filter((id) => id !== option.id);
                            handleAnswerChange(activeQuestion, next);
                          } else {
                            handleAnswerChange(activeQuestion, option.id);
                          }
                        }}
                      />
                      <span>{renderFormattedText(option.text)}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Sebelumnya di kiri, Berikutnya di kanan; di soal terakhir tombol
                kanan disembunyikan karena submit cukup dari topbar */}
            <div className="exam-actions">
              {activeIndex > 0 ? (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() =>
                    handleSelectQuestion(payload.attempt.questions[activeIndex - 1].id)
                  }
                >
                  <ChevronLeft size={18} />
                  Sebelumnya
                </button>
              ) : (
                <span />
              )}
              {activeIndex < payload.attempt.questions.length - 1 ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    handleSelectQuestion(payload.attempt.questions[activeIndex + 1].id)
                  }
                >
                  Berikutnya
                  <ChevronRight size={18} />
                </button>
              ) : null}
            </div>
          </section>
        </div>
      </main>

      <Footer />

      {showSubmitConfirm && (
        <div className="modal-overlay" onClick={() => setShowSubmitConfirm(false)}>
          <div className="modal exam-submit-modal" onClick={(e) => e.stopPropagation()}>
            <div className="exam-submit-modal-header">
              <span
                className={`exam-submit-modal-icon ${unansweredCount > 0 ? "warning" : "success"}`}
              >
                {unansweredCount > 0 ? <AlertTriangle size={24} /> : <Send size={22} />}
              </span>
              <h3>Kumpulkan Ujian?</h3>
              <p>
                Setelah dikumpulkan, jawaban <b>tidak dapat diubah lagi</b>.
              </p>
            </div>

            <div className="modal-body">
              <div
                className={`exam-submit-modal-alert ${unansweredCount > 0 ? "warning" : "success"}`}
              >
                {unansweredCount > 0 ? (
                  <span>
                    <b>{unansweredCount}</b> dari {payload.attempt.questions.length} soal belum
                    dijawab.
                  </span>
                ) : (
                  <span>
                    Semua <b>{payload.attempt.questions.length}</b> soal sudah terjawab.
                  </span>
                )}
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setShowSubmitConfirm(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn"
                disabled={submitting}
                onClick={() => {
                  setShowSubmitConfirm(false);
                  void submit(false);
                }}
              >
                {submitting ? "Mengumpulkan..." : "Ya, Kumpulkan Ujian"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
