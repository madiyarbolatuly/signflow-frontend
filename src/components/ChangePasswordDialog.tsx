import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
 * Окно смены пароля. Открывается само сразу после входа с паролем, который
 * выдал администратор, и по кнопке с ключом в шапке. Смена не обязательна:
 * «Позже» просто закрывает окно, при следующем входе оно появится снова.
 */
export function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user, changePassword } = useAuth();
  const { toast } = useToast();
  const issued = Boolean(user?.must_change_password);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Введённое не переживает закрытия окна: пароли не должны оставаться в форме.
  useEffect(() => {
    if (!open) {
      setCurrent("");
      setNext("");
      setRepeat("");
      setError(null);
    }
  }, [open]);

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
      onOpenChange(false);
    } catch (err) {
      setError(errorText(err, "Не удалось сменить пароль"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Смена пароля</DialogTitle>
          <DialogDescription>
            {issued
              ? "Вы вошли с паролем, который выдал администратор. Рекомендуем задать свой — это можно сделать и позже, кнопкой с ключом вверху."
              : "Задайте новый пароль для входа."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {/* Скрытое поле с логином: менеджер паролей браузера понимает,
              для какой учётной записи сохранить новый пароль. */}
          <input type="email" autoComplete="username" value={user?.email ?? ""} readOnly hidden />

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

          {/* На телефоне кнопки друг под другом, основная сверху. */}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Позже
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Сохраняем…" : "Сменить пароль"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
