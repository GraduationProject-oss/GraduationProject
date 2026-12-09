import { Badge } from "@/components/ui/badge";
import type { RequestStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const labels: Record<RequestStatus, { text: string; className: string }> = {
  PENDING: { text: "في الانتظار", className: "bg-warning-soft text-warning" },
  RESPONDED: { text: "وصلته ردود", className: "bg-accent text-accent-foreground" },
  RESERVED: { text: "محجوز", className: "bg-primary text-primary-foreground" },
  COMPLETED: { text: "مكتمل", className: "bg-success-soft text-success" },
  EXPIRED: { text: "منتهي", className: "bg-muted text-muted-foreground" },
  CANCELLED: { text: "ملغي", className: "bg-destructive/10 text-destructive" },
};

export function StatusBadge({ status }: { status?: RequestStatus }) {
  if (!status) return null;
  const { text, className } = labels[status];
  return <Badge className={cn("border-0", className)}>{text}</Badge>;
}
