import { Trash2, UserPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SignerSpec, User } from "@/services/signflow";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const describe = (user: User) =>
  user.position ? `${user.full_name} — ${user.position}` : user.full_name;

/**
 * Исполнители: сотрудники из справочника или адреса почты. Не подписывают —
 * получают готовый документ после согласования.
 */
export function ExecutorPicker({
  value,
  onChange,
  directory,
}: {
  value: SignerSpec[];
  onChange: (next: SignerSpec[]) => void;
  directory: User[];
}) {
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);

  const emailOf = (person: SignerSpec) =>
    (directory.find((u) => u.id === person.user_id)?.email ?? person.email ?? "").toLowerCase();

  // Один человек дважды — отказ на сервере, в том числе выбранный и из
  // справочника, и адресом. Поэтому сравниваем по почте.
  const add = (person: SignerSpec) => {
    if (!value.some((p) => emailOf(p) === emailOf(person))) onChange([...value, person]);
  };

  // Срабатывает и при уходе из поля: в отличие от пустого уровня маршрута,
  // забытый здесь адрес ничто не остановило бы — исполнитель просто не
  // получил бы документ.
  const addEmail = () => {
    const typed = email.trim().toLowerCase();
    if (!typed) return setInvalid(false);
    if (!EMAIL.test(typed)) return setInvalid(true);
    const known = directory.find((u) => u.email.toLowerCase() === typed);
    add(known ? { user_id: known.id } : { email: typed });
    setEmail("");
    setInvalid(false);
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="space-y-1.5">
          {value.map((person, index) => {
            const user = directory.find((u) => u.id === person.user_id);
            return (
              <li
                key={emailOf(person)}
                className="flex items-center gap-2 rounded-md border bg-secondary/40 px-3 py-1.5 text-sm"
              >
                <span className="truncate">{user ? describe(user) : person.email}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="ml-auto h-7 w-7"
                  aria-label="Убрать исполнителя"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-[220px] flex-1">
          <Label htmlFor="executor-user" className="text-xs text-muted-foreground">
            Из справочника
          </Label>
          <Select value="" onValueChange={(id) => add({ user_id: id })}>
            <SelectTrigger id="executor-user" className="h-9">
              <SelectValue placeholder="Выбрать сотрудника" />
            </SelectTrigger>
            <SelectContent>
              {directory.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {describe(user)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[220px] flex-1">
          <Label htmlFor="executor-email" className="text-xs text-muted-foreground">
            Или адрес почты
          </Label>
          <div className="flex gap-2">
            <Input
              id="executor-email"
              type="email"
              className={invalid ? "h-9 border-destructive" : "h-9"}
              placeholder="name@company.kz"
              value={email}
              aria-invalid={invalid}
              onChange={(e) => {
                setEmail(e.target.value);
                setInvalid(false);
              }}
              onBlur={addEmail}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addEmail();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-9 w-9 shrink-0"
              aria-label="Добавить исполнителя"
              onClick={addEmail}
            >
              <UserPlus className="h-4 w-4" />
            </Button>
          </div>
          {invalid && (
            <p className="pt-1 text-xs text-destructive">
              Адрес не добавлен: введите его полностью, например name@company.kz
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
