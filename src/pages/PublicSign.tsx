import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, FileText, Paperclip, ShieldAlert, X, XCircle } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { MemoPaper } from "@/components/MemoPaper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PUBLIC } from "@/config/api";
import { errorText } from "@/services/apiclient";
import { publicApi } from "@/services/signflow";

/**
 * Страница подписания по одноразовой ссылке.
 *
 * Авторизации нет — это и есть главное требование заказчика. Вёрстка
 * рассчитана в первую очередь на телефон: подписывать будут из письма,
 * открытого на ходу.
 */
export default function PublicSign() {
  const { token = "" } = useParams();

  const [signerName, setSignerName] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ approved: boolean; message: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const memo = useQuery({
    queryKey: ["public-memo", token],
    queryFn: () => publicApi.memo(token),
    enabled: token.length > 0,
    retry: false,
  });

  const decide = async (approve: boolean) => {
    setBusy(true);
    setFailure(null);
    try {
      const response = await publicApi.decide(
        token,
        approve,
        comment.trim() || undefined,
        signerName.trim() || undefined,
      );
      setResult({ approved: approve, message: response.message });
    } catch (err) {
      setFailure(errorText(err, "Не удалось отправить решение"));
    } finally {
      setBusy(false);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="flex items-center gap-2 font-semibold">
          <FileText className="h-5 w-5 text-primary" />
          УчетЭДО
        </div>
        {children}
      </div>
    </div>
  );

  // ─── решение принято ───────────────────────────────────────────────────────
  if (result) {
    return shell(
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          {result.approved ? (
            <CheckCircle2 className="h-12 w-12 text-success" />
          ) : (
            <XCircle className="h-12 w-12 text-destructive" />
          )}
          <p className="text-lg font-medium">
            {result.approved ? "Вы согласовали документ" : "Вы отклонили документ"}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">{result.message}</p>
          <p className="text-xs text-muted-foreground">
            Эту страницу можно закрыть. Ссылка больше не действует.
          </p>
        </CardContent>
      </Card>,
    );
  }

  if (memo.isLoading) {
    return shell(<Skeleton className="h-72 w-full" />);
  }

  // ─── ссылка недействительна ────────────────────────────────────────────────
  if (memo.isError || !memo.data) {
    return shell(
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <ShieldAlert className="h-12 w-12 text-muted-foreground" />
          <p className="text-lg font-medium">Ссылка недействительна</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {errorText(memo.error, "Ссылка не найдена")}
          </p>
          <p className="text-xs text-muted-foreground">
            Если решение по документу ещё требуется, попросите автора прислать новую ссылку.
          </p>
        </CardContent>
      </Card>,
    );
  }

  const data = memo.data;

  return shell(
    <>
      {/* Подписант решает по документу, поэтому видит его листом, а не
          списком полей. */}
      <MemoPaper
        document={data.document}
        number={data.number}
        date={data.submitted_at ?? data.created_at}
        title={data.title}
        fields={data.fields}
        authorName={data.author_name}
        authorPosition={data.author_position}
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          {/* Обычная ссылка: токен уже в адресе, авторизация не нужна. Сам
              файл — тот, чей хеш сохранит подпись. */}
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <a href={PUBLIC.PDF(token)} target="_blank" rel="noreferrer">
              <FileText className="mr-2 h-4 w-4" />
              Открыть документ (PDF)
            </a>
          </Button>

          {data.attachments.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Вложения</Label>
              <ul className="space-y-1 text-sm">
                {data.attachments.map((file) => (
                  <li key={file.id}>
                    <a
                      href={PUBLIC.ATTACHMENT(token, file.id)}
                      className="flex items-center gap-2 text-primary hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      {file.file_name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ваше решение</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Фамилия и инициалы</Label>
            <Input
              id="name"
              placeholder={data.signer_name ?? "Иванов И. И."}
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Попадёт в лист согласования.
              {data.signer_name ? " Оставьте пустым, чтобы использовать данные из справочника." : ""}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comment">Комментарий</Label>
            <Textarea
              id="comment"
              placeholder="Обязателен при отклонении"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          {failure && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {failure}
            </p>
          )}

          {/* На узком экране кнопки встают в столбец и остаются нажимаемыми. */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>
              <Check className="mr-2 h-4 w-4" />
              Согласовать
            </Button>
            <Button
              className="flex-1"
              variant="destructive"
              disabled={busy || !comment.trim()}
              onClick={() => decide(false)}
              title={!comment.trim() ? "Укажите причину отклонения" : undefined}
            >
              <X className="mr-2 h-4 w-4" />
              Отклонить
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            Решение фиксируется простой электронной подписью: в журнале сохраняются
            время, сетевой адрес и контрольная сумма документа.
          </p>
        </CardContent>
      </Card>
    </>,
  );
}
