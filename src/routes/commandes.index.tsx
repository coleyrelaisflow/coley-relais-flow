import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Phone, Plus } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, LoadState, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useOrdersList, useRelays, useStatusCounts } from "@/lib/data";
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

type OrderExtra = {
  city?: string | null;
  quarter?: string | null;
  landmark?: string | null;
  parcel_price?: number | null;
  delivery_fee?: number | null;
  customer_whatsapp?: string | null;
  relay_id?: string | null;
};

function getOrderZone(order: OrderExtra & { zone?: string | null }): string {
  const parts = [
    order.city?.trim() ?? "",
    order.quarter?.trim() ?? "",
    order.landmark?.trim() ? `Repère : ${order.landmark.trim()}` : "",
  ].filter(Boolean);

  if (parts.length > 0) {
    return parts.join(" — ");
  }
  return order.zone?.trim() ?? "";
}

function getCollectorAmount(order: OrderExtra, fallbackAmount: number): number {
  if (typeof order.parcel_price === "number" && !Number.isNaN(order.parcel_price)) {
    return order.parcel_price + (order.delivery_fee ?? 0);
  }
  return fallbackAmount;
}

function OrdersList() {
  const { statut } = Route.useSearch();
  const [selectedDriverId, setSelectedDriverId] = useState<string>("all");

  const orders = useOrdersList(statut ?? null);
  const deliveredOrders = useOrdersList("livree");
  const relays = useRelays();

  const list = orders.data ?? [];
  const deliveredList = deliveredOrders.data ?? [];
  const relayList = relays.data ?? [];
  const drivers = relayList.filter((relay) => relay.kind !== "point_relais");
  const relayNames = new Map(relayList.map((relay) => [relay.id, relay.name]));

  const counts = useStatusCounts().data;
  const count = (value: number | undefined) => (counts ? ` (${value ?? 0})` : "");
  const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

  const filteredList =
    selectedDriverId === "all"
      ? list
      : list.filter((order) => {
          const extra = order as typeof order & OrderExtra;
          return extra.relay_id === selectedDriverId;
        });

  const driverTotals = drivers.map((driver) => {
    const driverDelivered = deliveredList.filter((order) => {
      const extra = order as typeof order & OrderExtra;
      return extra.relay_id === driver.id;
    });

    const totalCollected = driverDelivered.reduce((sum, order) => {
      const extra = order as typeof order & OrderExtra;
      return sum + getCollectorAmount(extra, amountDue(order));
    }, 0);

    return {
      id: driver.id,
      name: driver.name,
      count: driverDelivered.length,
      total: totalCollected,
    };
  });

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

      {drivers.length > 0 ? (
        <div
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
          aria-label="Filtrer par livreur"
        >
          <button
            type="button"
            onClick={() => setSelectedDriverId("all")}
            className={cn(chip, selectedDriverId === "all" && chipActive)}
          >
            Tous les livreurs
          </button>
          {drivers.map((driver) => (
            <button
              key={driver.id}
              type="button"
              onClick={() => setSelectedDriverId(driver.id)}
              className={cn(chip, selectedDriverId === driver.id && chipActive)}
            >
              {driver.name}
            </button>
          ))}
        </div>
      ) : null}

      {driverTotals.length > 0 ? (
        <Card className="space-y-2 border-primary/20 bg-secondary/60">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-foreground">
              Encaissements par livreur (LIVRÉ)
            </p>
          </div>
          <div className="space-y-1.5">
            {driverTotals.map((driver) => (
              <div
                key={driver.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="truncate text-muted-foreground">
                  <span className="font-semibold text-foreground">{driver.name}</span> ·{" "}
                  {driver.count} livraison{driver.count > 1 ? "s" : ""}
                </span>
                <span className="shrink-0 font-bold text-primary">
                  {formatFcfa(driver.total)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <LoadState
        isPending={orders.isPending}
        isError={orders.isError}
        onRetry={() => void orders.refetch()}
      >
        {filteredList.length === 0 ? (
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
            {filteredList.map((order) => {
              const extra = order as typeof order & OrderExtra;
              const fullZone = getOrderZone(extra);
              const toCollect = getCollectorAmount(extra, amountDue(order));
              const phone = (extra.customer_whatsapp ?? "").trim();
              const telHref = phone !== "" ? `tel:${phone.replace(/\s+/g, "")}` : null;
              const driverName = extra.relay_id ? relayNames.get(extra.relay_id) : undefined;

              return (
                <Card key={order.id} className="space-y-3">
                  <Link
                    to="/commandes/$id"
                    params={{ id: order.id }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-base font-bold">{order.customer_name}</p>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">
                        {order.item}
                        {driverName ? ` · ${driverName}` : ""}
                      </p>
                      {fullZone !== "" ? (
                        <p className="mt-0.5 text-sm text-muted-foreground">{fullZone}</p>
                      ) : null}
                      <p className="mt-1 text-sm">
                        <span className="font-bold text-foreground">
                          À encaisser : {formatFcfa(toCollect)}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {dateFormat.format(new Date(order.created_at))}
                        </span>
                      </p>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                  </Link>

                  {telHref ? (
                    <a
                      href={telHref}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      <Phone className="size-4" />
                      Appeler · {phone}
                    </a>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </LoadState>
    </>
  );
}
