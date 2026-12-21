import { Badge } from "@/components/ui/badge";

const statusConfig: Record<string, { label: string; variant: "pending" | "proceed" | "ready" | "delivered" | "success" | "warning" | "destructive" | "default" }> = {
  pending: { label: "Pending", variant: "pending" },
  proceed: { label: "Proceed", variant: "proceed" },
  ready: { label: "Ready", variant: "ready" },
  delivered: { label: "Delivered", variant: "delivered" },
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "default" },
  paid: { label: "Paid", variant: "success" },
  partial: { label: "Partial", variant: "warning" },
  unpaid: { label: "Unpaid", variant: "destructive" },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status.toLowerCase()] || {
    label: status,
    variant: "default" as const,
  };
  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  );
}
