import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, LoadState, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useOrdersList, useStatusCounts } from "@/lib/data";
import { amountDue, formatFcfa, isStatus, STATUS_SHORT, STATUSES } from "@/lib/domain";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/commandes/")({
  validateSearch: (search: Record<string, unknown>): { statut?: string } => {
    const statut = search["statut"];
    return typeof statut === "string" && isStatus(statut) ? { statut } : {};
  },
  head: () => ({
    meta: [
      { title: "Commandes — COLEY RELAIS FLOW" },
      { name: "description", content: "Toutes vos commandes et leur statut de livraison." },
      { property: "og:title", content: "Commandes — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Toutes vos commandes et leur statut de livraison." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Commandes">
      <OrdersList />
    </AppShell>
  ),
});

const chip =
  "inline-flex h-11 shrink-0 items-center rounded-full border border-input bg-card px-4 text-sm font-semibold";
const chipActive = "border-primary bg-primary text-primary-foreground";

function OrdersList() {
  const { statut } = Route.useSearch();
  const orders = useOrdersList(statut ?? null);
  const list = orders.data ?? [];
  const counts = useStatusCounts().data;
  const count = (value: number | undefined) => (counts ? ` (${value ?? 0})` : "");
  const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filtrer par statut">
        <Link to="/commandes" className={cn(chip, statut === undefined && chipActive)}>
          Toutes{count(counts?.total)}
        </Link>
        {STATUSES.map((status) => (
          <Link
            key={status}
            to="/commandes"
            search={{ statut: status }}
            className={cn(chip, statut === status && chipActive)}
          >
            {STATUS_SHORT[status]}
            {count(counts?.counts[status])}
          </Link>
        ))}
      </div>

      <LoadState
        isPending={orders.isPending}
        isError={orders.isError}
        onRetry={() => void orders.refetch()}
      >
        {list.length === 0 ? (
          <Empty
            title="Aucune commande ici"
            text="Les commandes que vous enregistrez apparaissent dans cette liste."
            action={
              <Button asChild size="touch" className="w-full">
                <Link to="/commandes/nouvelle">
                  <Plus /> Nouvelle commande
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {list.map((order) => (
              <Link
                key={order.id}
                to="/commandes/$id"
                params={{ id: order.id }}
                className="block"
              >
                <Card className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-base font-bold">{order.customer_name}</p>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {order.item}
                      {order.zone ? ` · ${order.zone}` : ""}
                    </p>
                    <p className="mt-1 text-sm">
                      <span className="font-bold">{formatFcfa(amountDue(order))}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {dateFormat.format(new Date(order.created_at))}
                      </span>
                    </p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </LoadState>
    </>
  );
}
