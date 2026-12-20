import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell, useCurrentUser, useSubscription } from "@/components/AppShell";
import { Card, Field, fieldClass, NativeSelect } from "@/components/bits";
import { SecuritySection } from "@/components/Security";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable-client";
import { daysLeftLabel, statusLabel } from "@/lib/subscription";
import { useDeleteRelay, useRelays, useSaveRelay, useSaveSettings, useSettings } from "@/lib/data";

export const Route = createFileRoute("/reglages")({
  head: () => ({
    meta: [
      { title: "Réglages — COLEY RELAIS FLOW" },
      { name: "description", content: "Votre boutique, vos livreurs, vos points relais et votre compte." },
      { property: "og:title", content: "Réglages — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Votre boutique, vos livreurs, vos points relais et votre compte." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Réglages">
      <SettingsPage />
    </AppShell>
  ),
});

function SettingsPage() {
  const user = useCurrentUser();
  const plan = useSubscription();
  const settings = useSettings();
  const saveSettings = useSaveSettings();
  const relays = useRelays();
  const addRelay = useSaveRelay();
  const removeRelay = useDeleteRelay();
  const [shop, setShop] = useState("");
  const [dial, setDial] = useState("237");
  const [myPhone, setMyPhone] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("livreur");
  const [phone, setPhone] = useState("");
  const failed = () => toast.error("Enregistrement impossible. Réessayez.");

  useEffect(() => {
    if (settings.data) {
      setShop(settings.data.shop_name);
      setDial(settings.data.dial_code);
      setMyPhone(settings.data.phone);
    }
  }, [settings.data]);

  const submitShop = (event: FormEvent) => {
    event.preventDefault();
    saveSettings.mutate(
      { user_id: user.id, shop_name: shop.trim(), dial_code: dial.replace(/\D/g, "") || "237", phone: myPhone.trim() },
      { onSuccess: () => toast.success("Réglages enregistrés"), onError: failed },
    );
  };

  const submitRelay = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    addRelay.mutate(
      { name: name.trim(), kind, phone: phone.trim() },
      {
        onSuccess: () => {
          toast.success("Ajouté");
          setName("");
          setPhone("");
        },
        onError: failed,
      },
    );
  };

  return (
    <>
      <form onSubmit={submitShop} className="space-y-3">
        <h2 className="text-base font-bold">Ma boutique</h2>
        <Field label="Nom de la boutique" htmlFor="shop" hint="Il signe vos messages WhatsApp.">
          <Input id="shop" className={fieldClass} value={shop} onChange={(e) => setShop(e.target.value)} />
        </Field>
        <Field label="Mon numéro de téléphone" htmlFor="my-phone">
          <Input id="my-phone" className={fieldClass} type="tel" value={myPhone} onChange={(e) => setMyPhone(e.target.value)} />
        </Field>
        <Field label="Indicatif du pays" htmlFor="dial" hint="237 pour le Cameroun, 225 pour la Côte d'Ivoire…">
          <Input id="dial" className={fieldClass} inputMode="numeric" value={dial} onChange={(e) => setDial(e.target.value)} />
        </Field>
        <Button type="submit" size="touch" className="w-full" disabled={saveSettings.isPending}>
          Enregistrer
        </Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-base font-bold">Livreurs et points relais</h2>
        {(relays.data ?? []).map((relay) => (
          <Card key={relay.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="truncate font-bold">{relay.name}</p>
              <p className="truncate text-sm text-muted-foreground">
                {relay.kind === "point_relais" ? "Point relais" : "Livreur"}
                {relay.phone ? " · " + relay.phone : ""}
              </p>
            </div>
            <button
              type="button"
              aria-label={"Supprimer " + relay.name}
              className="flex size-12 items-center justify-center rounded-xl border border-input text-destructive"
              onClick={() => {
                if (window.confirm("Supprimer « " + relay.name + " » ?")) {
                  removeRelay.mutate(relay.id, { onError: failed });
                }
              }}
            >
              <Trash2 className="size-5" />
            </button>
          </Card>
        ))}
        <form onSubmit={submitRelay} className="space-y-3 rounded-2xl bg-secondary p-4">
          <Field label="Nom" htmlFor="r-name">
            <Input id="r-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Type" htmlFor="r-kind">
              <NativeSelect id="r-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="livreur">Livreur</option>
                <option value="point_relais">Point relais</option>
              </NativeSelect>
            </Field>
            <Field label="Téléphone" htmlFor="r-phone">
              <Input id="r-phone" className={fieldClass} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" size="touch" variant="outline" className="w-full" disabled={addRelay.isPending}>
            Ajouter
          </Button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold">Mon abonnement</h2>
        {plan.isAdmin ? (
          <p className="text-sm text-muted-foreground">Compte administrateur</p>
        ) : (
          <div className="rounded-2xl bg-accent p-4 text-accent-foreground">
            <p className="text-lg font-extrabold">{daysLeftLabel(plan)}</p>
            <p className="mt-1 text-sm">{statusLabel(plan)}</p>
          </div>
        )}
        {plan.isAdmin ? null : (
          <Button asChild size="touch" variant="outline" className="w-full">
            <Link to="/abonnement">S'abonner ou renouveler</Link>
          </Button>
        )}
      </section>

      <SecuritySection userId={user.id} name={user.name} hasLock={plan.hasLock} />

      <section className="space-y-3">
        <h2 className="text-base font-bold">Mon compte</h2>
        <p className="truncate text-sm text-muted-foreground">Connecté : {user.name}</p>
        <Button
          size="touch"
          variant="outline"
          className="w-full"
          onClick={() => {
            const { error } = lovable.auth.openAccount({ locale: "fr" });
            if (error) toast.error("La page du compte n'est pas disponible.");
          }}
        >
          Gérer mon compte
        </Button>
        <Button
          size="touch"
          variant="outline"
          className="w-full text-destructive"
          onClick={() => {
            void lovable.auth.signOut({ callbackURL: "/" }).then((result) => {
              if (result?.error) toast.error("La déconnexion n'a pas abouti.");
            });
          }}
        >
          Se déconnecter
        </Button>
      </section>

      {plan.isAdmin ? (
        <Button asChild size="touch" className="w-full">
          <Link to="/administration">
            <Lock /> Espace Administrateur
          </Link>
        </Button>
      ) : null}
    </>
  );
}
