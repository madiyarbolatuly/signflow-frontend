import { COMPANIES } from "@/config/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChecklistRow, Letterhead, MemoDocument } from "@/services/signflow";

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
 * Вёрстка повторяет PDF (`app/services/pdf.py`), а тот — бумажные бланки
 * компании: Times New Roman, пропорции листа A4, поле слева шире правого,
 * текст по ширине с абзацным отступом. Содержимое бланка (`document`)
 * целиком собирает сервер тем же кодом, что и PDF; компонент только
 * раскладывает его. Это не рендер PDF: встроенный просмотр PDF на телефонах
 * ненадёжен, а страницу подписания открывают именно с них.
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
  return (
    <article
      className={cn(
        // Лист A4: пропорция 210×297 задаёт высоту не меньше листа, но
        // длинный документ растягивает его, а не обрезается. Поля — в
        // долях ширины, как 30 и 15 мм на листе в 210 мм.
        "mx-auto flex aspect-[210/297] w-full max-w-[46rem] flex-col",
        "rounded-sm border bg-card py-[8%] pl-[12%] pr-[7%] text-card-foreground shadow-md",
        "font-document text-[15px] leading-snug",
        className,
      )}
    >
      {document?.kind === "letter" ? (
        <LetterSheet document={document} number={number} />
      ) : document?.kind === "checklist" ? (
        <ChecklistSheet document={document} number={number} />
      ) : document?.kind === "memo" ? (
        <MemoSheet document={document} number={number} />
      ) : (
        <TableSheet
          number={number}
          date={date}
          title={title}
          fields={fields}
          authorName={authorName}
          authorPosition={authorPosition}
        />
      )}

      {/* Колонтитул, как в PDF. */}
      <footer className="mt-auto flex justify-between pt-8 text-[10px] text-muted-foreground">
        <span>УчетЭДО{number ? ` · рег. № ${number}` : ""}</span>
        <span>Стр. 1</span>
      </footer>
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
            <span className="rounded-sm bg-destructive/10 px-1 text-destructive">{GAP}</span>
          )}
        </span>
      ))}
    </>
  );
}

/**
 * Высота строки вписанного значения и положение черты в ней. Строка выше
 * обычной, а черта — сразу под текстом: перенесённая строка отстоит от
 * предыдущей черты так же свободно, как строки ниже, а не прижата к ней.
 */
const LINE_HEIGHT = "1.9em";
const RULE_AT = "1.68em";
const RULES = `linear-gradient(to bottom, transparent ${RULE_AT}, hsl(var(--foreground) / 0.8) ${RULE_AT}, hsl(var(--foreground) / 0.8) calc(${RULE_AT} + 1px), transparent calc(${RULE_AT} + 1px))`;
/** Сплошной цвет листа — закрывает черту под «от». */
const PAPER_FILL = "linear-gradient(hsl(var(--card)), hsl(var(--card)))";
/** Место под «от» вместе с отступом до значения. */
const PREFIX_WIDTH = "1.6em";

/**
 * Значение, вписанное в строку бланка: текст на линии, подпись под ней.
 *
 * Как на бумаге: «от» стоит только в начале первой строки, черта под ним
 * не проходит; перенос и следующие строки идут на всю ширину блока от края
 * «от».
 */
function Line({ value, caption, prefix }: { value: string; caption?: string; prefix?: string }) {
  return (
    <div>
      {/* Черта под каждой строкой, а не только под последней: фон из полос
          высотой в строку рисует линию в каждой. Под «от» черту закрывает
          верхний слой фона — прямоугольник цвета листа в начале первой
          строки. Отрицательный отступ снизу убирает пустоту под последней
          чертой — подпись «(должность)» стоит сразу под ней. */}
      <div
        className="-mb-[0.22em]"
        style={{
          minHeight: LINE_HEIGHT,
          lineHeight: LINE_HEIGHT,
          backgroundImage: prefix ? `${PAPER_FILL}, ${RULES}` : RULES,
          backgroundSize: prefix
            ? `${PREFIX_WIDTH} ${LINE_HEIGHT}, 100% ${LINE_HEIGHT}`
            : `100% ${LINE_HEIGHT}`,
          backgroundRepeat: prefix ? "no-repeat, repeat" : "repeat",
        }}
      >
        {prefix && (
          <span className="inline-block font-bold" style={{ width: PREFIX_WIDTH }}>
            {prefix}
          </span>
        )}
        <WithGaps text={value} />
      </div>
      {caption && (
        <div className="text-center text-[10px] leading-tight text-muted-foreground">
          ({caption})
        </div>
      )}
    </div>
  );
}

/**
 * Фирменная шапка компании, как в колонтитуле её бланка: слева реквизиты
 * по-английски, по центру логотип, справа — по-русски; под ней черта.
 */
function LetterheadBlock({ letterhead }: { letterhead: Letterhead }) {
  // Шрифт — как в бланке компании: Times New Roman или Arial Narrow.
  const fontFamily =
    letterhead.font === "narrow"
      ? '"Arial Narrow", "Liberation Sans Narrow", "Roboto Condensed", sans-serif'
      : undefined;
  return (
    // Пропорции колонок — как в PDF (50 / 65 / 50 мм): реквизитам пошире,
    // логотип занимает долю листа, а не фиксированную ширину.
    <div
      className="mb-[6%] grid grid-cols-[30%_40%_30%] items-center border-b border-foreground pb-2 text-[7px] leading-tight sm:text-[9px]"
      style={{ fontFamily }}
    >
      <LetterheadColumn lines={letterhead.en} />
      {letterhead.has_logo && letterhead.company_id ? (
        // Белая подложка: на тёмной теме синий логотип иначе не виден.
        <img
          src={COMPANIES.LOGO(letterhead.company_id)}
          alt=""
          className="mx-auto h-auto w-[74%] rounded-sm dark:bg-white"
        />
      ) : (
        <span />
      )}
      <LetterheadColumn lines={letterhead.ru} className="text-right" />
    </div>
  );
}

/** Столбец реквизитов: наименование (первая строка) полужирным, остальное — обычным. */
function LetterheadColumn({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <div className={className}>
      {lines.map((line, index) => (
        <div key={index} className={index === 0 ? "font-bold" : undefined}>
          {line}
        </div>
      ))}
    </div>
  );
}

function LetterSheet({ document, number }: { document: MemoDocument; number?: string | null }) {
  return (
    <>
      {document.letterhead && <LetterheadBlock letterhead={document.letterhead} />}

      {/* Справа, как на бланке: кому и от кого. Шапка бланка — кому, «от»,
          подписи полей — набрана полужирным; вписанные значения — обычным. */}
      <header className="ml-auto w-full max-w-[19rem] sm:w-[54%]">
        {document.addressee.map((line, index) => (
          <p key={index} className="break-words font-bold">
            {line}
          </p>
        ))}

        <div className="mt-2 space-y-0.5">
          {document.sender.map((item, index) => (
            <Line
              key={index}
              value={item.value}
              caption={item.caption}
              prefix={index === 0 ? "от" : undefined}
            />
          ))}

          {document.header_fields.map((field) => (
            <div key={field.label}>
              <p className="mt-1 font-bold">{field.label}:</p>
              <Line value={field.display} />
            </div>
          ))}
        </div>
      </header>

      <div className="mt-[12%] text-center">
        <h2 className="text-[17px] font-bold">{document.doc_title}</h2>
        <p className="text-[11px] text-muted-foreground">
          {number ? `рег. № ${number}` : "номер будет присвоен при отправке"}
        </p>
      </div>

      <div className="mt-6 space-y-2 leading-[1.7]">
        {document.paragraphs.map((paragraph, index) => (
          <p key={index} className="text-justify indent-[2.5em]">
            <WithGaps text={paragraph} />
          </p>
        ))}
      </div>

      {/* Низ бланка — справа, как на бумаге: дата, под ней подпись. */}
      <div className="mt-[12%] ml-auto flex w-[15rem] max-w-full flex-col items-stretch gap-4">
        <span className="text-right">{document.date}</span>
        <StampBox stamp={document.stamp} />
      </div>
    </>
  );
}

/** Штамп электронной подписи — тот же, что в PDF; до отправки — место под него. */
function StampBox({ stamp }: { stamp: MemoDocument["stamp"] }) {
  return stamp ? (
    <div className="border-2 border-primary text-primary">
      <div className="border-b border-primary px-2 py-1 text-center text-[9px] font-bold uppercase leading-tight">
        Документ подписан
        <br />
        простой электронной подписью
      </div>
      <div className="space-y-0.5 px-2 py-1.5 text-[11px] leading-tight">
        <div>Владелец: {stamp.name}</div>
        <div>
          Подписан: {stamp.at} ({stamp.zone})
        </div>
        <div>Система: УчетЭДО</div>
      </div>
    </div>
  ) : (
    <div className="border-2 border-dashed border-muted-foreground/40 px-2 py-2 text-center text-[11px] leading-snug text-muted-foreground">
      Электронная подпись
      <br />
      появится после отправки
    </div>
  );
}

/** Пустая отметка до решения — прочерка нет, как на незаполненном бланке. */
function RowMark({ row }: { row: ChecklistRow }) {
  if (!row.mark) return null;
  return (
    <span className={row.status === "rejected" ? "font-bold text-destructive" : undefined}>
      {row.mark}
    </span>
  );
}

function RowSignature({ row }: { row: ChecklistRow }) {
  if (!row.signed_at) return null;
  return (
    <>
      <span className="text-primary">подписано ПЭП</span> {row.signed_at}
    </>
  );
}

/**
 * Обходной лист — как `_checklist_flowables` в PDF.
 *
 * Шесть столбцов бланка помещаются только на широком листе. На телефоне и в
 * узком предпросмотре та же строка разворачивается в столбик, поэтому
 * условие — ширина самого листа, а не экрана.
 */
function ChecklistSheet({ document, number }: { document: MemoDocument; number?: string | null }) {
  const cell = "border border-foreground/40 px-1.5 py-1 align-top break-words";
  return (
    <div className="[container-type:inline-size]">
      {document.letterhead && <LetterheadBlock letterhead={document.letterhead} />}

      <div className="text-center">
        <h2 className="text-[17px] font-bold">{document.doc_title}</h2>
        <p className="text-[11px] text-muted-foreground">
          {number ? `рег. № ${number}` : "номер будет присвоен при отправке"}
        </p>
      </div>

      <div className="mt-4 space-y-0.5">
        {document.header_fields.map((field) => (
          <p key={field.label} className="break-words">
            <span className="font-bold">{field.label}:</span> <WithGaps text={field.display} />
          </p>
        ))}
      </div>

      <table className="mt-4 hidden w-full table-fixed border-collapse text-[12px] leading-tight [@container(min-width:480px)]:table">
        <thead>
          <tr className="bg-muted">
            {(
              [
                ["№", "w-[5%]"],
                ["Отдел", "w-[21%]"],
                ["Ответственное лицо", "w-[18%]"],
                ["Что сдаем / проверяем", "w-[26%]"],
                ["Отметка о сдаче", "w-[15%]"],
                ["Подпись / дата", "w-[15%]"],
              ] as const
            ).map(([title, width]) => (
              <th key={title} className={cn(cell, width, "text-center align-middle font-bold")}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {document.checklist.map((row, index) => (
            <tr key={index}>
              <td className={cn(cell, "text-center")}>{index + 1}</td>
              <td className={cell}>{row.department}</td>
              <td className={cell}>
                <WithGaps text={row.person} />
              </td>
              <td className={cell}>
                {row.items.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </td>
              <td className={cell}>
                <RowMark row={row} />
              </td>
              <td className={cn(cell, "text-center")}>
                <RowSignature row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ol className="mt-4 space-y-2 text-[12px] leading-snug [@container(min-width:480px)]:hidden">
        {document.checklist.map((row, index) => (
          <li key={index} className="break-words border border-foreground/40 px-2 py-1.5">
            <p className="font-bold">
              {index + 1}. {row.department}
            </p>
            <p>
              <WithGaps text={row.person} />
            </p>
            <div className="mt-1 text-muted-foreground">
              {row.items.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
            {row.mark && (
              <p className="mt-1">
                <RowMark row={row} /> · <RowSignature row={row} />
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-4 space-y-1">
        {document.paragraphs.map((paragraph, index) => (
          <p key={index} className="break-words">
            {paragraph}
          </p>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold">Подпись работника:</p>
          <p>Дата: {document.date}</p>
        </div>
        <div className="w-[15rem] max-w-full">
          <StampBox stamp={document.stamp} />
        </div>
      </div>
    </div>
  );
}

/**
 * Служебная записка — как `_memo_form_flowables` в PDF: таблица «Дата / Кому /
 * От кого / Тема», текст, таблица под ним, внизу должность, фамилия и штамп.
 */
function MemoSheet({ document, number }: { document: MemoDocument; number?: string | null }) {
  // На телефоне мельче и теснее: иначе «Касательно» и «Количество» рвутся.
  const cell =
    "border border-foreground/60 px-1 py-1 align-top break-words text-[13px] sm:px-2 sm:text-[15px]";
  return (
    <>
      {document.letterhead && <LetterheadBlock letterhead={document.letterhead} />}

      <div className="mt-[4%] text-center">
        <h2 className="text-[17px] font-bold">{document.doc_title}</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {number ? `рег. № ${number}` : "номер будет присвоен при отправке"}
        </p>
      </div>

      <table className="mt-5 w-full table-fixed border-collapse">
        <tbody>
          {document.header_fields.map((field) => (
            <tr key={field.label}>
              <td className={cn(cell, "w-[30%]")}>{field.label}</td>
              <td className={cell}>
                <WithGaps text={field.display} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 space-y-2 leading-[1.7]">
        {document.paragraphs.map((paragraph, index) => (
          <p key={index} className="break-words text-justify indent-[2.5em]">
            <WithGaps text={paragraph} />
          </p>
        ))}
      </div>

      {document.table && (
        <table className="mt-4 w-full table-fixed border-collapse">
          <thead>
            <tr>
              {document.table.columns.map((column, index) => (
                <th key={column} className={cn(cell, "text-center font-bold", index === 0 && "w-[40%]")}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {document.table.rows.map((row, index) => (
              <tr key={index}>
                {row.map((value, i) => (
                  <td key={i} className={cn(cell, i > 0 && "text-center")}>
                    <WithGaps text={value} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mt-[8%] flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-[10rem] font-bold">
          {document.sender.map((item, index) => (
            <p key={index} className="break-words">
              {item.value}
            </p>
          ))}
        </div>
        <div className="w-[15rem] max-w-full">
          <StampBox stamp={document.stamp} />
        </div>
      </div>
    </>
  );
}

function TableSheet({
  number,
  date,
  title,
  fields,
  authorName,
  authorPosition,
}: {
  number?: string | null;
  date?: string | Date | null;
  title: string;
  fields: PaperField[];
  authorName?: string | null;
  authorPosition?: string | null;
}) {
  const dateText = formatDate(date);
  return (
    <>
      <header className="text-center">
        <h2 className="text-[17px] font-bold uppercase tracking-wide">Служебная записка</h2>
        <p className="text-[11px] text-muted-foreground">
          {number ? `рег. № ${number}` : "номер будет присвоен при отправке"}
          {dateText ? ` от ${dateText}` : ""}
        </p>
      </header>

      <p className="mt-8 break-words font-bold">
        {title.trim() ? title : <span className="font-normal italic text-muted-foreground">Тема не указана</span>}
      </p>

      {fields.length > 0 && (
        <table className="mt-3 w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-muted">
              <th className="w-2/5 border border-foreground/40 px-2 py-1 text-center font-bold">Показатель</th>
              <th className="border border-foreground/40 px-2 py-1 text-center font-bold">Значение</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <tr key={field.name}>
                <td className="border border-foreground/40 px-2 py-1 align-top">{field.label}</td>
                <td className="whitespace-pre-wrap break-words border border-foreground/40 px-2 py-1 align-top">
                  {field.missing ? (
                    <span className="italic text-destructive">не заполнено</span>
                  ) : (
                    field.display
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {authorName && (
        <p className="mt-10">
          Автор: {authorName}
          {authorPosition ? `, ${authorPosition}` : ""}
        </p>
      )}
    </>
  );
}
