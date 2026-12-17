import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell, useSubscription } from "@/components/AppShell";
import { Card, Empty, Field, fieldClass } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { statusLabel } from "@/lib/subscription";
import { adminActivateSubscription, adminListMerchants } from "@/lib/subscription.functions";

export const Route = createFileRoute("/administration")({
  head: () => ({
    meta: [
      { title: "Administration — COLEY RELAIS FLOW" },
      { name: "description", content: "Liste des commerçants et activation des abonnements." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Administration — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Liste des commerçants et activation des abonnements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Administration">
      <AdminPage />
    </AppShell>
  ),
});

type ListResult = Awaited<ReturnType<typeof adminListMerchants>>;
type Merchant = Extract<ListResult, { ok: true }>["merchants"][number];

const REASONS = {
  pin: "Code PIN incorrect.",
  forbidden: "Cet écran est réservé à l'administrateur.",
  not_configured: "Le code PIN n'est pas encore défini.",
} as const;

function AdminPage() {
  const plan = useSubscription();
  const listFn = useServerFn(adminListMerchants);
  const activateFn = useServerFn(adminActivateSubscription);
  const [pin, setPin] = useState("");
  const [merchants, setMerchants] = useState<Merchant[] | null>(null);
  const [search, setSearch] = useState("");

  const load = useMutation({
    mutationFn: () => listFn({ data: { pin } }),
    onSuccess: (result) => {
      if (result.ok) setMerchants(result.merchants);
      else {
        setMerchants(null);
        toast.error(REASONS[result.reason]);
      }
    },
    onError: () => toast.error("Chargement impossible. Réessayez."),
  });

  const activate = useMutation({
    mutationFn: (userId: string) => activateFn({ data: { pin, userId } }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(REASONS[result.reason]);
        return;
      }
      toast.success("Abonnement activé pour 30 jours");
      load.mutate();
    },
    onError: () => toast.error("Activation impossible. Réessayez."),
  });

  if (!plan.isAdmin) {
    return <Empty title="Accès réservé" text="Cet écran est réservé à l'administrateur." />;
  }

  if (merchants === null) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (pin !== "") load.mutate();
    };
    return (
      <form onSubmit={submit} className="space-y-3">
        <Field label="Code PIN" htmlFor="pin" hint="Saisissez votre code pour voir les commerçants.">
          <Input
            id="pin"
            className={fieldClass}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" size="touch" className="w-full" disabled={load.isPending}>
          Ouvrir
        </Button>
      </form>
    );
  }

  const needle = search.trim().toLowerCase();
  const shown = merchants.filter(
    (m) => needle === "" || [m.code, m.name, m.email].some((v) => v.toLowerCase().includes(needle)),
  );

  return (
    <>
      <Field label="Rechercher" htmlFor="search" hint="Identifiant, nom ou e-mail">
        <Input id="search" className={fieldClass} value={search} onChange={(e) => setSearch(e.target.value)} />
      </Field>
      <p className="text-sm text-muted-foreground">
        {shown.length} commerçant{shown.length > 1 ? "s" : ""}
      </p>
      {shown.length === 0 ? (
        <Empty title="Aucun commerçant" text="Aucun compte ne correspond à cette recherche." />
      ) : (
        shown.map((merchant) => (
          <Card key={merchant.userId} className="space-y-3">
            <div className="min-w-0">
              <p className="truncate font-bold">{merchant.name || merchant.email || "Sans nom"}</p>
              <p className="truncate text-sm text-muted-foreground">{merchant.email}</p>
              <p className="mt-1 text-sm font-semibold tracking-wide">{merchant.code}</p>
              <p
                className={
                  merchant.status.active
                    ? "mt-1 text-sm font-semibold text-primary"
                    : "mt-1 text-sm font-semibold text-destructive"
                }
              >
                {statusLabel(merchant.status)}
              </p>
            </div>
            <Button
              size="touch"
              className="w-full"
              disabled={activate.isPending}
              onClick={() => {
                if (window.confirm("Activer 30 jours pour " + (merchant.name || merchant.code) + " ?")) {
                  activate.mutate(merchant.userId);
                }
              }}
            >
              Activer l'abonnement (30 jours)
            </Button>
          </Card>
        ))
      )}
    </>
  );
}
