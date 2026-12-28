import axios from "axios";

export const TOKEN_KEY = "signflowToken";

export const api = axios.create();

// Токен подставляется перехватчиком, а не каждым вызовом по отдельности —
// соглашение из EDMS, единственное место, где знают про localStorage.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Истёкший токен выбрасывает на форму входа. Страницу подписания по ссылке
// это не затрагивает: она живёт без авторизации, и 401 там не бывает.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const onPublicPage = window.location.pathname.startsWith("/sign/");
    if (status === 401 && !onPublicPage) {
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  },
);

/** Записку удалили или закрыли к ней доступ — в отличие от обрыва связи. */
export function isUnavailable(error: unknown): boolean {
  return axios.isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0);
}

/** Достаёт из ответа сервера текст ошибки, пригодный для показа человеку. */
export function errorText(error: unknown, fallback = "Не удалось выполнить операцию"): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    // FastAPI отдаёт ошибки проверки схемы массивом объектов.
    if (Array.isArray(detail) && detail.length) {
      const first = detail[0];
      if (typeof first?.msg === "string") return first.msg;
    }
    if (!error.response) return "Сервер недоступен";
  }
  return fallback;
}
