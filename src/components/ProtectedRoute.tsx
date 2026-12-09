import { Navigate, useLocation } from "react-router-dom";

import { useAuth } from "@/context/AuthContext";

export function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Пока личность не подтверждена, нельзя ни показывать страницу, ни
  // отправлять на вход: при перезагрузке это выбрасывало бы на форму входа
  // авторизованного пользователя.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Загрузка…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // С выданным администратором паролем сервер пускает только на его смену;
  // переадресация лишь избавляет от страниц, которые всё равно не загрузятся.
  if (user.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  if (adminOnly && user.role !== "admin") {
    return <Navigate to="/memos" replace />;
  }

  return <>{children}</>;
}
