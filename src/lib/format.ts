// Форматирование для экрана.
//
// Правила вида значений полей (даты, числа) здесь сознательно не
// повторяются: их применяет сервер (`app/services/formatting.py`) и отдаёт
// готовыми — и для сохранённых записок, и для предпросмотра через
// POST /memos/render. Копия правил на клиенте рано или поздно разошлась бы
// с PDF.

export function formatDate(value?: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("ru-RU");
}
