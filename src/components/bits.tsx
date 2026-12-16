import type { ReactNode, SelectHTMLAttributes } from "react";

import { Label } from "@/components/ui/label";
import { isStatus, STATUS_SHORT, type OrderStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

export const fieldClass = "h-12 rounded-xl bg-card text-base";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-12 w-full rounded-xl border border-input bg-card px-3 text-base focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
      {...props}
    />
  );
}

const STATUS_STYLES: Record<OrderStatus, string> = {
  en_attente: "bg-muted text-muted-foreground",
  confirmee: "bg-info/12 text-info",
  en_transit: "bg-highlight/30 text-highlight-foreground",
  livree: "bg-success/15 text-success",
  reportee: "bg-secondary text-secondary-foreground ring-1 ring-border",
  annulee: "bg-destructive/10 text-destructive",
};

export function StatusBadge({ status }: { status: string }) {
  const known = isStatus(status) ? status : "en_attente";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        STATUS_STYLES[known],
      )}
    >
      {STATUS_SHORT[known]}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-4 shadow-card", className)}>
      {children}
    </div>
  );
}

export function LoadState({
  isPending,
  isError,
  onRetry,
  children,
}: {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Chargement">
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (isError) {
    return (
      <Card className="text-center">
        <p className="font-semibold">Impossible de charger ces informations.</p>
        <p className="mt-1 text-sm text-muted-foreground">Vérifiez votre connexion internet.</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-12 w-full rounded-xl bg-secondary font-semibold text-secondary-foreground"
        >
          Réessayer
        </button>
      </Card>
    );
  }
  return <>{children}</>;
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-input px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{text}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
