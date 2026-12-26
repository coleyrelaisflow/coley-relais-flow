import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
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
  const clientCount = new Set(
    list.map((d) => d.customer_whatsapp.trim() || d.customer_name.trim().toLowerCase()),
  ).size;
  const whatsappCount = list.filter((d) => d.customer_whatsapp.trim() !== "").length;

  return (
    <LoadState
      isPending={debts.isPending}
      isError={debts.isError}
      onRetry={() => void debts.refetch()}
    >
      <div className="rounded-2xl bg-primary p-4 text-primary-foreground shadow-card">
        <p className="text-sm opacity-85">Montant total des dettes en cours</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatFcfa(total)}</p>
        <p className="mt-1 text-sm font-semibold">
          {clientCount} client{clientCount > 1 ? "s" : ""} endetté{clientCount > 1 ? "s" : ""} ·{" "}
          {list.length} dette{list.length > 1 ? "s" : ""}
        </p>
        <p className="mt-0.5 text-xs opacity-85">
          {whatsappCount} client{whatsappCount > 1 ? "s" : ""} joignable
          {whatsappCount > 1 ? "s" : ""} sur WhatsApp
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
  const [confirming, setConfirming] = useState(false);

  const due = amountDue(debt);
  const phone = debt.customer_whatsapp.trim();
  const telHref = phone !== "" ? `tel:${phone.replace(/\s+/g, "")}` : null;
  const message = buildDebtMessage(debt, settings.data?.shop_name ?? "");
  const link =
    phone !== ""
      ? whatsappLink(phone, settings.data?.dial_code ?? "237", message)
      : null;
  const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(
    new Date(debt.created_at),
  );

  const handleSettle = () => {
    settle.mutate(debt.id, {
      onSuccess: () => {
        setConfirming(false);
        toast.success(
          `Dette de ${debt.customer_name} soldée — ${formatFcfa(due)} enregistré dans les ventes du jour.`,
        );
      },
      onError: () => toast.error("Impossible de marquer cette dette comme réglée."),
    });
  };

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{debt.customer_name}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Motif : {debt.quantity} × {debt.item}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Date : {date}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {phone !== "" ? phone : "Pas de numéro de téléphone"}
          </p>
        </div>
        <p className="shrink-0 text-lg font-extrabold text-destructive">{formatFcfa(due)}</p>
      </div>

      {telHref !== null && link !== null ? (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={telHref}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Phone className="size-4" /> Appeler
          </a>
          <Button asChild variant="whatsapp" className="w-full">
            <a href={link} target="_blank" rel="noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          </Button>
        </div>
      ) : (
        <div className="rounded-xl bg-muted px-4 py-2.5 text-center text-sm text-muted-foreground">
          Pas de numéro de téléphone
        </div>
      )}

      {confirming ? (
        <div className="space-y-2 rounded-xl border border-primary/40 bg-secondary/60 p-3">
          <p className="text-sm font-semibold">
            Confirmer l'encaissement de {formatFcfa(due)} pour {debt.customer_name} ?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={settle.isPending}
              onClick={() => setConfirming(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={settle.isPending}
              onClick={handleSettle}
            >
              <Check /> {settle.isPending ? "Enregistrement…" : "Confirmer"}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="touch"
          className="w-full"
          disabled={settle.isPending}
          onClick={() => setConfirming(true)}
        >
          <Check /> Encaisser / Solder
        </Button>
      )}
    </Card>
  );
}
