import { useQuery } from "@tanstack/react-query";
import { FileText, Inbox, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { MemoStatusBadge } from "@/components/MemoStatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LIVE_MS } from "@/lib/queryClient";
import {
  MEMO_STATUS_LABEL,
  filterRegistry,
  formatDay,
  memoApi,
  type MemoStatus,
  type RegistryFilter,
  type RegistryMemo,
} from "@/services/signflow";

// Черновиков в реестре нет — сервер их не отдаёт.
const STATUSES: MemoStatus[] = ["submitted", "in_review", "approved", "rejected", "recalled"];

function distinct(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) =>
    a.localeCompare(b, "ru"),
  );
}

function Filters({
  rows,
  filter,
  onChange,
}: {
  rows: RegistryMemo[];
  filter: RegistryFilter;
  onChange: (f: RegistryFilter) => void;
}) {
  const companies = distinct(rows.map((r) => r.company));
  const templates = distinct(rows.map((r) => r.template_title));
  const set = (patch: Partial<RegistryFilter>) => onChange({ ...filter, ...patch });

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder="Номер, название, автор или отдел"
          className="pl-9"
        />
      </div>

      <Select value={filter.status} onValueChange={(v) => set({ status: v as RegistryFilter["status"] })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Все статусы</SelectItem>
          {STATUSES.map((s) => (
            <SelectItem key={s} value={s}>{MEMO_STATUS_LABEL[s]}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filter.company} onValueChange={(v) => set({ company: v })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Все компании</SelectItem>
          {companies.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
          <SelectItem value="none">Без бланка</SelectItem>
        </SelectContent>
      </Select>

      <Select value={filter.template} onValueChange={(v) => set({ template: v })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Все шаблоны</SelectItem>
          {templates.map((t) => (
            <SelectItem key={t} value={t}>{t}</SelectItem>
          ))}
          <SelectItem value="none">Без шаблона</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/** Таблица — на широком экране. */
function RegistryTable({ rows }: { rows: RegistryMemo[] }) {
  const navigate = useNavigate();
  return (
    <Card className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-20">№</TableHead>
            <TableHead>Записка</TableHead>
            <TableHead>Автор</TableHead>
            <TableHead>Компания</TableHead>
            <TableHead>Статус</TableHead>
            <TableHead className="whitespace-nowrap">Отправлена</TableHead>
            <TableHead className="whitespace-nowrap">Завершена</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((m) => (
            <TableRow
              key={m.id}
              className="cursor-pointer"
              onClick={() => navigate(`/memos/${m.id}`)}
            >
              <TableCell className="whitespace-nowrap font-medium">{m.number ?? "—"}</TableCell>
              <TableCell>
                {/* Ссылка — чтобы карточку можно было открыть в новой вкладке. */}
                <Link
                  to={`/memos/${m.id}`}
                  className="font-medium hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {m.title}
                </Link>
                {/* Шаблон — только если название записки о нём не говорит. */}
                {m.template_title && m.template_title !== m.title && (
                  <div className="text-xs text-muted-foreground">{m.template_title}</div>
                )}
              </TableCell>
              <TableCell>
                <div>{m.author_name}</div>
                {m.author_department && (
                  <div className="text-xs text-muted-foreground">{m.author_department}</div>
                )}
              </TableCell>
              <TableCell>{m.company ?? "—"}</TableCell>
              <TableCell className="whitespace-nowrap"><MemoStatusBadge status={m.status} /></TableCell>
              <TableCell className="whitespace-nowrap">{formatDay(m.submitted_at)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDay(m.completed_at)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/** Карточки — на телефоне, где таблица уезжала бы вбок. */
function RegistryCards({ rows }: { rows: RegistryMemo[] }) {
  return (
    <ul className="space-y-2 md:hidden">
      {rows.map((m) => (
        <li key={m.id}>
          <Link to={`/memos/${m.id}`} className="block">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent className="flex items-start gap-3 py-3">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-medium">{m.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {m.number ? `№ ${m.number} · ` : ""}
                    {m.author_name}
                    {m.company ? ` · ${m.company}` : ""}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    отправлена {formatDay(m.submitted_at)}
                  </div>
                </div>
                <MemoStatusBadge status={m.status} />
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Registry() {
  const registry = useQuery({
    queryKey: ["memos", "registry"],
    queryFn: memoApi.registry,
    refetchInterval: LIVE_MS,
  });
  const [filter, setFilter] = useState<RegistryFilter>({
    query: "",
    status: "all",
    company: "all",
    template: "all",
  });

  const all = useMemo(() => registry.data ?? [], [registry.data]);
  const rows = useMemo(() => filterRegistry(all, filter), [all, filter]);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Все записки</h1>
        <p className="text-sm text-muted-foreground">
          Отправленные записки всех сотрудников и компаний. Черновики видны только их авторам.
        </p>
      </div>

      {registry.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <>
          <Filters rows={all} filter={filter} onChange={setFilter} />
          <p className="text-sm text-muted-foreground">
            {rows.length === all.length
              ? `Записок: ${all.length}`
              : `Найдено ${rows.length} из ${all.length}`}
          </p>

          {rows.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                <Inbox className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {all.length === 0 ? "Отправленных записок пока нет." : "Ничего не найдено."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <RegistryTable rows={rows} />
              <RegistryCards rows={rows} />
            </>
          )}
        </>
      )}
    </div>
  );
}
