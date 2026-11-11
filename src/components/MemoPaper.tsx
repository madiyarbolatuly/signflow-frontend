import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemoDocument } from "@/services/signflow";

export interface PaperField {
  name: string;
  label: string;
  /** Значение в готовом к показу виде. */
  display: string;
  /** Обязательное поле ещё не заполнено — только в предпросмотре черновика. */
  missing?: boolean;
}

/** Пропуск в тексте документа — сервер ставит его на место незаполненного поля. */
const GAP = "________";

/**
 * Документ «на листе» — так, как он выглядит в PDF.
 *
 * Один компонент на три места: предпросмотр при заполнении, карточка автора
 * и страница подписания. Подписант решает по документу, а не по списку
 * полей, поэтому и видеть он должен документ.
 *
 * Содержимое бланка (`document`) целиком собирает сервер тем же кодом, что
 * и PDF; компонент только раскладывает его. Это не рендер PDF: встроенный
 * просмотр PDF на телефонах ненадёжен, а страницу подписания открывают
 * именно с них.
 */
export function MemoPaper({
  document,
  number,
  date,
  title,
  fields,
  authorName,
  authorPosition,
  className,
}: {
  /** Заявление по образцу бланка. Нет — записка рисуется таблицей полей. */
  document?: MemoDocument | null;
  number?: string | null;
  date?: string | Date | null;
  title: string;
  fields: PaperField[];
  authorName?: string | null;
  authorPosition?: string | null;
  className?: string;
}) {
  const sheet = cn(
    "rounded-md border bg-card px-5 py-7 font-serif text-card-foreground shadow-sm sm:px-9 sm:py-9",
    className,
  );

  if (document?.kind === "letter") {
    return (
      <article className={sheet}>
        <LetterSheet document={document} number={number} />
      </article>
    );
  }

  const dateText = formatDate(date);

  return (
    <article className={sheet}>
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

/**
 * Пропуски в тексте подсвечиваются: на бумажном бланке пустая строка видна
 * сразу, на экране «________» среди текста легко пропустить.
 */
function WithGaps({ text }: { text: string }) {
  const parts = text.split(GAP);
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 && (
            <span className="rounded bg-destructive/10 px-1 text-destructive">{GAP}</span>
          )}
        </span>
      ))}
    </>
  );
}

function LetterSheet({ document, number }: { document: MemoDocument; number?: string | null }) {
  return (
    <>
      {/* Справа, как на бланке: кому и от кого. */}
      <header className="ml-auto w-full max-w-[17rem] text-sm leading-relaxed">
        {document.addressee.map((line, index) => (
          <p key={index} className="break-words">
            {line}
          </p>
        ))}

        {document.sender.map((item, index) => (
          <div key={index} className="mt-2">
            <p className="break-words">
              {index === 0 && "от "}
              <span className="border-b border-foreground/60">
                <WithGaps text={item.value} />
              </span>
            </p>
            <p className="text-center text-[0.65rem] text-muted-foreground">({item.caption})</p>
          </div>
        ))}

        {document.header_fields.map((field) => (
          <p key={field.label} className="mt-1.5 break-words">
            {field.label}: <WithGaps text={field.display} />
          </p>
        ))}
      </header>

      <div className="mt-10 text-center">
        <h2 className="text-base font-semibold">{document.doc_title}</h2>
        <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
          {number ? `рег. № ${number}` : "номер будет присвоен при отправке"}
        </p>
      </div>

      <div className="mt-6 space-y-3 text-[0.95rem] leading-7">
        {document.paragraphs.map((paragraph, index) => (
          <p key={index} className="indent-10 text-justify">
            <WithGaps text={paragraph} />
          </p>
        ))}
      </div>

      <footer className="mt-10 flex flex-wrap items-start justify-between gap-4 text-sm">
        <span>{document.date}</span>
        <span className="text-right">
          {document.signer}
          <span className="block text-[0.65rem] text-muted-foreground">
            (подано через SignFlow)
          </span>
        </span>
      </footer>
    </>
  );
}
