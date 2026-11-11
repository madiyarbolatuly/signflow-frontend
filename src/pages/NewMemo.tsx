import { useQuery } from "@tanstack/react-query";
import { Paperclip, Send, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { MemoPaper, type PaperField } from "@/components/MemoPaper";
import { RouteBuilder } from "@/components/RouteBuilder";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { displayValue } from "@/lib/format";
import { errorText } from "@/services/apiclient";
import { adminApi, memoApi, type LevelSpec, type TemplateField } from "@/services/signflow";

export default function NewMemo() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const templates = useQuery({ queryKey: ["templates"], queryFn: adminApi.templates });
  const directory = useQuery({ queryKey: ["users"], queryFn: adminApi.users });

  const [templateId, setTemplateId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [route, setRoute] = useState<LevelSpec[]>([{ policy: "all", signers: [] }]);
  const [busy, setBusy] = useState(false);

  const template = useMemo(
    () => templates.data?.find((t) => String(t.id) === templateId),
    [templates.data, templateId],
  );
  const fields: TemplateField[] = template?.body_schema?.fields ?? [];

  const pickTemplate = (id: string) => {
    setTemplateId(id);
    const chosen = templates.data?.find((t) => String(t.id) === id);
    // Заголовок подставляется из шаблона только если автор его не менял —
    // иначе выбор шаблона затирал бы уже написанное.
    if (chosen && !title.trim()) setTitle(chosen.title);
    setValues({});
  };

  const missingRequired = fields
    .filter((f) => f.required && !(values[f.name] || "").trim())
    .map((f) => f.label);

  // Что попадёт в документ. Пустые необязательные поля в записку не идут
  // вовсе — строка «Основание: —» в документе только мешает; пустое
  // обязательное показывается как незаполненное, чтобы его было видно на
  // листе, а не только в подсказке под формой.
  const filled = (name: string) => (values[name] || "").trim().length > 0;
  const previewFields: PaperField[] = fields
    .filter((f) => filled(f.name) || f.required)
    .map((f) => ({
      name: f.name,
      label: f.label,
      display: displayValue(values[f.name], f.type),
      missing: !filled(f.name),
    }));

  const emptyLevels = route.some((level) => level.signers.length === 0);
  const canSubmit =
    title.trim().length > 0 && route.length > 0 && !emptyLevels && missingRequired.length === 0;

  const submit = async () => {
    setBusy(true);
    try {
      const memo = await memoApi.create({
        title: title.trim(),
        template_id: template ? template.id : null,
        // В тело идёт ровно то, что показал предпросмотр: без пустых полей.
        body: Object.fromEntries(
          Object.entries(values)
            .map(([name, value]) => [name, value.trim()])
            .filter(([, value]) => value.length > 0),
        ),
      });

      // Вложения прикрепляются к черновику: после запуска маршрута состав
      // файлов менять нельзя, иначе подписант согласует один комплект, а в
      // деле окажется другой.
      for (const file of files) {
        await memoApi.upload(memo.id, file);
      }

      await memoApi.submit(memo.id, route);

      toast({
        title: "Записка отправлена",
        description: "Согласующие получили ссылки на подписание.",
      });
      navigate(`/memos/${memo.id}`, { replace: true });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Не удалось отправить",
        description: errorText(err),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Новая служебная записка</h1>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Содержание</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Шаблон</Label>
                <Select value={templateId} onValueChange={pickTemplate}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите шаблон или заполните свободно" />
                  </SelectTrigger>
                  <SelectContent>
                    {(templates.data ?? []).map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="title">Тема</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>

              {fields.map((field) => (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={field.name}>
                    {field.label}
                    {field.required && <span className="ml-1 text-destructive">*</span>}
                  </Label>

                  {field.type === "textarea" ? (
                    <Textarea
                      id={field.name}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                    />
                  ) : field.type === "select" ? (
                    <Select
                      value={values[field.name] || ""}
                      onValueChange={(v) => setValues((p) => ({ ...p, [field.name]: v }))}
                    >
                      <SelectTrigger id={field.name}>
                        <SelectValue placeholder="Выберите значение" />
                      </SelectTrigger>
                      <SelectContent>
                        {(field.options ?? []).map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id={field.name}
                      type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                    />
                  )}
                </div>
              ))}

              <div className="space-y-1.5">
                <Label htmlFor="files">Вложения</Label>
                <Input
                  id="files"
                  type="file"
                  multiple
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                />
                {files.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {files.map((file, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Paperclip className="h-3.5 w-3.5" />
                        <span className="truncate">{file.name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => setFiles((p) => p.filter((_, i) => i !== index))}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Маршрут согласования</CardTitle>
              <CardDescription>
                Уровни проходятся по очереди. Несколько человек на одном уровне получают
                задание одновременно.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RouteBuilder value={route} onChange={setRoute} directory={directory.data ?? []} />
            </CardContent>
          </Card>
        </div>

        {/* Лист обновляется по мере ввода. На широком экране он закреплён
            рядом с формой, на телефоне идёт следом за ней. */}
        <aside className="space-y-2 lg:sticky lg:top-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Предпросмотр документа
          </p>
          <MemoPaper
            date={new Date()}
            title={title}
            fields={previewFields}
            authorName={user?.full_name}
            authorPosition={user?.position}
          />
          <p className="text-xs text-muted-foreground">
            Так записку увидят согласующие. Лист согласования добавится к документу
            после решений.
          </p>
        </aside>
      </div>

      {(missingRequired.length > 0 || emptyLevels) && (
        <div className="rounded-md bg-warning/10 px-3 py-2 text-sm text-warning-foreground">
          <span className="font-medium text-foreground">Перед отправкой: </span>
          {[
            missingRequired.length > 0 ? `заполните «${missingRequired.join("», «")}»` : null,
            emptyLevels ? "добавьте согласующих в каждый уровень" : null,
          ]
            .filter(Boolean)
            .join("; ")}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate("/memos")}>
          Отмена
        </Button>
        <Button onClick={submit} disabled={!canSubmit || busy}>
          <Send className="mr-2 h-4 w-4" />
          {busy ? "Отправляем…" : "Отправить на согласование"}
        </Button>
      </div>
    </div>
  );
}
