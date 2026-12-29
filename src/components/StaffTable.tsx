import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Search, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { matches } from "@/lib/search";
import { errorText } from "@/services/apiclient";
import { adminApi, ROLE_LABEL, type StaffMember } from "@/services/signflow";

/** Записки, которые остановятся на отключённом сотруднике. */
function WaitingMemos({ person }: { person: StaffMember }) {
  if (person.waiting.length === 0) return null;
  return (
    <div className="space-y-1 rounded-md border p-3 text-sm">
      <p className="font-medium">Ждут его решения: {person.waiting.length}</p>
      <ul className="max-h-40 space-y-1 overflow-y-auto">
        {person.waiting.map((memo) => (
          <li key={memo.id}>
            <Link to={`/memos/${memo.id}`} className="text-primary hover:underline">
              {memo.number ? `№ ${memo.number} · ` : ""}
              {memo.title}
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        Эти записки могут остановиться. Автору нужно отозвать записку и отправить новую с
        другим согласующим.
      </p>
    </div>
  );
}

/** Новый пароль виден, только пока открыто это окно: на сервере остаётся хеш. */
function PasswordDialog({
  issued,
  onClose,
}: {
  issued: { person: StaffMember; password: string } | null;
  onClose: () => void;
}) {
  const { toast } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issued?.password ?? "");
      toast({ title: "Пароль скопирован" });
    } catch {
      // Буфер обмена закрыт настройками браузера — пароль можно выделить мышью.
      toast({ variant: "destructive", title: "Не удалось скопировать", description: "Выделите пароль и скопируйте вручную." });
    }
  };

  return (
    <Dialog open={issued !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Случайный щелчок мимо окна не должен стоить ещё одного сброса. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Новый пароль</DialogTitle>
          <DialogDescription>
            {issued?.person.full_name}, логин {issued?.person.email}. Передайте пароль лично: он
            показывается один раз. После входа система предложит сменить его.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <code className="flex-1 select-all break-all rounded-md border bg-muted px-3 py-2 text-lg">
            {issued?.password}
          </code>
          <Button variant="outline" size="icon" onClick={copy} aria-label="Скопировать пароль">
            <Copy className="h-4 w-4" />
          </Button>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Готово</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type Pending = { person: StaffMember; action: "reset" | "disable" };

/** Перечень сотрудников для администратора: сброс пароля, отключение, возврат. */
export function StaffTable() {
  const { user: me } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const staff = useQuery({ queryKey: ["staff"], queryFn: adminApi.staff });

  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [issued, setIssued] = useState<{ person: StaffMember; password: string } | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["staff"] });
    // Справочник для выбора согласующих: отключённых в нём нет.
    queryClient.invalidateQueries({ queryKey: ["users"] });
  };
  const onError = (err: unknown) =>
    toast({ variant: "destructive", title: "Не удалось", description: errorText(err) });

  const reset = useMutation({
    mutationFn: (person: StaffMember) => adminApi.resetPassword(person.id),
    onSuccess: (password, person) => {
      setIssued({ person, password });
      refresh();
    },
    onError,
    // Пароль не должен оставаться в кэше после закрытия окна.
    gcTime: 0,
  });

  const setActive = useMutation({
    mutationFn: ({ person, active }: { person: StaffMember; active: boolean }) =>
      adminApi.setUserActive(person.id, active),
    onSuccess: (person) => {
      refresh();
      toast({
        title: person.is_active ? "Сотрудник включён" : "Сотрудник отключён",
        description: person.full_name,
      });
    },
    onError,
  });

  const busy = reset.isPending || setActive.isPending;

  const closeIssued = () => {
    setIssued(null);
    reset.reset();
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.action === "reset") reset.mutate(pending.person);
    else setActive.mutate({ person: pending.person, active: false });
  };

  if (staff.isError) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          {errorText(staff.error, "Не удалось загрузить сотрудников")}
        </CardContent>
      </Card>
    );
  }

  const people = (staff.data ?? []).filter((p) => matches(query, p.full_name, p.position, p.email));

  return (
    <>
      <div className="relative mb-3 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Поиск сотрудника"
          placeholder="Имя, должность или почта"
          className="pl-9"
        />
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Сотрудник</TableHead>
                <TableHead>Почта</TableHead>
                <TableHead>Роль</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.data && people.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                    Никого не найдено
                  </TableCell>
                </TableRow>
              )}
              {people.map((person) => (
                <TableRow key={person.id}>
                  <TableCell>
                    <div className={person.is_active ? "font-medium" : "font-medium text-muted-foreground"}>
                      {person.full_name}
                    </div>
                    {person.position && (
                      <div className="text-xs text-muted-foreground">{person.position}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{person.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">{ROLE_LABEL[person.role] ?? person.role}</Badge>
                      {!person.is_active && <Badge variant="outline">Отключён</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {/* Себя отключить нельзя, свой пароль меняют кнопкой с ключом. */}
                    {person.id === me?.id ? (
                      <div className="text-right text-xs text-muted-foreground">это вы</div>
                    ) : (
                      <div className="flex flex-wrap justify-end gap-2">
                        {person.is_active ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => setPending({ person, action: "reset" })}
                            >
                              <KeyRound className="mr-2 h-4 w-4" />
                              {person.has_password ? "Сбросить пароль" : "Выдать пароль"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => setPending({ person, action: "disable" })}
                            >
                              <UserX className="mr-2 h-4 w-4" />
                              Отключить
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => setActive.mutate({ person, active: true })}
                          >
                            <UserCheck className="mr-2 h-4 w-4" />
                            Включить
                          </Button>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.action === "disable"
                ? "Отключить сотрудника?"
                : pending?.person.has_password
                  ? "Сбросить пароль?"
                  : "Выдать пароль?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.action === "disable"
                ? `${pending.person.full_name} не сможет войти, а ссылки на подпись из писем перестанут работать. Записки и подписи сохранятся. Сотрудника можно включить обратно.`
                : pending?.person.has_password
                  ? `Прежний пароль перестанет работать. Новый пароль для ${pending.person.email} появится на экране один раз.`
                  : `Пароль для ${pending?.person.email} появится на экране один раз. С ним сотрудник сможет входить в систему.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending?.action === "disable" && <WaitingMemos person={pending.person} />}
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={confirm}>
              {pending?.action === "disable"
                ? "Отключить"
                : pending?.person.has_password
                  ? "Сбросить"
                  : "Выдать"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PasswordDialog issued={issued} onClose={closeIssued} />
    </>
  );
}
