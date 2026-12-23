import { FileText, KeyRound, Library, LogOut, Plus, Settings, Inbox } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/memos", label: "Служебные записки", icon: Inbox },
  { to: "/memos/new", label: "Создать", icon: Plus },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, passwordPrompt, dismissPasswordPrompt } = useAuth();
  const { pathname } = useLocation();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const setPasswordDialog = (open: boolean) => {
    setPasswordOpen(open);
    if (!open) dismissPasswordPrompt();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <Link to="/memos" className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-primary" />
            УчетЭДО
          </Link>

          {/* Переносится на вторую строку: у администратора три пункта, и
              на телефоне они не помещались — страница уезжала вбок. */}
          <nav className="flex flex-wrap items-center gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                // Точное совпадение для /memos/new, иначе пункт «Создать»
                // подсвечивается и на карточке записки /memos/12.
                end={to === "/memos/new"}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                    isActive || (to === "/memos" && pathname.startsWith("/memos/") && pathname !== "/memos/new")
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-secondary",
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}

            {user?.role === "admin" && (
              <NavLink
                to="/registry"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                    isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary",
                  )
                }
              >
                <Library className="h-4 w-4" />
                Все записки
              </NavLink>
            )}

            {user?.role === "admin" && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                    isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary",
                  )
                }
              >
                <Settings className="h-4 w-4" />
                Администрирование
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <div className="text-right text-sm leading-tight">
              <div className="font-medium">{user?.full_name}</div>
              {user?.position && (
                <div className="text-xs text-muted-foreground">{user.position}</div>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setPasswordOpen(true)}
              title="Сменить пароль"
              aria-label="Сменить пароль"
            >
              <KeyRound className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={logout} title="Выйти">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

      <ChangePasswordDialog open={passwordPrompt || passwordOpen} onOpenChange={setPasswordDialog} />
    </div>
  );
}
