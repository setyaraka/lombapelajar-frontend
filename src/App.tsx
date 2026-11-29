import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { Toaster } from "react-hot-toast";
import Login from "./pages/Login";
import AuthLayout from "./components/AuthLayout";
import ProtectedRoute from "./routes/ProtectedRoute";
import Register from "./pages/Register";
import Competitions from "./pages/Competitions";
import CompetitionDetail from "./pages/CompetitionDetail";
import RegisterCompetition from "./pages/RegisterCompetition";
import AdminParticipants from "./pages/AdminParticipants";
import AdminCBT from "./pages/AdminCBT";
import ExamPage from "./pages/ExamPage";
import AnnouncementPage from "./pages/AnnouncementPage";
import CollectiveGroupPage from "./pages/CollectiveGroupPage";

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-center" reverseOrder={false} />
      <AuthProvider>
        <Routes>
          {/* public */}
          {/* Login & daftar berbagi kerangka (panel logo tetap, form berganti) */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>
          <Route path="/" element={<Competitions />} />
          <Route path="/competition/:id" element={<CompetitionDetail />} />

          {/* private */}
          <Route element={<ProtectedRoute />}>
            <Route path="/competition/:id/register" element={<RegisterCompetition />} />
            <Route path="/competition/:id/announcement" element={<AnnouncementPage />} />
            <Route path="/collective/:groupId" element={<CollectiveGroupPage />} />
            <Route path="/exam/:attemptId" element={<ExamPage />} />
            <Route path="/admin/participants" element={<AdminParticipants />} />
            <Route path="/admin/cbt" element={<AdminCBT />} />
          </Route>

          {/* NOT FOUND -> LOGIN */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
