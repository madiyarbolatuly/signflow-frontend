import { Badge } from "@/components/ui/badge";
import { MEMO_STATUS_LABEL, type MemoStatus } from "@/services/signflow";

const TONE: Record<MemoStatus, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "outline",
  submitted: "secondary",
  in_review: "default",
  approved: "secondary",
  rejected: "destructive",
  recalled: "outline",
};

/** Статус записки — одинаково в своём списке и в общем реестре. */
export function MemoStatusBadge({ status }: { status: MemoStatus }) {
  return <Badge variant={TONE[status]} className="whitespace-nowrap">{MEMO_STATUS_LABEL[status]}</Badge>;
}
