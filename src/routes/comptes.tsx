import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, fieldClass, LoadState } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDayOrders, useRelays, useSaveSettlement, useSettlements, type Relay } from "@/lib/data";
import {
  amountDue,
  dayRange,
  formatFcfa,
  localDay,
  parseAmount,
  settlementGap,
  summarizeDeliveries,
  type RelaySummary,
} from "@/lib/domain";

export const Route = createFileRoute("/comptes")({
  head: () => ({
    meta: [
      { title: "Comptes du jour — COLEY RELAIS FLOW" },
      { name: "description", content: "Encaissements du jour par livreur et point relais, net à reverser et écarts." },
      { property: "og:title", content: "Comptes du jour — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Encaissements du jour par livreur et point relais, net à reverser et écarts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Comptes du jour">
      <Accounts />
    </AppShell>
  ),
});

function Accounts() {
  const day = localDay(new Date());
  const { start, end } = dayRange(day);
  const relays = useRelays();
  const orders = useDayOrders(start, end);
  const settlements = useSettlements(day);
  const all = orders.data ?? [];
  const startDate = new Date(start);
  const delivered = all.filter(
    (o) =>
      o.sale_type !== "magasin" &&
      o.status === "livree" &&
      o.delivered_at !== null &&
      new Date(o.delivered_at) >= startDate,
  );
  const total = summarizeDeliveries(delivered);

  return (
    <LoadState
      isPending={relays.isPending || orders.isPending || settlements.isPending}
      isError={relays.isError || orders.isError || settlements.isError}
      onRetry={() => {
        void relays.refetch();
        void orders.refetch();
        void settlements.refetch();
      }}
    >
      <div className="rounded-2xl bg-primary p-4 text-primary-foreground shadow-card">
        <p className="text-sm opacity-85">Net à recevoir aujourd'hui</p>
        <p className="mt-1 text-2xl font-extrabold">{formatFcfa(total.net)}</p>
        <p className="mt-1 text-sm opacity-85">
          {total.deliveredCount} livrée(s) · {formatFcfa(total.collected)} encaissés ·{" "}
          {formatFcfa(total.fees)} de frais
        </p>
      </div>
      {(relays.data ?? []).length === 0 ? (
        <Empty
          title="Aucun livreur ni point relais"
          text="Ajoutez-les dans les réglages (en haut à droite) pour suivre leurs comptes."
        />
      ) : (
        (relays.data ?? []).map((relay) => (
          <RelayCard
            key={relay.id}
            relay={relay}
            day={day}
            summary={summarizeDeliveries(delivered.filter((o) => o.relay_id === relay.id))}
            pending={all
              .filter((o) => o.status === "en_transit" && o.relay_id === relay.id)
              .reduce((sum, o) => sum + amountDue(o), 0)}
            received={
              (settlements.data ?? []).find((s) => s.relay_id === relay.id)?.amount_received ?? null
            }
          />
        ))
      )}
    </LoadState>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={"flex justify-between gap-3 " + (strong ? "text-base font-bold" : "text-sm")}>
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function RelayCard({
  relay,
  day,
  summary,
  pending,
  received,
}: {
  relay: Relay;
  day: string;
  summary: RelaySummary;
  pending: number;
  received: number | null;
}) {
  const save = useSaveSettlement();
  const [value, setValue] = useState(received === null ? "" : String(received));
  const gap = received === null ? null : settlementGap(summary.net, received);
  return (
    <Card className="space-y-3">
      <div>
        <h2 className="truncate text-lg font-bold">{relay.name}</h2>
        <p className="text-sm text-muted-foreground">
          {relay.kind === "point_relais" ? "Point relais" : "Livreur"} · {summary.deliveredCount}{" "}
          livrée(s)
        </p>
      </div>
      <dl className="space-y-1.5">
        <Row label="Montant total livré" value={formatFcfa(summary.collected)} />
        <Row label="Dont espèces" value={formatFcfa(summary.byMethod.especes)} />
        <Row label="Dont Orange Money" value={formatFcfa(summary.byMethod.om)} />
        <Row label="Dont MoMo" value={formatFcfa(summary.byMethod.momo)} />
        <Row label="Frais déduits" value={formatFcfa(summary.fees)} />
        <Row label="Net à reverser" value={formatFcfa(summary.net)} strong />
        <Row label="Encore en cours de livraison" value={formatFcfa(pending)} />
      </dl>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <div className="space-y-1.5">
          <label htmlFor={"recu-" + relay.id} className="text-sm font-semibold">
            Montant reçu (FCFA)
          </label>
          <Input
            id={"recu-" + relay.id}
            className={fieldClass}
            inputMode="numeric"
            placeholder="0"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        <Button
          className="h-12 rounded-xl px-4 text-base font-semibold"
          disabled={save.isPending}
          onClick={() =>
            save.mutate(
              { relay_id: relay.id, day, amount_received: parseAmount(value) },
              {
                onSuccess: () => toast.success("Montant reçu enregistré"),
                onError: () => toast.error("Enregistrement impossible. Réessayez."),
              },
            )
          }
        >
          Valider
        </Button>
      </div>
      {gap === null ? null : (
        <p
          className={
            "rounded-xl px-3 py-2 text-sm font-bold " +
            (gap === 0 ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive")
          }
        >
          {gap === 0
            ? "Compte juste, aucun écart"
            : gap < 0
              ? "Écart : il manque " + formatFcfa(-gap)
              : "Écart : " + formatFcfa(gap) + " en trop"}
        </p>
      )}
    </Card>
  );
}
