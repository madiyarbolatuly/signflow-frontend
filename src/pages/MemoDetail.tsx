import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, FileText, Paperclip, Trash2, Undo2, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApprovalTimeline } from "@/components/ApprovalTimeline";
import { MemoPaper } from "@/components/MemoPaper";
import { PdfDialog } from "@/components/PdfDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { MEMOS } from "@/config/api";
import { LIVE_MS } from "@/lib/queryClient";
import { errorText, isUnavailable } from "@/services/apiclient";
import { downloadFile } from "@/services/download";
import { MEMO_STATUS_LABEL, memoApi } from "@/services/signflow";

export default function MemoDetail() {
  const { id } = useParams();
  const memoId = Number(id);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [comment, setComment] = useState("");
  const [pdfOpen, setPdfOpen] = useState(false);

  const memo = useQuery({
    queryKey: ["memo", memoId],
    queryFn: () => memoApi.detail(memoId),
    enabled: Number.isFinite(memoId),
    // Пока записку согласуют, её меняют другие люди. Завершённая не меняется.
    refetchInterval: ({ state }) =>
      !isUnavailable(state.error) &&
      ["submitted", "in_review"].includes(state.data?.status ?? "")
        ? LIVE_MS
        : false,
  });

  const attachments = useQuery({
    queryKey: ["memo", memoId, "attachments"],
    queryFn: () => memoApi.attachments(memoId),
    enabled: Number.isFinite(memoId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["memo", memoId] });
    queryClient.invalidateQueries({ queryKey: ["memos"] });
  };

  const decide = useMutation({
    mutationFn: ({ stepId, approve }: { stepId: number; approve: boolean }) =>
      memoApi.decide(stepId, approve, comment.trim() || undefined),
    onSuccess: (_data, variables) => {
      setComment("");
      refresh();
      toast({
        title: variables.approve ? "Согласовано" : "Отклонено",
        description: variables.approve
          ? "Маршрут продвинулся дальше."
          : "Автор уведомлён, маршрут остановлен.",
      });
    },
    onError: (err) =>
      toast({ variant: "destructive", title: "Не удалось", description: errorText(err) }),
  });

  const recall = useMutation({
    mutationFn: () => memoApi.recall(memoId),
    onSuccess: () => {
      refresh();
      toast({ title: "Записка отозвана", description: "Все выданные ссылки погашены." });
    },
    onError: (err) =>
      toast({ variant: "destructive", title: "Не удалось отозвать", description: errorText(err) }),
  });

  const remove = useMutation({
    mutationFn: () => memoApi.remove(memoId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["memo", memoId] });
      queryClient.invalidateQueries({ queryKey: ["memos"] });
      toast({ title: "Записка удалена", description: "Ссылки на подпись больше не работают." });
      navigate("/registry");
    },
    onError: (err) =>
      toast({ variant: "destructive", title: "Не удалось удалить", description: errorText(err) }),
  });

  if (memo.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  // Обрыв связи при фоновом обновлении не повод убирать открытую записку:
  // человек её читает или пишет комментарий.
  if (!memo.data || isUnavailable(memo.error)) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          {errorText(memo.error, "Служебная записка недоступна")}
        </CardContent>
      </Card>
    );
  }

  const data = memo.data;
  const isAuthor = data.author_id === user?.id;
  const canRecall = isAuthor && ["submitted", "in_review"].includes(data.status);
  // Кнопка лишь отражает правило сервера: удалять может только администратор.
  const canDelete = user?.role === "admin";

  // Моё задание — активный шаг, адресованный мне. Решение принимается
  // здесь только сотрудниками системы; остальные подписывают по ссылке.
  const myStep = data.route?.groups
    .flatMap((group) => group.steps)
    .find(
      (step) =>
        step.status === "active" &&
        (step.signer_email === user?.email || step.signer_name === user?.full_name),
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link to="/memos">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-xl font-semibold">{data.title}</h1>
        <Badge variant={data.status === "rejected" ? "destructive" : "secondary"}>
          {MEMO_STATUS_LABEL[data.status]}
        </Badge>

        <div className="ml-auto flex flex-wrap gap-2">
          {data.number && (
            <Button variant="outline" size="sm" onClick={() => setPdfOpen(true)}>
              <FileText className="mr-2 h-4 w-4" />
              Документ PDF
            </Button>
          )}
          {canRecall && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => recall.mutate()}
              disabled={recall.isPending}
            >
              <Undo2 className="mr-2 h-4 w-4" />
              Отозвать
            </Button>
          )}
          {canDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={remove.isPending}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Удалить
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Удалить записку?</AlertDialogTitle>
                  <AlertDialogDescription>
                    «{data.title}» исчезнет у всех: у автора, у согласующих и из реестра.
                    {["submitted", "in_review"].includes(data.status) &&
                      " Согласование будет остановлено, ссылки на подпись перестанут работать."}
                    {" "}Документ и журнал останутся на сервере — удаление можно отменить
                    через разработчика.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Отмена</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => remove.mutate()}
                  >
                    Удалить
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <MemoPaper
            document={data.document}
            number={data.number}
            date={data.submitted_at ?? data.created_at}
            title={data.title}
            fields={data.fields}
            authorName={data.author_name}
            authorPosition={data.author_position}
          />

          {(attachments.data?.length ?? 0) > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Вложения</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm">
                  {attachments.data?.map((file) => (
                    <li key={file.id}>
                      {/* Кнопка, а не ссылка: файл под авторизацией, и прямой
                          переход по адресу API вернул бы 401. */}
                      <button
                        type="button"
                        onClick={() =>
                          downloadFile(MEMOS.ATTACHMENT(memoId, file.id), file.file_name).catch(
                            (err) =>
                              toast({
                                variant: "destructive",
                                title: "Не удалось скачать",
                                description: errorText(err),
                              }),
                          )
                        }
                        className="flex items-center gap-2 text-left text-primary hover:underline"
                      >
                        <Paperclip className="h-3.5 w-3.5 shrink-0" />
                        {file.file_name}
                        <span className="text-xs text-muted-foreground">
                          {Math.ceil(file.size / 1024)} КБ
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {myStep && (
            <Card className="border-primary/40">
              <CardHeader>
                <CardTitle className="text-base">Ваше решение</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  placeholder="Комментарий — обязателен при отклонении"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => decide.mutate({ stepId: myStep.id, approve: true })}
                    disabled={decide.isPending}
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Согласовать
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => decide.mutate({ stepId: myStep.id, approve: false })}
                    disabled={decide.isPending || !comment.trim()}
                    title={!comment.trim() ? "Укажите причину отклонения" : undefined}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Отклонить
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ход согласования</CardTitle>
            </CardHeader>
            <CardContent>
              {data.route ? (
                <ApprovalTimeline route={data.route} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Маршрут не запущен — записка ещё черновик.
                </p>
              )}
            </CardContent>
          </Card>

          {data.executors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Исполнители</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <ul className="space-y-2">
                  {data.executors.map((person) => (
                    <li key={person.email}>
                      <div className="break-words font-medium">{person.name || person.email}</div>
                      {person.name && (
                        <div className="break-words text-xs text-muted-foreground">
                          {[person.position, person.email].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {["submitted", "in_review"].includes(data.status) && (
                  <p className="text-xs text-muted-foreground">
                    Получат документ на почту, когда его согласуют все.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <PdfDialog
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        url={MEMOS.PDF(memoId)}
        fileName={`sluzhebnaya-zapiska-${data.number ?? memoId}.pdf`}
        title={data.title}
      />
    </div>
  );
}
