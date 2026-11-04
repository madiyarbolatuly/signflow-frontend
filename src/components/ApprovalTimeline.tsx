import { Check, Clock, Minus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  POLICY_LABEL,
  STEP_STATUS_LABEL,
  type Route,
  type StepStatus,
} from "@/services/signflow";

const ICON: Record<StepStatus, typeof Check> = {
  approved: Check,
  rejected: X,
  active: Clock,
  pending: Clock,
  not_required: Minus,
  expired: Minus,
};

const TONE: Record<StepStatus, string> = {
  approved: "text-success",
  rejected: "text-destructive",
  active: "text-warning",
  pending: "text-muted-foreground",
  not_required: "text-muted-foreground",
  expired: "text-muted-foreground",
};

function formatMoment(value?: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApprovalTimeline({ route }: { route: Route }) {
  return (
    <ol className="space-y-4">
      {route.groups.map((group) => {
        const isCurrent = route.current_group_no === group.order_no;
        return (
          <li
            key={group.order_no}
            className={cn(
              "rounded-lg border p-3",
              isCurrent ? "border-primary/40 bg-accent/40" : "bg-card",
            )}
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant={isCurrent ? "default" : "secondary"}>
                Уровень {group.order_no}
              </Badge>
              {group.steps.length > 1 && (
                <span className="text-xs text-muted-foreground">
                  Параллельно, {POLICY_LABEL[group.policy]}
                </span>
              )}
            </div>

            <ul className="space-y-2">
              {group.steps.map((step) => {
                const Icon = ICON[step.status];
                return (
                  <li key={step.id} className="flex gap-2.5 text-sm">
                    <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", TONE[step.status])} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium">
                          {step.signer_name || step.signer_email}
                        </span>
                        {step.signer_position && (
                          <span className="text-xs text-muted-foreground">
                            {step.signer_position}
                          </span>
                        )}
                      </div>
                      <div className={cn("text-xs", TONE[step.status])}>
                        {STEP_STATUS_LABEL[step.status]}
                        {step.decided_at ? ` · ${formatMoment(step.decided_at)}` : ""}
                      </div>
                      {step.comment && (
                        <p className="mt-1 rounded border-l-2 border-muted pl-2 text-xs text-muted-foreground">
                          {step.comment}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
