import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PaperField {
  name: string;
  label: string;
  /** Значение в готовом к показу виде. */
  display: string;
  /** Обязательное поле ещё не заполнено — только в предпросмотре черновика. */
  missing?: boolean;
}

/**
 * Служебная записка «на листе» — так, как она выглядит в документе.
 *
 * Один компонент на три места: предпросмотр при заполнении, карточка автора
 * и страница подписания. Подписант решает по документу, а не по списку
 * полей, поэтому и видеть он должен документ.
 *
 * Компоновка повторяет PDF (шапка, тема, таблица «показатель — значение»,
 * подпись автора), но это не рендер PDF: встроенный просмотр PDF на
 * телефонах ненадёжен, а страницу подписания открывают именно с них.
 */
export function MemoPaper({
  number,
  date,
  title,
  fields,
  authorName,
  authorPosition,
  className,
}: {
  number?: string | null;
  date?: string | Date | null;
  title: string;
  fields: PaperField[];
  authorName?: string | null;
  authorPosition?: string | null;
  className?: string;
}) {
  const dateText = formatDate(date);

  return (
    <article
      className={cn(
        "rounded-md border bg-card px-5 py-7 font-serif text-card-foreground shadow-sm sm:px-9 sm:py-9",
        className,
      )}
    >
      <header className="text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.18em]">Служебная записка</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {number ? `№ ${number}` : "номер будет присвоен при отправке"}
          {dateText ? ` · от ${dateText}` : ""}
        </p>
      </header>

      <h2 className="mt-6 break-words text-base font-semibold leading-snug">
        {title.trim() ? (
          title
        ) : (
          <span className="font-normal italic text-muted-foreground">Тема не указана</span>
        )}
      </h2>

      {fields.length > 0 && (
        <dl className="mt-4 divide-y border-y text-sm">
          {fields.map((field) => (
            <div
              key={field.name}
              className="grid gap-0.5 py-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4"
            >
              <dt className="text-muted-foreground">{field.label}</dt>
              <dd className="whitespace-pre-wrap break-words">
                {field.missing ? (
                  <span className="italic text-destructive">не заполнено</span>
                ) : (
                  field.display
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {authorName && (
        <footer className="mt-8 text-sm">
          <span className="text-muted-foreground">Автор: </span>
          {authorName}
          {authorPosition ? `, ${authorPosition}` : ""}
        </footer>
      )}
    </article>
  );
}
