import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { AppShell, useCurrentUser } from "@/components/AppShell";
import { Card, Empty, LoadState } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useDebts, useSettleDebt, useSettings } from "@/lib/data";
import { amountDue, buildDebtMessage, formatFcfa, whatsappLink } from "@/lib/domain";

export const Route = createFileRoute("/dettes")({
  head: () => ({
    meta: [
      { title: "Dettes clients — COLEY RELAIS FLOW" },
      { name: "description", content: "Relancez et suivez les ventes à crédit non réglées." },
      { property: "og:title", content: "Dettes clients — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Relancez et suivez les ventes à crédit non réglées." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Dettes Clients">
      <DebtsScreen />
    </AppShell>
  ),
});

function DebtsScreen() {
  const debts = useDebts();
  const list = debts.data ?? [];
  const total = list.reduce((sum, debt) => sum + amountDue(debt), 0);

  return (
    <LoadState
      isPending={debts.isPending}
      isError={debts.isError}
      onRetry={() => void debts.refetch()}
    >
      <div className="rounded-2xl bg-primary p-4 text-primary-foreground shadow-card">
        <p className="text-sm opacity-85">Argent en attente chez les clients</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatFcfa(total)}</p>
        <p className="mt-0.5 text-sm opacity-85">
          {list.length} dette{list.length > 1 ? "s" : ""} ·{" "}
          {list.filter((d) => d.customer_whatsapp !== "").length} client
          {list.filter((d) => d.customer_whatsapp !== "").length > 1 ? "s" : ""} joignable
          {list.filter((d) => d.customer_whatsapp !== "").length > 1 ? "s" : ""} sur WhatsApp
        </p>
      </div>
      {list.length === 0 ? (
        <Empty
          title="Aucune dette en cours"
          text="Les ventes payées à crédit apparaissent ici jusqu'à ce que le client règle."
        />
      ) : (
        <div className="space-y-3">
          {list.map((debt) => (
            <DebtRow key={debt.id} debt={debt} />
          ))}
        </div>
      )}
    </LoadState>
  );
}

function DebtRow({
  debt,
}: {
  debt: {
    id: string;
    customer_name: string;
    customer_whatsapp: string;
    item: string;
    quantity: number;
    total_amount: number;
    delivery_fee: number;
    created_at: string;
  };
}) {
  const user = useCurrentUser();
  const settings = useSettings();
  const settle = useSettleDebt();
  const message = buildDebtMessage(debt, settings.data?.shop_name ?? "");
  const link =
    debt.customer_whatsapp !== ""
      ? whatsappLink(debt.customer_whatsapp, settings.data?.dial_code ?? "237", message)
      : null;
  const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(
    new Date(debt.created_at),
  );

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{debt.customer_name}</p>
          <p className="truncate text-sm text-muted-foreground">
            {debt.quantity} × {debt.item} · {date}
          </p>
          {debt.customer_whatsapp !== "" ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{debt.customer_whatsapp}</p>
          ) : null}
        </div>
        <p className="shrink-0 text-lg font-extrabold text-destructive">
          {formatFcfa(amountDue(debt))}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {link !== null ? (
          <Button asChild variant="whatsapp" className="w-full">
            <a href={link} target="_blank" rel="noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          </Button>
        ) : (
          <span className="inline-flex items-center justify-center rounded-xl bg-muted px-4 text-sm text-muted-foreground">
            Pas de numéro
          </span>
        )}
        <Button
          variant="outline"
          className="w-full"
          disabled={settle.isPending}
          onClick={() =>
            settle.mutate(debt.id, {
              onSuccess: () =>
                toast.success(
                  `Dette de ${debt.customer_name} réglée — ${formatFcfa(amountDue(debt))} dans la caisse.`,
                ),
              onError: () => toast.error("Impossible de marquer cette dette comme réglée."),
            })
          }
        >
          <Check /> Reçue
        </Button>
      </div>
    </Card>
  );
}
