import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Paperclip, Send, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
  // «Кому» построчно. Подставляется из шаблона, автор может поправить —
  // например, для заявления в другое юрлицо группы.
  const [addressee, setAddressee] = useState("");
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
    setAddressee((chosen?.body_schema?.addressee ?? []).join("\n"));
    setValues({});
  };

  // В тело идёт ровно то, что показал предпросмотр: без пустых полей.
  const body = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(values)
          .map(([name, value]) => [name, value.trim()])
          .filter(([, value]) => value.length > 0),
      ),
    [values],
  );

  // Лист предпросмотра строит сервер — тем же кодом, что PDF. Запрос уходит
  // через 300 мс после последнего нажатия, а не на каждую букву.
  const [renderInput, setRenderInput] = useState({ templateId, body, addressee });
  useEffect(() => {
    const timer = setTimeout(() => setRenderInput({ templateId, body, addressee }), 300);
    return () => clearTimeout(timer);
  }, [templateId, body, addressee]);

  const preview = useQuery({
    queryKey: ["render", renderInput],
    queryFn: () =>
      memoApi.render({
        template_id: renderInput.templateId ? Number(renderInput.templateId) : null,
        body: renderInput.body,
        addressee: renderInput.addressee.trim() || null,
      }),
    // Пока считается новый вариант, на листе остаётся предыдущий, а не
    // пустое место: лист не должен мигать при каждом нажатии.
    placeholderData: keepPreviousData,
  });

  const isLetter = Boolean(template?.text_template);

  const missingRequired = fields
    .filter((f) => f.required && !(values[f.name] || "").trim())
    .map((f) => f.label);

  const previewFields: PaperField[] = preview.data?.fields ?? [];

  const emptyLevels = route.some((level) => level.signers.length === 0);
  const canSubmit =
    title.trim().length > 0 && route.length > 0 && !emptyLevels && missingRequired.length === 0;

  const submit = async () => {
    setBusy(true);
    try {
      const memo = await memoApi.create({
        title: title.trim(),
        template_id: template ? template.id : null,
        body,
        addressee: isLetter ? addressee.trim() || null : null,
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
      <h1 className="text-2xl font-semibold">Новый документ</h1>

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
                <Label htmlFor="title">{isLetter ? "Название в списке документов" : "Тема"}</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>

              {isLetter && (
                <div className="space-y-1.5">
                  <Label htmlFor="addressee">Кому</Label>
                  <Textarea
                    id="addressee"
                    rows={3}
                    value={addressee}
                    onChange={(e) => setAddressee(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Как на бланке, по строкам. Поменяйте, если заявление в другое юрлицо.
                  </p>
                </div>
              )}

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
            document={preview.data?.document}
            date={new Date()}
            title={title}
            fields={previewFields}
            authorName={user?.full_name}
            authorPosition={user?.position}
          />
          <p className="text-xs text-muted-foreground">
            Так документ увидят согласующие и так он будет напечатан в PDF. Лист
            согласования добавится после решений.
          </p>
        </aside>
      </div>

      {(missingRequired.length > 0 || emptyLevels) && (
        // Текст — основным цветом, а не `text-warning-foreground`: тот
        // рассчитан на сплошную жёлтую заливку и в светлой теме белый, а
        // здесь фон жёлтый лишь на 10 % — белое на почти белом не читалось.
        // Предупреждение передают рамка и значок.
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <p>
            <span className="font-medium">Перед отправкой: </span>
            {[
              missingRequired.length > 0 ? `заполните «${missingRequired.join("», «")}»` : null,
              emptyLevels ? "добавьте согласующих в каждый уровень" : null,
            ]
              .filter(Boolean)
              .join("; ")}
          </p>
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
