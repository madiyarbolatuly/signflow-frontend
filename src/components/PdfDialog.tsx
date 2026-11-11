import { Download, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { errorText } from "@/services/apiclient";
import { fetchBlob } from "@/services/download";

/**
 * Просмотр PDF под авторизацией.
 *
 * Файл забирается запросом с токеном и показывается из локального blob —
 * прямая ссылка на адрес API вернула бы 401. Ссылки «Открыть» и «Скачать»
 * дублируют встроенный просмотр: на телефонах PDF во фрейме часто не
 * отображается вовсе.
 */
export function PdfDialog({
  open,
  onOpenChange,
  url,
  fileName,
  title = "Документ",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  fileName: string;
  title?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let created: string | null = null;
    setBlobUrl(null);
    setError(null);

    fetchBlob(url)
      .then((blob) => {
        if (cancelled) return;
        // Тип задаётся явно: без него часть браузеров предлагает сохранить
        // файл вместо показа.
        created = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
        setBlobUrl(created);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Не удалось загрузить документ"));
      });

    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [open, url]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-w-4xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Файл в том виде, в каком он хранится и подписывается.
          </DialogDescription>
        </DialogHeader>

        {blobUrl && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={blobUrl} download={fileName}>
                <Download className="mr-2 h-4 w-4" />
                Скачать
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={blobUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Открыть в новой вкладке
              </a>
            </Button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-hidden rounded-md border bg-muted">
          {error ? (
            <p className="p-6 text-center text-sm text-destructive">{error}</p>
          ) : blobUrl ? (
            <iframe src={blobUrl} title={title} className="h-full w-full" />
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
