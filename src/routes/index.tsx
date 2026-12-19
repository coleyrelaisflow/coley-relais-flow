import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ChevronRight, Store, Truck } from "lucide-react";

import { AppShell, useCurrentUser } from "@/components/AppShell";
import { Card, Empty, LoadState, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useDashboardOrders, useProducts, useStatusCounts } from "@/lib/data";
import {
  ACTIVE_STATUSES,
  amountDue,
  dayRange,
  deliveryRate,
  formatFcfa,
  isLowStock,
  localDay,
  splitReceipts,
  STATUS_SHORT,
  STATUSES,
} from "@/lib/domain";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { error?: string; error_description?: string } => {
    const error = search["error"];
    const description = search["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "COLEY RELAIS FLOW — Commandes, livraisons et encaissements" },
      {
        name: "description",
        content:
          "Enregistrez une commande en 30 secondes, prévenez vos clients sur WhatsApp et suivez l'argent à encaisser par livreur et point relais, en FCFA.",
      },
      { property: "og:title", content: "COLEY RELAIS FLOW — Commandes, livraisons et encaissements" },
      {
        property: "og:description",
        content:
          "Enregistrez une commande en 30 secondes, prévenez vos clients sur WhatsApp et suivez l'argent à encaisser, en FCFA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndexPage,
});

function IndexPage() {
  const search = Route.useSearch();
  return (
    <AppShell
      title="Tableau de bord"
      authError={
        search.error ? { code: search.error, description: search.error_description ?? null } : null
      }
    >
      <Dashboard />
    </AppShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "primary" }) {
  return (
    <div
      className={
        tone === "primary"
          ? "rounded-2xl bg-primary p-4 text-primary-foreground shadow-card"
          : "rounded-2xl border border-border bg-card p-4 shadow-card"
      }
    >
      <p className={tone === "primary" ? "text-sm opacity-85" : "text-sm text-muted-foreground"}>
        {label}
      </p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
    </div>
  );
}

const statusTile =
  "grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 shadow-card";

function Dashboard() {
  const user = useCurrentUser();
  const today = localDay(new Date());
  const { start } = dayRange(today);
  const orders = useDashboardOrders(start);
  const products = useProducts();
  const statusCounts = useStatusCounts().data;

  const all = orders.data ?? [];
  const todays = all.filter((order) => order.created_at >= start || new Date(order.created_at) >= new Date(start));
  const deliveredToday = all.filter(
    (order) => order.delivered_at !== null && new Date(order.delivered_at) >= new Date(start),
  );
  const toCollect = all
    .filter((order) => (ACTIVE_STATUSES as readonly string[]).includes(order.status))
    .reduce((sum, order) => sum + amountDue(order), 0);
  const rate = deliveryRate(todays.filter((order) => order.sale_type !== "magasin"));
  const receipts = splitReceipts(deliveredToday);
  const lowStock = (products.data ?? []).filter(isLowStock);
  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <>
      <div>
        <p className="text-sm capitalize text-muted-foreground">{dateLabel}</p>
        <p className="truncate text-xl font-bold">Bonjour {user.name.split(" ")[0]}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button asChild size="touch" variant="highlight" className="w-full px-2">
          <Link to="/commandes/nouvelle" search={{ type: "magasin" }}>
            <Store /> Vente magasin
          </Link>
        </Button>
        <Button asChild size="touch" className="w-full px-2">
          <Link to="/commandes/nouvelle">
            <Truck /> Livraison
          </Link>
        </Button>
      </div>

      <LoadState
        isPending={orders.isPending}
        isError={orders.isError}
        onRetry={() => void orders.refetch()}
      >
        <section aria-label="Chiffres du jour" className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Stat label="Argent à encaisser" value={formatFcfa(toCollect)} tone="primary" />
          </div>
          <Stat label="Commandes du jour" value={String(todays.length)} />
          <Stat label="Livraisons réussies" value={rate === null ? "—" : `${rate} %`} />
        </section>

        <section aria-label="Recettes du jour" className="space-y-2">
          <h2 className="text-base font-bold">Recettes du jour</h2>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Ventes Magasin" value={formatFcfa(receipts.magasin)} />
            <Stat label="Ventes Livraison" value={formatFcfa(receipts.livraison)} />
            <div className="col-span-2">
              <Stat label="Total encaissé" value={formatFcfa(receipts.total)} />
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold">Mes commandes par statut</h2>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/commandes" className={statusTile}>
              <span className="truncate font-semibold">Toutes</span>
              <span className="text-lg font-extrabold">{statusCounts?.total ?? "—"}</span>
            </Link>
            {STATUSES.map((status) => (
              <Link key={status} to="/commandes" search={{ statut: status }} className={statusTile}>
                <span className="truncate font-semibold">{STATUS_SHORT[status]}</span>
                <span className="text-lg font-extrabold">
                  {statusCounts ? (statusCounts.counts[status] ?? 0) : "—"}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold">Alertes de stock faible</h2>
          {lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune alerte. Tout est en ordre.</p>
          ) : (
            <Card className="divide-y divide-border p-0">
              {lowStock.map((product) => (
                <Link
                  key={product.id}
                  to="/stock"
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
                >
                  <AlertTriangle className="size-5 shrink-0 text-destructive" />
                  <span className="truncate font-medium">{product.name}</span>
                  <span className="shrink-0 text-sm font-bold text-destructive">
                    {product.stock <= 0 ? "Rupture" : `Reste ${product.stock}`}
                  </span>
                </Link>
              ))}
            </Card>
          )}
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Commandes du jour</h2>
            <Link to="/commandes" className="text-sm font-semibold text-primary">
              Tout voir
            </Link>
          </div>
          {todays.length === 0 ? (
            <Empty
              title="Aucune commande aujourd'hui"
              text="Appuyez sur « Vente magasin » ou « Livraison » pour enregistrer la première."
            />
          ) : (
            <Card className="divide-y divide-border p-0">
              {todays.slice(0, 6).map((order) => (
                <Link
                  key={order.id}
                  to="/commandes/$id"
                  params={{ id: order.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{order.customer_name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {formatFcfa(amountDue(order))} · {order.item}
                    </span>
                  </span>
                  <StatusBadge status={order.status} />
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </Card>
          )}
        </section>
      </LoadState>
    </>
  );
}
