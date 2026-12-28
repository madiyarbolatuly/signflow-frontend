import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TableColumn, TableRowValue } from "@/services/signflow";

/**
 * Поле-таблица: список ТМЦ, точек интернета.
 *
 * Первая пустая строка показывается всегда: по ней видно, что заполнять.
 * Правила строк проверяет сервер, здесь только ввод.
 */
export function TableField({
  id,
  columns,
  value,
  onChange,
}: {
  id: string;
  columns: TableColumn[];
  value: TableRowValue[];
  onChange: (rows: TableRowValue[]) => void;
}) {
  const rows = value.length > 0 ? value : [{}];

  const setCell = (index: number, name: string, cell: string) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [name]: cell } : row)));

  return (
    <div id={id} className="space-y-2">
      {rows.map((row, index) => (
        <div key={index} className="flex items-start gap-1 rounded-md border p-2">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
            {columns.map((column) => (
              <Input
                key={column.name}
                aria-label={`${column.label}, строка ${index + 1}`}
                placeholder={column.label}
                inputMode={
                  column.type === "money" ? "numeric" : column.type === "number" ? "decimal" : undefined
                }
                value={row[column.name] ?? ""}
                onChange={(e) => setCell(index, column.name, e.target.value)}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            disabled={rows.length === 1}
            aria-label={`Убрать строку ${index + 1}`}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, {}])}>
        <Plus className="mr-2 h-4 w-4" />
        Добавить строку
      </Button>
    </div>
  );
}
