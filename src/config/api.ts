// Все адреса API в одном месте — соглашение перенесено из EDMS.
// Префикс /v1, а не /v2: это отдельный сервис со своей нумерацией версий.
export const API_ROOT = import.meta.env.VITE_API_ROOT || "/api";
export const API_BASE = `${API_ROOT}/v1`;

export const AUTH = {
  LOGIN: `${API_BASE}/auth/login`,
  ME: `${API_BASE}/auth/me`,
  CHANGE_PASSWORD: `${API_BASE}/auth/change-password`,
};

export const MEMOS = {
  CREATE: `${API_BASE}/memos`,
  RENDER: `${API_BASE}/memos/render`,
  INCOMING: `${API_BASE}/memos/incoming`,
  OUTGOING: `${API_BASE}/memos/outgoing`,
  DECIDED: `${API_BASE}/memos/decided`,
  ASSIGNED: `${API_BASE}/memos/assigned`,
  SUGGESTED_SIGNERS: `${API_BASE}/memos/suggested-signers`,
  // Реестр всех отправленных записок — только для администратора.
  REGISTRY: `${API_BASE}/memos/all`,
  DETAIL: (id: number) => `${API_BASE}/memos/${id}`,
  UPDATE: (id: number) => `${API_BASE}/memos/${id}`,
  SUBMIT: (id: number) => `${API_BASE}/memos/${id}/submit`,
  RECALL: (id: number) => `${API_BASE}/memos/${id}/recall`,
  PDF: (id: number) => `${API_BASE}/memos/${id}/pdf`,
  ATTACHMENTS: (id: number) => `${API_BASE}/memos/${id}/attachments`,
  ATTACHMENT: (id: number, attachmentId: number) =>
    `${API_BASE}/memos/${id}/attachments/${attachmentId}`,
  DECIDE: (stepId: number) => `${API_BASE}/memos/steps/${stepId}/decide`,
};

export const COMPANIES = {
  LIST: `${API_BASE}/companies`,
  // Без авторизации: логотип в шапке видит и подписант по ссылке.
  LOGO: (id: number) => `${API_BASE}/companies/${id}/logo`,
};

export const ADMIN = {
  USERS: `${API_BASE}/admin/users`,
  // Все сотрудники, включая отключённых, — только для администратора.
  STAFF: `${API_BASE}/admin/staff`,
  RESET_PASSWORD: (id: string) => `${API_BASE}/admin/users/${id}/reset-password`,
  DISABLE_USER: (id: string) => `${API_BASE}/admin/users/${id}/disable`,
  ENABLE_USER: (id: string) => `${API_BASE}/admin/users/${id}/enable`,
  DEPARTMENTS: `${API_BASE}/admin/departments`,
  TEMPLATES: `${API_BASE}/admin/templates`,
};

// Без авторизации: страница подписания по одноразовой ссылке.
export const PUBLIC = {
  MEMO: (token: string) => `${API_BASE}/public/sign/${encodeURIComponent(token)}`,
  DECIDE: (token: string) =>
    `${API_BASE}/public/sign/${encodeURIComponent(token)}/decide`,
  PDF: (token: string) => `${API_BASE}/public/sign/${encodeURIComponent(token)}/pdf`,
  ATTACHMENT: (token: string, attachmentId: number) =>
    `${API_BASE}/public/sign/${encodeURIComponent(token)}/attachments/${attachmentId}`,
};
