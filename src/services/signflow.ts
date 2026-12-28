// Типы и вызовы API. Бизнес-логика живёт здесь и в хуках, страницы остаются
// composition-only — соглашение из docs/STYLE_GUIDE.md EDMS.
import { ADMIN, AUTH, COMPANIES, MEMOS, PUBLIC } from "@/config/api";
import { api } from "./apiclient";

// ─── типы ────────────────────────────────────────────────────────────────────
export type MemoStatus =
  | "draft"
  | "submitted"
  | "in_review"
  | "approved"
  | "rejected"
  | "recalled";

export type StepStatus =
  | "pending"
  | "active"
  | "approved"
  | "rejected"
  | "not_required"
  | "expired";

export type GroupPolicy = "all" | "any";

export interface User {
  id: string;
  email: string;
  full_name: string;
  position?: string | null;
  department_id?: number | null;
  role: "author" | "approver" | "admin";
}

export const ROLE_LABEL: Record<User["role"], string> = {
  author: "Автор",
  approver: "Согласующий",
  admin: "Администратор",
};

/** Сотрудник глазами администратора. */
export interface StaffMember extends User {
  is_active: boolean;
  /** Без пароля человек только подписывает по ссылке. */
  has_password: boolean;
  /** Записки на согласовании, где ждут его решения. */
  waiting: { id: number; number?: string | null; title: string }[];
}

/** Текущий пользователь (`/auth/me`). */
export interface Me extends User {
  /** Пароль выдан администратором: после входа предлагаем сменить. */
  must_change_password: boolean;
}

export interface Step {
  id: number;
  signer_email: string;
  signer_name?: string | null;
  signer_position?: string | null;
  status: StepStatus;
  comment?: string | null;
  decided_at?: string | null;
}

export interface Group {
  order_no: number;
  policy: GroupPolicy;
  status: "pending" | "active" | "satisfied" | "failed";
  steps: Step[];
}

export interface Route {
  status: "active" | "approved" | "rejected" | "recalled";
  current_group_no?: number | null;
  groups: Group[];
}

export interface Memo {
  id: number;
  number?: string | null;
  title: string;
  status: MemoStatus;
  author_id: string;
  body: Record<string, unknown>;
  created_at: string;
  submitted_at?: string | null;
  completed_at?: string | null;
}

/** Записка, по которой сотрудник уже принял решение. */
export interface DecidedMemo extends Memo {
  author_name: string;
  /** Его собственное решение; итог по записке — в `status`. */
  decision: "approved" | "rejected";
  decided_at: string;
}

/** Согласованная записка, переданная сотруднику на исполнение. */
export interface AssignedMemo extends Memo {
  author_name: string;
}

/** Не подписывает: получает документ после согласования. */
export interface Executor {
  email: string;
  name?: string | null;
  position?: string | null;
}

/** Строка реестра всех записок (для администратора). */
export interface RegistryMemo extends Memo {
  author_name: string;
  author_department?: string | null;
  company?: string | null;
  template_title?: string | null;
}

export interface RegistryFilter {
  query: string;
  /** "all" — любой статус. */
  status: MemoStatus | "all";
  /** "all" — любая компания, "none" — записки без бланка. */
  company: string;
  /** "all" — любой шаблон, "none" — записки без шаблона. */
  template: string;
}

/** Отбор строк реестра; поиск — по номеру, названию, автору и отделу. */
export function filterRegistry(rows: RegistryMemo[], f: RegistryFilter): RegistryMemo[] {
  const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((m) => {
    if (f.status !== "all" && m.status !== f.status) return false;
    if (f.company !== "all" && (m.company ?? "none") !== f.company) return false;
    if (f.template !== "all" && (m.template_title ?? "none") !== f.template) return false;
    if (words.length === 0) return true;
    const haystack = [m.number, m.title, m.author_name, m.author_department, m.template_title]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

/** Поле записки вместе с подписью из схемы шаблона — её подставляет сервер. */
export interface BodyField {
  name: string;
  label: string;
  type?: string | null;
  value: unknown;
  /** Значение в готовом к показу виде — формирует сервер, тем же кодом, что и PDF. */
  display: string;
}

/**
 * Документ по образцу бумажного бланка. Собирает сервер тем же кодом, что
 * PDF; экран только раскладывает готовое.
 */
export interface MemoDocument {
  /**
   * «checklist» — обходной лист: вместо «Кому» и «от» таблица отделов.
   * «memo» — служебная записка: «Дата / Кому / От кого / Тема» таблицей
   * (она в `header_fields`).
   */
  kind: "letter" | "checklist" | "memo";
  checklist: ChecklistRow[];
  /** Таблица под текстом: список ТМЦ, точек интернета. */
  table?: { columns: string[]; rows: string[][] } | null;
  /** Фирменная шапка выбранной компании. Нет — документ без шапки. */
  letterhead?: Letterhead | null;
  addressee: string[];
  sender: { value: string; caption: string }[];
  header_fields: { label: string; display: string }[];
  doc_title: string;
  paragraphs: string[];
  date: string;
  signer: string;
  /** Штамп электронной подписи автора — есть у отправленного документа. */
  stamp?: { name: string; at: string; zone: string } | null;
}

/** Строка обходного листа. Отметка и подпись — из решения ответственного. */
export interface ChecklistRow {
  department: string;
  person: string;
  items: string[];
  status?: "approved" | "rejected" | null;
  mark: string;
  signed_at: string;
}

export interface Letterhead {
  company_id?: number | null;
  en: string[];
  ru: string[];
  has_logo: boolean;
  /** Шрифт шапки, как в бланке: «serif» — Times New Roman, «narrow» — Arial Narrow. */
  font?: "serif" | "narrow";
}

/** Юрлицо группы — на чьём бланке документ. */
export interface Company {
  id: number;
  code: string;
  name: string;
  short_name: string;
  bin?: string | null;
  director_position?: string | null;
  director_name?: string | null;
  addressee: string[];
  /** Компания из отдела сотрудника — выбрана по умолчанию. */
  is_default: boolean;
  has_logo: boolean;
}

export interface PreviewField extends BodyField {
  missing: boolean;
  /** Значение не того формата (IBAN, сумма) — текст ошибки. */
  error?: string | null;
}

export interface RenderResult {
  fields: PreviewField[];
  /** null — у шаблона нет связного текста, документ рисуется таблицей. */
  document: MemoDocument | null;
}

export interface MemoDetail extends Memo {
  route?: Route | null;
  executors: Executor[];
  fields: BodyField[];
  author_name?: string | null;
  author_position?: string | null;
  addressee?: string | null;
  company_id?: number | null;
  document?: MemoDocument | null;
}

export interface Attachment {
  id: number;
  file_name: string;
  size: number;
  file_hash?: string | null;
}

export interface TableColumn {
  name: string;
  label: string;
  type?: "text" | "number" | "money";
}

/** Строка поля-таблицы: имя столбца → введённое значение. */
export type TableRowValue = Record<string, string>;

export interface TemplateField {
  name: string;
  label: string;
  /**
   * money — сумма в тенге (в тексте прописью), month — месяц и год,
   * employee — сотрудник из справочника (значение — его идентификатор),
   * table — строки со столбцами `columns` (значение — массив объектов).
   */
  type:
    | "text"
    | "textarea"
    | "date"
    | "number"
    | "select"
    | "money"
    | "month"
    | "employee"
    | "table";
  required?: boolean;
  /** Столбцы таблицы — только у `table`. */
  columns?: TableColumn[];
  /** Пример заполнения: показывается в пустом поле. */
  hint?: string | null;
  options?: string[];
  /** Формат значения (регулярное выражение) и подсказка к нему — например, IBAN. */
  pattern?: string | null;
  pattern_hint?: string | null;
  /** «header» — поле стоит в шапке бланка (адрес, телефон), а не в тексте. */
  placement?: "header" | null;
}

export interface Template {
  id: number;
  code: string;
  title: string;
  body_schema: {
    fields?: TemplateField[];
    doc_title?: string;
    addressee?: string[];
    /**
     * Кому адресована записка, если не директору компании: должность, по
     * которой в справочнике находится сам человек.
     */
    addressee_position?: string | null;
    /** Есть — документ печатается таблицей отделов (обходной лист). */
    checklist?: { field: string; items: string }[];
    /** Что обязательно приложить — без файла документ не отправить. */
    required_attachment?: string | null;
  };
  default_route?: unknown[] | null;
  text_template?: string | null;
  is_active: boolean;
}

export interface Department {
  id: number;
  name: string;
  head_user_id?: string | null;
}

export interface SignerSpec {
  user_id?: string;
  email?: string;
  name?: string;
  position?: string;
}

export interface LevelSpec {
  policy: GroupPolicy;
  signers: SignerSpec[];
}

export interface PublicMemo {
  number?: string | null;
  title: string;
  body: Record<string, unknown>;
  author_name: string;
  author_position?: string | null;
  created_at: string;
  submitted_at?: string | null;
  signer_name?: string | null;
  signer_position?: string | null;
  expires_at?: string | null;
  attachments: { id: number; file_name: string; size: number }[];
  fields: BodyField[];
  document?: MemoDocument | null;
}

// ─── подписи к состояниям ────────────────────────────────────────────────────
/** Дата без времени, как её пишут в документах: 01.12.2026; пусто — «—». */
export function formatDay(value?: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ru-RU");
}

export const MEMO_STATUS_LABEL: Record<MemoStatus, string> = {
  draft: "Черновик",
  submitted: "Отправлена",
  in_review: "На согласовании",
  approved: "Согласована",
  rejected: "Отклонена",
  recalled: "Отозвана",
};

export const STEP_STATUS_LABEL: Record<StepStatus, string> = {
  pending: "Ожидает очереди",
  active: "Ожидает решения",
  approved: "Согласовано",
  rejected: "Отклонено",
  not_required: "Не требовалось",
  expired: "Просрочено",
};

export const POLICY_LABEL: Record<GroupPolicy, string> = {
  all: "подписывают все",
  any: "достаточно одного",
};

// ─── вызовы ──────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ access_token: string }>(AUTH.LOGIN, { email, password }).then((r) => r.data),
  me: () => api.get<Me>(AUTH.ME).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api
      .post(AUTH.CHANGE_PASSWORD, {
        current_password: currentPassword,
        new_password: newPassword,
      })
      .then(() => undefined),
};

export const memoApi = {
  render: (data: {
    template_id?: number | null;
    body: Record<string, unknown>;
    addressee?: string | null;
    company_id?: number | null;
  }) => api.post<RenderResult>(MEMOS.RENDER, data).then((r) => r.data),

  create: (data: {
    title: string;
    template_id?: number | null;
    body: Record<string, unknown>;
    addressee?: string | null;
    company_id?: number | null;
  }) =>
    api.post<Memo>(MEMOS.CREATE, data).then((r) => r.data),

  update: (id: number, data: { title?: string; body?: Record<string, unknown> }) =>
    api.put<Memo>(MEMOS.UPDATE(id), data).then((r) => r.data),

  submit: (id: number, route: LevelSpec[], executors: SignerSpec[]) =>
    api.post<MemoDetail>(MEMOS.SUBMIT(id), { route, executors }).then((r) => r.data),

  /** Ответственные из прошлого обходного листа компании: поле → сотрудник. */
  suggestedSigners: (templateId: number, companyId: number | null) =>
    api
      .get<Record<string, string>>(MEMOS.SUGGESTED_SIGNERS, {
        params: { template_id: templateId, company_id: companyId },
      })
      .then((r) => r.data),

  recall: (id: number) => api.post<Memo>(MEMOS.RECALL(id)).then((r) => r.data),
  /** Только администратор; сервер проверяет роль сам. */
  remove: (id: number) => api.delete(MEMOS.DETAIL(id)).then(() => undefined),

  incoming: () => api.get<Memo[]>(MEMOS.INCOMING).then((r) => r.data),
  outgoing: () => api.get<Memo[]>(MEMOS.OUTGOING).then((r) => r.data),
  decided: () => api.get<DecidedMemo[]>(MEMOS.DECIDED).then((r) => r.data),
  assigned: () => api.get<AssignedMemo[]>(MEMOS.ASSIGNED).then((r) => r.data),
  registry: () => api.get<RegistryMemo[]>(MEMOS.REGISTRY).then((r) => r.data),
  detail: (id: number) => api.get<MemoDetail>(MEMOS.DETAIL(id)).then((r) => r.data),

  decide: (stepId: number, approve: boolean, comment?: string) =>
    api.post<MemoDetail>(MEMOS.DECIDE(stepId), { approve, comment }).then((r) => r.data),

  attachments: (id: number) => api.get<Attachment[]>(MEMOS.ATTACHMENTS(id)).then((r) => r.data),

  upload: (id: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api
      .post<Attachment>(MEMOS.ATTACHMENTS(id), form)
      .then((r) => r.data);
  },
};

export const companyApi = {
  list: () => api.get<Company[]>(COMPANIES.LIST).then((r) => r.data),
};

export const adminApi = {
  users: () => api.get<User[]>(ADMIN.USERS).then((r) => r.data),
  staff: () => api.get<StaffMember[]>(ADMIN.STAFF).then((r) => r.data),
  /** Возвращает новый пароль; повторно узнать его нельзя. */
  resetPassword: (id: string) =>
    api.post<{ password: string }>(ADMIN.RESET_PASSWORD(id)).then((r) => r.data.password),
  setUserActive: (id: string, active: boolean) =>
    api
      .post<StaffMember>(active ? ADMIN.ENABLE_USER(id) : ADMIN.DISABLE_USER(id))
      .then((r) => r.data),
  createUser: (data: Record<string, unknown>) =>
    api.post<User>(ADMIN.USERS, data).then((r) => r.data),
  departments: () => api.get<Department[]>(ADMIN.DEPARTMENTS).then((r) => r.data),
  createDepartment: (data: { name: string; head_user_id?: string | null }) =>
    api.post<Department>(ADMIN.DEPARTMENTS, data).then((r) => r.data),
  templates: () => api.get<Template[]>(ADMIN.TEMPLATES).then((r) => r.data),
};

export const publicApi = {
  memo: (token: string) => api.get<PublicMemo>(PUBLIC.MEMO(token)).then((r) => r.data),
  decide: (token: string, approve: boolean, comment?: string, signerName?: string) =>
    api
      .post<{ decision: string; memo_status: MemoStatus; message: string }>(
        PUBLIC.DECIDE(token),
        { approve, comment, signer_name: signerName },
      )
      .then((r) => r.data),
};
