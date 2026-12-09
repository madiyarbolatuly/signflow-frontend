import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "@/components/AppLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Toaster } from "@/components/ui/toaster";
import Admin from "@/pages/Admin";
import ChangePassword from "@/pages/ChangePassword";
import Login from "@/pages/Login";
import MemoDetail from "@/pages/MemoDetail";
import Memos from "@/pages/Memos";
import NewMemo from "@/pages/NewMemo";
import NotFound from "@/pages/NotFound";
import PublicSign from "@/pages/PublicSign";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Состояние маршрута меняют другие люди, поэтому список и карточка
      // перечитываются при возврате на вкладку.
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

/** Страницы под авторизацией всегда внутри общего макета. */
function Private({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  return (
    <ProtectedRoute adminOnly={adminOnly}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* Без авторизации и без общего макета: подписант не пользователь системы. */}
        <Route path="/sign/:token" element={<PublicSign />} />

        <Route path="/" element={<Navigate to="/memos" replace />} />
        <Route path="/memos" element={<Private><Memos /></Private>} />
        <Route path="/memos/new" element={<Private><NewMemo /></Private>} />
        <Route path="/memos/:id" element={<Private><MemoDetail /></Private>} />
        <Route path="/admin" element={<Private adminOnly><Admin /></Private>} />
        {/* Без общего макета: при обязательной смене меню всё равно закрыто. */}
        <Route
          path="/change-password"
          element={<ProtectedRoute><ChangePassword /></ProtectedRoute>}
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </QueryClientProvider>
  );
}
