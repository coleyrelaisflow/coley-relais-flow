import { createFileRoute } from "@tanstack/react-router";

import { AppShell, useCurrentUser, useSubscription } from "@/components/AppShell";
import { Card } from "@/components/bits";
import { SubscribePanel } from "@/components/Subscribe";
import { statusLabel } from "@/lib/subscription";

export const Route = createFileRoute("/abonnement")({
  head: () => ({
    meta: [
      { title: "S'abonner — COLEY RELAIS FLOW" },
      { name: "description", content: "Tarif mensuel, numéros de dépôt MTN MoMo et Orange Money, et envoi de la preuve de paiement." },
      { property: "og:title", content: "S'abonner — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Tarif mensuel, numéros de dépôt MTN MoMo et Orange Money, et envoi de la preuve de paiement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="S'abonner">
      <SubscribePage />
    </AppShell>
  ),
});

function SubscribePage() {
  const user = useCurrentUser();
  const plan = useSubscription();
  return (
    <>
      <Card>
        <p className="text-sm text-muted-foreground">Votre situation</p>
        <p className="mt-1 font-bold">{plan.isAdmin ? "Compte administrateur" : statusLabel(plan)}</p>
      </Card>
      <SubscribePanel code={plan.code} name={user.name} />
    </>
  );
}
