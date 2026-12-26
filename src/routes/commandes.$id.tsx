import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, Field, fieldClass, LoadState, NativeSelect, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOrder, useRelays, useSettings, useUpdateOrder, type Order } from "@/lib/data";
import {
  amountDue,
  buildMessage,
  formatFcfa,
  MESSAGE_LABELS,
  parseAmount,
  PAYMENT_LABELS,
  PAYMENT_METHODS,
  STATUS_SHORT,
  STATUSES,
  whatsappLink,
  type MessageKind,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/domain";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/commandes/$id")({
  head: () => ({
    meta: [
      { title: "Détail de la commande — COLEY RELAIS FLOW" },
      { name: "description", content: "Statut, message WhatsApp et encaissement d'une commande." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Détail de la commande — COLEY RELAIS FLOW" },
      {
        property: "og:description",
        content: "Statut, message WhatsApp et encaissement d'une commande.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  return (
    <AppShell title="Commande" back>
      <OrderLoader id={id} />
    </AppShell>
  );
}

function OrderLoader({ id }: { id: string }) {
  const order = useOrder(id);
  return (
    <LoadState isPending={order.isPending} isError={order.isError} onRetry={() => void order.refetch()}>
      {order.data ? (
        <OrderDetail order={order.data} />
      ) : (
        <Empty
          title="Commande introuvable"
          text="Elle a peut-être été supprimée."
          action={
            <Button asChild size="touch" className="w-full">
              <Link to="/commandes">Voir les commandes</Link>
            </Button>
          }
        />
      )}
    </LoadState>
  );
}

const MESSAGE_KINDS: readonly MessageKind[] = ["confirmation", "arrivee", "rappel"];

type OrderExtra = Order & {
  city?: string | null;
  quarter?: string | null;
  landmark?: string | null;
  parcel_price?: number | null;
};

function getOrderZone(order: OrderExtra): string {
  const parts = [
    order.city?.trim() ?? "",
    order.quarter?.trim() ?? "",
    order.landmark?.trim() ? `Repère : ${order.landmark.trim()}` : "",
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(" — ");
  return order.zone ?? "";
}

function getCollectorDue(order: OrderExtra): number {
  if (typeof order.parcel_price === "number" && !Number.isNaN(order.parcel_price)) {
    return order.parcel_price + order.delivery_fee;
  }
  return amountDue(order);
}

function OrderDetail({ order }: { order: Order }) {
  const relays = useRelays();
  const settings = useSettings();
  const update = useUpdateOrder();
  const extra = order as OrderExtra;
  const due = getCollectorDue(extra);

  const [paying, setPaying] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [collected, setCollected] = useState(String(due));

  const relay = (relays.data ?? []).find((r) => r.id === order.relay_id) ?? null;
  const hasNumber = order.customer_whatsapp.trim() !== "";
  const telHref = hasNumber ? `tel:${order.customer_whatsapp.trim().replace(/\s+/g, "")}` : null;
  const fullZone = getOrderZone(extra);
  const ctx = { shopName: settings.data?.shop_name ?? "", relayName: relay?.name ?? null };
  const dialCode = settings.data?.dial_code ?? "237";

  const cancelledStatus =
    STATUSES.find((s) => s.toLowerCase().includes("annul")) ??
    STATUSES.find((s) => STATUS_SHORT[s].toLowerCase().includes("annul"));

  const save = (patch: Parameters<typeof update.mutate>[0]["patch"], message: string) => {
    update.mutate(
      { id: order.id, patch },
      {
        onSuccess: () => toast.success(message),
        onError: () => toast.error("La modification n'a pas pu être enregistrée. Réessayez."),
      },
    );
  };

  const chooseStatus = (status: OrderStatus) => {
    if (status === order.status) return;
    setConfirmingCancel(false);
    if (status === "livree") {
      setCollected(String(due));
      setPaying(true);
      return;
    }
    setPaying(false);
    save(
      {
        status,
        delivered_at: null,
        amount_collected: status === cancelledStatus ? 0 : null,
        payment_method: null,
      },
      `Statut : ${STATUS_SHORT[status]}`,
    );
  };

  const confirmDelivery = () => {
    save(
      {
        status: "livree",
        delivered_at: new Date().toISOString(),
        amount_collected: parseAmount(collected),
        payment_method: method,
      },
      "Commande livrée et ajoutée aux ventes du jour",
    );
    setPaying(false);
  };

  const confirmCancel = () => {
    if (!cancelledStatus) {
      toast.error("Le statut annulé n'est pas configuré dans STATUSES.");
      setConfirmingCancel(false);
      return;
    }
    save(
      {
        status: cancelledStatus,
        delivered_at: null,
        amount_collected: 0,
        payment_method: null,
      },
      "Livraison annulée (0 FCFA enregistré)",
    );
    setConfirmingCancel(false);
    setPaying(false);
  };

  return (
    <>
      <Card>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold">{order.customer_name}</h2>
            <p className="truncate text-sm text-muted-foreground">
              {order.customer_whatsapp || "Pas de numéro"}
              {fullZone ? ` · ${fullZone}` : ""}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Article</dt>
            <dd className="min-w-0 truncate text-right font-medium">
              {order.quantity > 1 ? `${order.quantity} × ` : ""}
              {order.item}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Montant</dt>
            <dd className="font-medium">{formatFcfa(order.total_amount)}</dd>
          </div>
          {typeof extra.parcel_price === "number" ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Prix du colis à encaisser</dt>
              <dd className="font-medium">{formatFcfa(extra.parcel_price)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Frais de livraison</dt>
            <dd className="font-medium">{formatFcfa(order.delivery_fee)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-border pt-2 text-base">
            <dt className="font-bold">Total à encaisser</dt>
            <dd className="font-extrabold">{formatFcfa(due)}</dd>
          </div>
          {order.status === "livree" && order.amount_collected !== null ? (
            <div className="flex justify-between gap-3 text-success">
              <dt className="font-semibold">Encaissé</dt>
              <dd className="font-bold">
                {formatFcfa(order.amount_collected)}
                {order.payment_method === "om" ||
                order.payment_method === "momo" ||
                order.payment_method === "especes"
                  ? ` · ${PAYMENT_LABELS[order.payment_method]}`
                  : ""}
              </dd>
            </div>
          ) : null}
        </dl>

        {telHref ? (
          <a
            href={telHref}
            className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-base font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Phone className="size-5" />
            Appeler le client
          </a>
        ) : null}
      </Card>

      <section className="space-y-2">
        <h2 className="text-base font-bold">Message WhatsApp en 1 clic</h2>
        {hasNumber ? (
          <div className="space-y-2">
            {MESSAGE_KINDS.map((kind) => (
              <Button key={kind} asChild size="touch" variant="whatsapp" className="w-full justify-start">
                <a
                  href={whatsappLink(order.customer_whatsapp, dialCode, buildMessage(kind, order, ctx))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> {MESSAGE_LABELS[kind]}
                </a>
              </Button>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Cette commande n'a pas de numéro WhatsApp.
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">Changer le statut</h2>
        <div className="grid grid-cols-2 gap-2">
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              disabled={update.isPending}
              onClick={() => chooseStatus(status)}
              aria-pressed={order.status === status}
              className={cn(
                "h-14 rounded-xl border border-input bg-card px-2 text-sm font-semibold disabled:opacity-60",
                order.status === status && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {STATUS_SHORT[status]}
            </button>
          ))}
        </div>

        {order.status !== cancelledStatus ? (
          <Button
            type="button"
            size="touch"
            variant="outline"
            className="w-full border-destructive/40 text-destructive hover:bg-destructive/10"
            disabled={update.isPending}
            onClick={() => {
              setPaying(false);
              setConfirmingCancel(true);
            }}
          >
            Annuler la livraison
          </Button>
        ) : null}

        {confirmingCancel ? (
          <Card className="space-y-3 border-destructive/50">
            <p className="font-bold text-destructive">Confirmer l'annulation</p>
            <p className="text-sm text-muted-foreground">
              Voulez-vous vraiment passer cette livraison au statut annulé ? 0 FCFA sera enregistré dans les ventes.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="touch"
                variant="outline"
                disabled={update.isPending}
                onClick={() => setConfirmingCancel(false)}
              >
                Retour
              </Button>
              <Button
                type="button"
                size="touch"
                variant="destructive"
                disabled={update.isPending}
                onClick={confirmCancel}
              >
                Confirmer
              </Button>
            </div>
          </Card>
        ) : null}

        {paying ? (
          <Card className="space-y-3 border-primary">
            <p className="font-bold">Encaissement</p>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  aria-pressed={method === m}
                  className={cn(
                    "h-12 rounded-xl border border-input bg-card px-1 text-sm font-semibold",
                    method === m && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {m === "om" ? "OM" : PAYMENT_LABELS[m]}
                </button>
              ))}
            </div>
            <Field label="Montant encaissé (FCFA)" htmlFor="collected">
              <Input
                id="collected"
                className={fieldClass}
                inputMode="numeric"
                value={collected}
                onChange={(e) => setCollected(e.target.value)}
              />
            </Field>
            <Button size="touch" className="w-full" onClick={confirmDelivery} disabled={update.isPending}>
              Valider la livraison
            </Button>
          </Card>
        ) : null}
      </section>

      <section>
        <Field label="Livreur ou point relais" htmlFor="relay">
          <NativeSelect
            id="relay"
            value={order.relay_id ?? ""}
            disabled={update.isPending}
            onChange={(e) =>
              save({ relay_id: e.target.value === "" ? null : e.target.value }, "Attribution enregistrée")
            }
          >
            <option value="">Pas encore choisi</option>
            {(relays.data ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.kind === "point_relais" ? "Point relais" : "Livreur"}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </section>
    </>
  );
}
