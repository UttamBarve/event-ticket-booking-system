import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/auth-context";

interface RequireAuthProps {
  adminOnly?: boolean;
}

export function RequireAuth({ adminOnly = false }: RequireAuthProps) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user.role !== "admin") {
    return <Navigate to="/events" replace />;
  }

  return <Outlet />;
}
