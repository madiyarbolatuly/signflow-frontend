// Вид значений поля для живого предпросмотра при заполнении записки.
//
// Зеркало `app/services/formatting.py` на сервере. Всё, что уже сохранено,
// приходит с сервера готовым (`fields[].display`); этот код нужен только
// там, где сервера ещё нет, — пока автор печатает. Правила должны совпадать,
// иначе предпросмотр покажет одно, а PDF другое.

const EMPTY = "—";
// Неразрывный пробел: разряды числа не разъезжаются по строкам.
const NBSP = "\u00a0";

function asDate(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  const probe = new Date(Number(year), Number(month) - 1, Number(day));
  // «31 февраля» Date молча превращает в март — такую дату не трогаем.
  if (probe.getMonth() !== Number(month) - 1 || probe.getDate() !== Number(day)) {
    return null;
  }
  return `${day}.${month}.${year}`;
}

function asNumber(value: string): string | null {
  const normalized = value.replace(",", ".").replace(/\s/g, "");
  if (normalized === "" || !Number.isFinite(Number(normalized))) return null;
  const number = Number(normalized);
  const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  if (Number.isInteger(number)) {
    return (number < 0 ? "-" : "") + group(String(Math.abs(number)));
  }
  const [whole, fraction] = Math.abs(number).toFixed(2).split(".");
  return `${number < 0 ? "-" : ""}${group(whole)},${fraction}`;
}

export function displayValue(value: unknown, type?: string | null): string {
  if (value === null || value === undefined || value === "") return EMPTY;
  const text = String(value);

  if (type === "number") return asNumber(text) ?? text;
  if (type === "date" || !type) {
    const date = asDate(text);
    if (date) return date;
  }
  return text;
}

export function formatDate(value?: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("ru-RU");
}
