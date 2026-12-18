import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell, useSubscription } from "@/components/AppShell";
import { Card, Empty, Field, fieldClass } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, isValidPin, stateLabel, statusLabel } from "@/lib/subscription";
import {
  adminActivateSubscription,
  adminChangePin,
  adminListMerchants,
  adminSuspendSubscription,
} from "@/lib/subscription.functions";

export const Route = createFileRoute("/administration")({
  head: () => ({
    meta: [
      { title: "Espace Administrateur — COLEY RELAIS FLOW" },
      { name: "description", content: "Liste des commerçants et activation des abonnements." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Espace Administrateur — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Liste des commerçants et activation des abonnements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Espace Administrateur">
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

const STATE_STYLES = {
  essai: "bg-accent text-accent-foreground",
  abonne: "bg-success/15 text-success",
  expire: "bg-destructive/10 text-destructive",
} as const;

function ChangePin({ pin, onChanged }: { pin: string; onChanged: (pin: string) => void }) {
  const changeFn = useServerFn(adminChangePin);
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const change = useMutation({
    mutationFn: (newPin: string) => changeFn({ data: { pin, newPin } }),
    onSuccess: (result, newPin) => {
      if (!result.ok) {
        toast.error(REASONS[result.reason]);
        return;
      }
      onChanged(newPin);
      setNext("");
      setAgain("");
      toast.success("Code PIN changé");
    },
    onError: () => toast.error("Changement impossible. Réessayez."),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidPin(next)) {
      toast.error("Le code doit contenir de 4 à 8 chiffres.");
      return;
    }
    if (next !== again) {
      toast.error("Les deux codes ne sont pas identiques.");
      return;
    }
    change.mutate(next);
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl bg-secondary p-4">
      <h2 className="text-base font-bold">Changer mon code PIN</h2>
      <Field label="Nouveau code PIN" htmlFor="new-pin" hint="De 4 à 8 chiffres">
        <Input
          id="new-pin"
          className={fieldClass}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
        />
      </Field>
      <Field label="Répéter le nouveau code" htmlFor="new-pin-again">
        <Input
          id="new-pin-again"
          className={fieldClass}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          required
        />
      </Field>
      <Button type="submit" size="touch" variant="outline" className="w-full" disabled={change.isPending}>
        Changer le code PIN
      </Button>
    </form>
  );
}

function AdminPage() {
  const plan = useSubscription();
  const listFn = useServerFn(adminListMerchants);
  const activateFn = useServerFn(adminActivateSubscription);
  const suspendFn = useServerFn(adminSuspendSubscription);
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

  const act = useMutation({
    mutationFn: (input: { userId: string; action: "activate" | "suspend" }) =>
      input.action === "activate"
        ? activateFn({ data: { pin, userId: input.userId } })
        : suspendFn({ data: { pin, userId: input.userId } }),
    onSuccess: (result, input) => {
      if (!result.ok) {
        toast.error(REASONS[result.reason]);
        return;
      }
      toast.success(input.action === "activate" ? "Abonnement activé pour 30 jours" : "Compte suspendu");
      load.mutate();
    },
    onError: () => toast.error("Action impossible. Réessayez."),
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
    (m) => needle === "" || [m.code, m.name, m.email, m.phone].some((v) => v.toLowerCase().includes(needle)),
  );

  return (
    <>
      <Field label="Rechercher" htmlFor="search" hint="Nom, téléphone, e-mail ou identifiant">
        <Input id="search" className={fieldClass} value={search} onChange={(e) => setSearch(e.target.value)} />
      </Field>
      <p className="text-sm text-muted-foreground">
        {shown.length} commerçant{shown.length > 1 ? "s" : ""}
      </p>
      {shown.length === 0 ? (
        <Empty title="Aucun commerçant" text="Aucun compte ne correspond à cette recherche." />
      ) : (
        shown.map((merchant) => {
          const label = merchant.name || merchant.email || merchant.code;
          return (
            <Card key={merchant.userId} className="space-y-3">
              <div className="min-w-0">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="truncate font-bold">{merchant.name || merchant.email || "Sans nom"}</p>
                  <span
                    className={
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold " + STATE_STYLES[merchant.status.state]
                    }
                  >
                    {stateLabel(merchant.status.state)}
                  </span>
                </div>
                <p className="truncate text-sm text-muted-foreground">{merchant.email}</p>
                <p className="mt-1 text-sm">Téléphone : {merchant.phone || "non renseigné"}</p>
                <p className="text-sm">Inscrit le {formatDate(merchant.createdAt)}</p>
                <p className="text-sm font-semibold tracking-wide">{merchant.code}</p>
                <p className="mt-1 text-sm text-muted-foreground">{statusLabel(merchant.status)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="touch"
                  className="w-full bg-success px-2 text-white hover:bg-success/90"
                  disabled={act.isPending}
                  onClick={() => {
                    if (window.confirm("Activer 30 jours pour " + label + " ?")) {
                      act.mutate({ userId: merchant.userId, action: "activate" });
                    }
                  }}
                >
                  Activer 30 jours
                </Button>
                <Button
                  size="touch"
                  variant="destructive"
                  className="w-full px-2"
                  disabled={act.isPending}
                  onClick={() => {
                    if (window.confirm("Suspendre le compte de " + label + " ?")) {
                      act.mutate({ userId: merchant.userId, action: "suspend" });
                    }
                  }}
                >
                  Suspendre
                </Button>
              </div>
            </Card>
          );
        })
      )}
      <ChangePin pin={pin} onChanged={setPin} />
    </>
  );
}
