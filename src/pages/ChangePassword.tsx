import { FileText } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { errorText } from "@/services/apiclient";

const MIN_LENGTH = 8;

/** Ошибка, которую видно до отправки. Сервер проверяет то же самое. */
function localError(current: string, next: string, repeat: string): string | null {
  if (next.length < MIN_LENGTH) return `Новый пароль — не короче ${MIN_LENGTH} символов`;
  if (new TextEncoder().encode(next).length > 72) return "Новый пароль слишком длинный";
  if (next === current) return "Новый пароль должен отличаться от текущего";
  if (next !== repeat) return "Пароли не совпадают";
  return null;
}

/**
 * Смена пароля. Обязательна при первом входе с паролем, выданным
 * администратором, и доступна из шапки в любой момент потом. Отдельная
 * страница без общего макета: при обязательной смене пункты меню всё равно
 * не открылись бы.
 */
export default function ChangePassword() {
  const { user, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const forced = Boolean(user?.must_change_password);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = localError(current, next, repeat);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      toast({ title: "Пароль изменён" });
      navigate("/memos", { replace: true });
    } catch (err) {
      setError(errorText(err, "Не удалось сменить пароль"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-primary" />
            УчетЭДО
          </div>
          <CardTitle className="text-xl">Смена пароля</CardTitle>
          <CardDescription>
            {forced
              ? "Вы вошли с паролем, который выдал администратор. Придумайте свой — после этого откроется система."
              : user?.email}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {/* Скрытое поле с логином: менеджер паролей браузера понимает,
                для какой учётной записи сохранить новый пароль. */}
            <input
              type="email"
              autoComplete="username"
              value={user?.email ?? ""}
              readOnly
              hidden
            />

            <div className="space-y-1.5">
              <Label htmlFor="current-password">Текущий пароль</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password">Новый пароль</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Не короче {MIN_LENGTH} символов.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="repeat-password">Новый пароль ещё раз</Label>
              <Input
                id="repeat-password"
                type="password"
                autoComplete="new-password"
                required
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
            </div>

            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Сохраняем…" : "Сменить пароль"}
            </Button>

            {forced ? (
              <Button type="button" variant="ghost" className="w-full" onClick={logout}>
                Выйти
              </Button>
            ) : (
              <Button type="button" variant="ghost" className="w-full" asChild>
                <Link to="/memos">Отмена</Link>
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
