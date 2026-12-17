import { MessageCircle } from "lucide-react";

import { Card } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { formatFcfa } from "@/lib/domain";
import { DEPOSIT_NUMBERS, MONTHLY_PRICE, proofLink } from "@/lib/subscription";

/** Tarif, numéros de dépôt et envoi de la preuve de paiement. */
export function SubscribePanel({ code, name }: { code: string; name: string }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-card">
        <p className="text-sm opacity-85">Abonnement mensuel</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatFcfa(MONTHLY_PRICE)}</p>
        <p className="mt-1 text-sm opacity-85">par mois, pour 30 jours d'accès complet</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-bold">1. Faites un dépôt direct</h2>
        {DEPOSIT_NUMBERS.map((deposit) => (
          <Card key={deposit.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="truncate font-semibold">{deposit.label}</span>
            <a href={"tel:" + deposit.number.replace(/\s/g, "")} className="shrink-0 text-xl font-extrabold tracking-tight text-primary">
              {deposit.number}
            </a>
          </Card>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">2. Envoyez la preuve</h2>
        <Card>
          <p className="text-sm text-muted-foreground">Votre identifiant commerçant</p>
          <p className="mt-1 text-xl font-extrabold tracking-wide">{code}</p>
        </Card>
        <Button asChild size="touch" variant="highlight" className="h-auto min-h-14 w-full whitespace-normal py-3 text-center">
          <a href={proofLink(code, name)} target="_blank" rel="noreferrer">
            <MessageCircle /> J'ai payé - Envoyer la preuve sur WhatsApp
          </a>
        </Button>
        <p className="text-sm text-muted-foreground">
          Votre compte est débloqué dès que le paiement est vérifié.
        </p>
      </section>
    </div>
  );
}
