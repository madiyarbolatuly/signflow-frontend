import { ArrowDown, Plus, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { POLICY_LABEL, type GroupPolicy, type LevelSpec, type User } from "@/services/signflow";

/**
 * Конструктор маршрута согласования.
 *
 * Уровни идут сверху вниз и проходятся строго последовательно. Внутри одного
 * уровня согласующие получают задание одновременно, и политика уровня решает,
 * когда он считается закрытым: «подписывают все» или «достаточно одного».
 *
 * Последовательный маршрут здесь — это просто несколько уровней по одному
 * человеку; отдельного режима для него нет, как и в схеме на сервере.
 */
export function RouteBuilder({
  value,
  onChange,
  directory,
}: {
  value: LevelSpec[];
  onChange: (next: LevelSpec[]) => void;
  directory: User[];
}) {
  const [externalEmail, setExternalEmail] = useState<Record<number, string>>({});

  const update = (index: number, patch: Partial<LevelSpec>) => {
    onChange(value.map((level, i) => (i === index ? { ...level, ...patch } : level)));
  };

  const addLevel = () => onChange([...value, { policy: "all", signers: [] }]);

  const removeLevel = (index: number) => onChange(value.filter((_, i) => i !== index));

  const addFromDirectory = (index: number, userId: string) => {
    const user = directory.find((u) => u.id === userId);
    if (!user) return;
    const level = value[index];
    // Один и тот же согласующий дважды в одном уровне — отказ на сервере,
    // поэтому не даём его добавить и здесь.
    if (level.signers.some((s) => s.user_id === userId)) return;
    update(index, { signers: [...level.signers, { user_id: userId }] });
  };

  const addExternal = (index: number) => {
    const email = (externalEmail[index] || "").trim().toLowerCase();
    if (!email) return;
    const level = value[index];
    if (level.signers.some((s) => (s.email || "").toLowerCase() === email)) return;
    update(index, { signers: [...level.signers, { email }] });
    setExternalEmail((prev) => ({ ...prev, [index]: "" }));
  };

  const removeSigner = (levelIndex: number, signerIndex: number) => {
    const level = value[levelIndex];
    update(levelIndex, { signers: level.signers.filter((_, i) => i !== signerIndex) });
  };

  const describe = (signer: { user_id?: string; email?: string }) => {
    if (signer.user_id) {
      const user = directory.find((u) => u.id === signer.user_id);
      if (user) return user.position ? `${user.full_name} — ${user.position}` : user.full_name;
    }
    return signer.email ?? "—";
  };

  return (
    <div className="space-y-3">
      {value.map((level, index) => (
        <div key={index}>
          <Card>
            <CardContent className="space-y-3 pt-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="secondary">Уровень {index + 1}</Badge>

                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Условие</Label>
                  <Select
                    value={level.policy}
                    onValueChange={(policy) => update(index, { policy: policy as GroupPolicy })}
                  >
                    <SelectTrigger className="h-8 w-[170px] sm:w-[220px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Подписывают все</SelectItem>
                      <SelectItem value="any">Достаточно одного</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {level.signers.length > 1 && (
                  <span className="text-xs text-muted-foreground">
                    Параллельно, {POLICY_LABEL[level.policy]}
                  </span>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="ml-auto text-destructive"
                  onClick={() => removeLevel(index)}
                  title="Удалить уровень"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {level.signers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Добавьте хотя бы одного согласующего — пустой уровень сервер не примет.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {level.signers.map((signer, signerIndex) => (
                    <li
                      key={signerIndex}
                      className="flex items-center gap-2 rounded-md border bg-secondary/40 px-3 py-1.5 text-sm"
                    >
                      <span className="truncate">{describe(signer)}</span>
                      {!signer.user_id && (
                        <Badge variant="outline" className="text-xs">
                          по ссылке
                        </Badge>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="ml-auto h-7 w-7"
                        onClick={() => removeSigner(index, signerIndex)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[220px] flex-1">
                  <Label className="text-xs text-muted-foreground">Из справочника</Label>
                  <Select value="" onValueChange={(id) => addFromDirectory(index, id)}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Выбрать сотрудника" />
                    </SelectTrigger>
                    <SelectContent>
                      {directory.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.full_name}
                          {user.position ? ` — ${user.position}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="min-w-[220px] flex-1">
                  <Label className="text-xs text-muted-foreground">
                    Или адрес почты — подпишет по ссылке, без регистрации
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      className="h-9"
                      placeholder="boss@company.kz"
                      value={externalEmail[index] || ""}
                      onChange={(e) =>
                        setExternalEmail((prev) => ({ ...prev, [index]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addExternal(index);
                        }
                      }}
                    />
                    <Button type="button" variant="secondary" size="icon" className="h-9 w-9" onClick={() => addExternal(index)}>
                      <UserPlus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {index < value.length - 1 && (
            <div className="flex justify-center py-1 text-muted-foreground">
              <ArrowDown className="h-4 w-4" />
            </div>
          )}
        </div>
      ))}

      <Button type="button" variant="outline" onClick={addLevel} className="w-full">
        <Plus className="mr-2 h-4 w-4" />
        Добавить уровень
      </Button>
    </div>
  );
}
