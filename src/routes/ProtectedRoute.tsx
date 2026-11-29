import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { PageSkeleton } from "../components/Skeleton";

type Props = {
  adminOnly?: boolean;
};

export default function ProtectedRoute({ adminOnly = false }: Props) {
  const { user, loading } = useAuth();

  // Menunggu sesi login dipulihkan
  if (loading) return <PageSkeleton label="Memuat sesi" />;

  if (!user) return <Navigate to="/login" replace />;

  if (adminOnly && user.role !== "ADMIN") return <Navigate to="/" replace />;

  return <Outlet />;
}
