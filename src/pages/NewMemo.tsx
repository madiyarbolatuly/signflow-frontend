import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Paperclip, Send, TriangleAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ExecutorPicker } from "@/components/ExecutorPicker";
import { MemoPaper, type PaperField } from "@/components/MemoPaper";
import { RouteBuilder } from "@/components/RouteBuilder";
import { TableField } from "@/components/TableField";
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
import {
  adminApi,
  companyApi,
  memoApi,
  type Company,
  type LevelSpec,
  type SignerSpec,
  type TableRowValue,
  type Template,
  type TemplateField,
  type User,
} from "@/services/signflow";

/** «Иванов Иван Иванович» → «Иванов И. И.» */
const shortName = (fullName: string) => {
  const [surname = "", ...rest] = fullName.trim().split(/\s+/);
  return [surname, ...rest.slice(0, 2).map((part) => `${part[0]}.`)].join(" ");
};

/**
 * «Кому» по умолчанию: директор выбранной компании, иначе адресат из шаблона.
 * Записки о деньгах идут человеку на определённой должности — его фамилия
 * берётся из справочника, поэтому смена человека ничего не ломает.
 */
function defaultAddressee(
  company?: Company,
  template?: Template,
  directory: User[] = [],
): string {
  const position = template?.body_schema?.addressee_position?.toLowerCase();
  if (position) {
    const person = directory.find((u) => u.position?.trim().toLowerCase() === position);
    return [
      ...(template?.body_schema?.addressee ?? []),
      ...(person ? [shortName(person.full_name)] : []),
    ].join("\n");
  }
  const lines = company?.addressee?.length ? company.addressee : template?.body_schema?.addressee;
  return (lines ?? []).join("\n");
}

/** Тип поля шаблона → тип поля ввода. Сумма — текст: в нём бывают пробелы. */
const INPUT_TYPE: Partial<Record<TemplateField["type"], string>> = {
  number: "number",
  date: "date",
  month: "month",
};

/**
 * Маршрут вслед за выбором ответственных: ушедшие из формы убираются,
 * новые встают на первый уровень. Остальное, что собрал автор, не трогаем.
 */
function syncRoute(route: LevelSpec[], before: string[], after: string[]): LevelSpec[] {
  const gone = new Set(before.filter((id) => !after.includes(id)));
  const next = route.map((level) => ({
    ...level,
    signers: level.signers.filter((s) => !s.user_id || !gone.has(s.user_id)),
  }));
  const present = new Set(next.flatMap((level) => level.signers.map((s) => s.user_id)));
  const added = [...new Set(after)].filter((id) => !present.has(id));
  if (added.length === 0) return next;
  const [first = { policy: "all" as const, signers: [] }, ...rest] = next;
  return [{ ...first, signers: [...first.signers, ...added.map((id) => ({ user_id: id }))] }, ...rest];
}

/**
 * Предел на один файл. Сервер принимает 25 МБ, но столько же пропускает nginx
 * на весь запрос вместе с обёрткой формы, поэтому здесь чуть меньше.
 */
const MAX_FILE_MB = 24;

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} КБ`
    : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} МБ`;

const sameFile = (a: File, b: File) =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export default function NewMemo() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const templates = useQuery({ queryKey: ["templates"], queryFn: adminApi.templates });
  const directory = useQuery({ queryKey: ["users"], queryFn: adminApi.users });
  const companies = useQuery({ queryKey: ["companies"], queryFn: companyApi.list });

  const [templateId, setTemplateId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  // Поля-таблицы отдельно: у них значение — строки, а не текст.
  const [tables, setTables] = useState<Record<string, TableRowValue[]>>({});
  // Компания — чей бланк: шапка и адресат «Кому». По умолчанию — компания
  // из отдела сотрудника.
  const [companyId, setCompanyId] = useState<string>("");
  // «Кому» построчно. Подставляется из компании, автор может поправить. Пока
  // автор его не трогал, смена компании или шаблона его обновляет.
  const [addressee, setAddressee] = useState("");
  const [addresseeEdited, setAddresseeEdited] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [route, setRoute] = useState<LevelSpec[]>([{ policy: "all", signers: [] }]);
  const [executors, setExecutors] = useState<SignerSpec[]>([]);
  const [busy, setBusy] = useState(false);

  const template = useMemo(
    () => templates.data?.find((t) => String(t.id) === templateId),
    [templates.data, templateId],
  );
  const fields: TemplateField[] = template?.body_schema?.fields ?? [];
  const company = useMemo(
    () => companies.data?.find((c) => String(c.id) === companyId),
    [companies.data, companyId],
  );

  // Когда справочник загрузился — выбрать компанию сотрудника.
  useEffect(() => {
    if (companyId || !companies.data?.length) return;
    const preferred = companies.data.find((c) => c.is_default) ?? companies.data[0];
    setCompanyId(String(preferred.id));
  }, [companies.data, companyId]);

  // Адресат следует за компанией и шаблоном, пока автор не вписал свой.
  useEffect(() => {
    if (!addresseeEdited) setAddressee(defaultAddressee(company, template, directory.data));
  }, [company, template, addresseeEdited, directory.data]);

  // Ответственные обходного листа — они же согласующие.
  const employeeNames = useMemo(
    () => (template?.body_schema?.fields ?? []).filter((f) => f.type === "employee").map((f) => f.name),
    [template],
  );
  const idsIn = (from: Record<string, string>) =>
    employeeNames.map((name) => from[name]).filter(Boolean);
  const setEmployees = (patch: Record<string, string>) => {
    const next = { ...values, ...patch };
    setValues(next);
    setRoute((current) => syncRoute(current, idsIn(values), idsIn(next)));
  };

  const suggested = useQuery({
    queryKey: ["suggested-signers", templateId, companyId],
    queryFn: () => memoApi.suggestedSigners(Number(templateId), companyId ? Number(companyId) : null),
    enabled: employeeNames.length > 0,
  });
  // Что подставлено само: при смене компании такое заменяется, а выбранное
  // автором остаётся.
  const [autoFilled, setAutoFilled] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!suggested.data) return;
    const patch = Object.fromEntries(
      employeeNames
        .filter((name) => !values[name] || values[name] === autoFilled[name])
        .map((name) => [name, suggested.data[name] ?? ""]),
    );
    if (Object.entries(patch).some(([name, id]) => (values[name] ?? "") !== id)) setEmployees(patch);
    setAutoFilled(suggested.data);
    // Только когда пришла новая подсказка, а не на каждый выбор в форме.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested.data]);

  const pickTemplate = (id: string) => {
    setTemplateId(id);
    const chosen = templates.data?.find((t) => String(t.id) === id);
    // Заголовок подставляется из шаблона, если он пуст или сам взят из
    // другого шаблона. Написанное автором выбор шаблона не затирает.
    const titleIsAuto = !title.trim() || templates.data?.some((t) => t.title === title);
    if (chosen && titleIsAuto) setTitle(chosen.title);
    setRoute((current) => syncRoute(current, idsIn(values), []));
    setValues({});
    setTables({});
    setAutoFilled({});
  };

  // В тело идёт ровно то, что показал предпросмотр: без пустых полей.
  const body = useMemo(
    () =>
      Object.fromEntries<string | TableRowValue[]>(
        [
          ...Object.entries(values).map(([name, value]) => [name, value.trim()] as const),
          // Нетронутые строки таблицы в документ не идут.
          ...Object.entries(tables).map(
            ([name, rows]) =>
              [name, rows.filter((row) => Object.values(row).some((cell) => cell.trim()))] as const,
          ),
        ].filter(([, value]) => value.length > 0),
      ),
    [values, tables],
  );

  // Лист предпросмотра строит сервер — тем же кодом, что PDF. Запрос уходит
  // через 300 мс после последнего нажатия, а не на каждую букву.
  const [renderInput, setRenderInput] = useState({ templateId, body, addressee, companyId });
  useEffect(() => {
    const timer = setTimeout(
      () => setRenderInput({ templateId, body, addressee, companyId }),
      300,
    );
    return () => clearTimeout(timer);
  }, [templateId, body, addressee, companyId]);

  const preview = useQuery({
    queryKey: ["render", renderInput],
    queryFn: () =>
      memoApi.render({
        template_id: renderInput.templateId ? Number(renderInput.templateId) : null,
        body: renderInput.body,
        addressee: renderInput.addressee.trim() || null,
        company_id: renderInput.companyId ? Number(renderInput.companyId) : null,
      }),
    // Пока считается новый вариант, на листе остаётся предыдущий, а не
    // пустое место: лист не должен мигать при каждом нажатии.
    placeholderData: keepPreviousData,
  });

  const isLetter = Boolean(template?.text_template);
  // На обходном листе нет «Кому».
  const hasAddressee = isLetter && !template?.body_schema?.checklist;

  const missingRequired = fields
    .filter((f) => f.required && !body[f.name])
    .map((f) => f.label);

  const previewFields: PaperField[] = preview.data?.fields ?? [];

  // Ошибки формата (IBAN, сумма) считает сервер — тем же кодом, что проверяет
  // при сохранении. Показываются только для того, что сейчас в форме.
  const fieldErrors = Object.fromEntries(
    (preview.data?.fields ?? [])
      .filter((f) => f.error && body[f.name])
      .map((f) => [f.name, f.error as string]),
  );
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const requiredAttachment = template?.body_schema?.required_attachment;
  const missingAttachment = Boolean(requiredAttachment) && files.length === 0;

  // Те же правила, что на сервере: без ответственного в маршруте его строка
  // осталась бы пустой, а «достаточно одного» оставило бы пустыми остальные.
  const unrouted = fields
    .filter((f) => f.type === "employee" && values[f.name])
    .filter(
      (f) =>
        !route.some(
          (level) =>
            level.signers.some((s) => s.user_id === values[f.name]) &&
            (level.policy === "all" || level.signers.length === 1),
        ),
    )
    .map((f) => f.label);

  const emptyLevels = route.some((level) => level.signers.length === 0);
  const canSubmit =
    title.trim().length > 0 &&
    route.length > 0 &&
    !emptyLevels &&
    missingRequired.length === 0 &&
    !hasFieldErrors &&
    unrouted.length === 0 &&
    !missingAttachment;

  /** Добавляет к уже выбранным: файлы часто лежат в разных папках. */
  const addFiles = (picked: File[]) => {
    const rejected = picked.filter((f) => f.size === 0 || f.size > MAX_FILE_MB * 1024 * 1024);
    // Проверка до отправки: отказ сервера на пятом файле оставил бы черновик
    // с четырьмя.
    if (rejected.length > 0) {
      toast({
        variant: "destructive",
        title: "Не все файлы добавлены",
        description: rejected
          .map((f) => `${f.name} — ${f.size === 0 ? "пустой" : `больше ${MAX_FILE_MB} МБ`}`)
          .join("; "),
      });
    }
    setFiles((current) =>
      picked
        .filter((f) => !rejected.includes(f))
        .reduce((all, f) => (all.some((x) => sameFile(x, f)) ? all : [...all, f]), current),
    );
  };

  const submit = async () => {
    setBusy(true);
    try {
      const memo = await memoApi.create({
        title: title.trim(),
        template_id: template ? template.id : null,
        body,
        addressee: hasAddressee ? addressee.trim() || null : null,
        company_id: company ? company.id : null,
      });

      // Вложения прикрепляются к черновику: после запуска маршрута состав
      // файлов менять нельзя, иначе подписант согласует один комплект, а в
      // деле окажется другой.
      for (const file of files) {
        await memoApi.upload(memo.id, file);
      }

      await memoApi.submit(memo.id, route, executors);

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

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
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

              {isLetter && (companies.data?.length ?? 0) > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="company">Компания (бланк)</Label>
                  <Select
                    value={companyId}
                    onValueChange={setCompanyId}
                    // Одна компания — выбирать не из чего.
                    disabled={(companies.data?.length ?? 0) < 2}
                  >
                    <SelectTrigger id="company">
                      <SelectValue placeholder="Выберите компанию" />
                    </SelectTrigger>
                    <SelectContent>
                      {(companies.data ?? []).map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {hasAddressee && !template?.body_schema?.addressee_position
                      ? "Шапка бланка и адресат берутся из реквизитов компании."
                      : "Шапка бланка берётся из реквизитов компании."}
                  </p>
                </div>
              )}

              {hasAddressee && (
                <div className="space-y-1.5">
                  <Label htmlFor="addressee">Кому</Label>
                  <Textarea
                    id="addressee"
                    rows={3}
                    value={addressee}
                    onChange={(e) => {
                      setAddressee(e.target.value);
                      setAddresseeEdited(true);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Как на бланке, по строкам.
                    {addresseeEdited && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="underline underline-offset-2 hover:text-foreground"
                          onClick={() => setAddresseeEdited(false)}
                        >
                          Вернуть прежнего адресата
                        </button>
                      </>
                    )}
                  </p>
                </div>
              )}

              {fields.map((field) => (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={field.name}>
                    {field.label}
                    {field.required && <span className="ml-1 text-destructive">*</span>}
                  </Label>

                  {field.type === "table" ? (
                    <TableField
                      id={field.name}
                      columns={field.columns ?? []}
                      value={tables[field.name] ?? []}
                      onChange={(rows) => setTables((p) => ({ ...p, [field.name]: rows }))}
                    />
                  ) : field.type === "textarea" ? (
                    <Textarea
                      id={field.name}
                      placeholder={field.hint ?? undefined}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                    />
                  ) : field.type === "employee" ? (
                    <Select
                      value={values[field.name] || ""}
                      onValueChange={(id) => setEmployees({ [field.name]: id })}
                    >
                      <SelectTrigger id={field.name}>
                        <SelectValue placeholder="Выберите ответственного" />
                      </SelectTrigger>
                      <SelectContent>
                        {(directory.data ?? []).map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.full_name}
                            {u.position ? ` — ${u.position}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                      type={INPUT_TYPE[field.type] ?? "text"}
                      // Сумма — цифрами, с пробелами для удобства: «150 000».
                      inputMode={field.type === "money" ? "numeric" : undefined}
                      placeholder={
                        field.type === "money"
                          ? "например, 150 000"
                          : field.type === "month"
                            ? "ГГГГ-ММ"
                            : (field.pattern_hint ?? field.hint ?? undefined)
                      }
                      aria-invalid={Boolean(fieldErrors[field.name])}
                      className={fieldErrors[field.name] ? "border-destructive" : undefined}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((p) => ({ ...p, [field.name]: e.target.value }))}
                    />
                  )}
                  {fieldErrors[field.name] && (
                    <p className="text-xs text-destructive">{fieldErrors[field.name]}</p>
                  )}
                </div>
              ))}

              <div className="space-y-1.5">
                <Label htmlFor="files">
                  Вложения
                  {requiredAttachment && <span className="ml-1 text-destructive">*</span>}
                </Label>
                {requiredAttachment && (
                  <p className="text-xs text-muted-foreground">
                    Обязательно приложите: {requiredAttachment}.
                  </p>
                )}
                {/* Само поле скрыто: после добавления оно очищается и писало бы
                    «файл не выбран» над списком выбранных. */}
                <input
                  ref={fileInput}
                  id="files"
                  type="file"
                  multiple
                  tabIndex={-1}
                  className="sr-only"
                  onChange={(e) => {
                    addFiles(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => fileInput.current?.click()}
                  >
                    <Paperclip className="mr-2 h-4 w-4" />
                    {files.length > 0 ? "Добавить ещё" : "Добавить файлы"}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {files.length > 0
                      ? `Выбрано: ${files.length}, всего ${fileSize(files.reduce((sum, f) => sum + f.size, 0))}`
                      : `Можно несколько, каждый до ${MAX_FILE_MB} МБ`}
                  </span>
                </div>
                {files.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {files.map((file, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Paperclip className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 truncate">{file.name}</span>
                        <span className="shrink-0 text-xs">{fileSize(file.size)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          disabled={busy}
                          aria-label={`Убрать файл ${file.name}`}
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
                {employeeNames.length > 0 &&
                  " Ответственные из обходного листа добавляются сюда сами."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RouteBuilder value={route} onChange={setRoute} directory={directory.data ?? []} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Исполнители (необязательно)</CardTitle>
              <CardDescription>
                Не подписывают. Когда документ согласуют все, получат его на почту вместе с
                листом согласования.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ExecutorPicker
                value={executors}
                onChange={setExecutors}
                directory={directory.data ?? []}
              />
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

      {(missingRequired.length > 0 ||
        emptyLevels ||
        hasFieldErrors ||
        unrouted.length > 0 ||
        missingAttachment) && (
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
              hasFieldErrors ? "исправьте поля, отмеченные красным" : null,
              missingAttachment ? `приложите файл: ${requiredAttachment}` : null,
              unrouted.length > 0
                ? `в маршруте должны подписать все ответственные: «${unrouted.join("», «")}»`
                : null,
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
