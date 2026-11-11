import { api } from "./apiclient";

// Файлы под авторизацией нельзя открыть обычной ссылкой: токен лежит в
// localStorage и уходит только с запросами axios, поэтому <a href> на
// /memos/1/pdf получал от сервера 401. Файл забирается запросом с токеном,
// а браузеру отдаётся уже как локальный blob.

export async function fetchBlob(url: string): Promise<Blob> {
  const response = await api.get(url, { responseType: "blob" });
  return response.data as Blob;
}

/** Сохраняет blob как файл с заданным именем. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Отзываем не сразу: браузеру нужно успеть начать загрузку.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadFile(url: string, fileName: string): Promise<void> {
  saveBlob(await fetchBlob(url), fileName);
}
