import { useQuery } from "@tanstack/react-query";
import { FileText, Inbox, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { MemoStatusBadge } from "@/components/MemoStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LIVE_MS } from "@/lib/queryClient";
import { formatDay, memoApi, type Memo } from "@/services/signflow";

function MemoList<T extends Memo>({
  items,
  empty,
  note = (memo) => `создана ${formatDay(memo.created_at)}`,
}: {
  items: T[];
  empty: string;
  /** Что написать под названием после номера. */
  note?: (memo: T) => string;
}) {
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <Inbox className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{empty}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((memo) => (
        <li key={memo.id}>
          <Link to={`/memos/${memo.id}`} className="block">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{memo.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {memo.number ? `№ ${memo.number} · ` : ""}
                    {note(memo)}
                  </div>
                </div>
                <MemoStatusBadge status={memo.status} />
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Записки присылают и подписывают другие люди: списки следят за этим сами.
const live = { refetchInterval: LIVE_MS };

export default function Memos() {
  const incoming = useQuery({ queryKey: ["memos", "incoming"], queryFn: memoApi.incoming, ...live });
  const outgoing = useQuery({ queryKey: ["memos", "outgoing"], queryFn: memoApi.outgoing, ...live });
  const decided = useQuery({ queryKey: ["memos", "decided"], queryFn: memoApi.decided, ...live });
  const assigned = useQuery({ queryKey: ["memos", "assigned"], queryFn: memoApi.assigned, ...live });

  const mine = outgoing.data ?? [];
  const drafts = mine.filter((m) => m.status === "draft");
  const active = mine.filter((m) => m.status === "submitted" || m.status === "in_review");
  const done = mine.filter((m) =>
    ["approved", "rejected", "recalled"].includes(m.status),
  );

  const loading =
    incoming.isLoading || outgoing.isLoading || decided.isLoading || assigned.isLoading;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Служебные записки</h1>
        <Button asChild>
          <Link to="/memos/new">
            <Plus className="mr-2 h-4 w-4" />
            Создать
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <Tabs defaultValue="incoming">
          {/* Переносится на вторую строку: вкладки шире телефона, и
              страница уезжала вбок вместе с открытыми поверх неё окнами. */}
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="incoming">
              Мне на подпись
              {incoming.data?.length ? (
                <Badge variant="secondary" className="ml-2">
                  {incoming.data.length}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="decided">
              Рассмотренные мной ({decided.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="assigned">
              На исполнение ({assigned.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="active">В работе ({active.length})</TabsTrigger>
            <TabsTrigger value="drafts">Черновики ({drafts.length})</TabsTrigger>
            <TabsTrigger value="done">Завершённые ({done.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="incoming" className="mt-4">
            <MemoList
              items={incoming.data ?? []}
              empty="Ничего не ждёт вашего решения."
            />
          </TabsContent>
          <TabsContent value="decided" className="mt-4">
            <MemoList
              items={decided.data ?? []}
              empty="Здесь появятся записки, которые вы согласовали или отклонили."
              note={(memo) =>
                `${memo.author_name} · вы ${
                  memo.decision === "approved" ? "согласовали" : "отклонили"
                } ${formatDay(memo.decided_at)}`
              }
            />
          </TabsContent>
          <TabsContent value="assigned" className="mt-4">
            <MemoList
              items={assigned.data ?? []}
              empty="Здесь появятся согласованные записки, где вы исполнитель."
              note={(memo) =>
                `${memo.author_name} · согласована ${formatDay(memo.completed_at ?? memo.created_at)}`
              }
            />
          </TabsContent>
          <TabsContent value="active" className="mt-4">
            <MemoList items={active} empty="Нет записок на согласовании." />
          </TabsContent>
          <TabsContent value="drafts" className="mt-4">
            <MemoList items={drafts} empty="Черновиков нет." />
          </TabsContent>
          <TabsContent value="done" className="mt-4">
            <MemoList items={done} empty="Завершённых записок пока нет." />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
