import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Card, Field, fieldClass } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatFcfa } from "@/lib/domain";
import {
  cleanTransactionRef,
  isValidTransactionRef,
  MONTHLY_PRICE,
  OPERATORS,
  proofLink,
  ussdLink,
  type Operator,
} from "@/lib/subscription";
import { submitPayment } from "@/lib/subscription.functions";
import { cn } from "@/lib/utils";

const OPERATOR_KEYS: readonly Operator[] = ["om", "momo"];

/** Tarif, choix de l'opérateur, paiement et envoi de l'ID de transaction. */
export function SubscribePanel({ code, name }: { code: string; name: string }) {
  const queryClient = useQueryClient();
  const submitFn = useServerFn(submitPayment);
  const [operator, setOperator] = useState<Operator>("om");
  const [ref, setRef] = useState("");
  const chosen = OPERATORS[operator];
  const cleanRef = cleanTransactionRef(ref);

  const send = useMutation({
    mutationFn: () => submitFn({ data: { operator, transactionRef: cleanRef } }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error("Cet ID de transaction a déjà été envoyé.");
        return;
      }
      setRef("");
      if (result.activated) {
        toast.success("Abonnement activé pour 30 jours. Merci !");
        void queryClient.invalidateQueries({ queryKey: ["subscription"] });
      } else {
        toast.success("Paiement envoyé. Votre compte est activé dès que le paiement est vérifié.");
      }
    },
    onError: () => toast.error("Envoi impossible. Réessayez."),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidTransactionRef(cleanRef)) {
      toast.error("Saisissez l'ID de transaction reçu par SMS.");
      return;
    }
    send.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-card">
        <p className="text-sm opacity-85">Abonnement mensuel</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatFcfa(MONTHLY_PRICE)}</p>
        <p className="mt-1 text-sm opacity-85">par mois, pour 30 jours d'accès complet</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-bold">1. Choisissez votre opérateur</h2>
        <div className="grid grid-cols-2 gap-2">
          {OPERATOR_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={operator === key}
              onClick={() => setOperator(key)}
              className={cn(
                "h-14 rounded-xl border border-input bg-card px-2 text-base font-bold",
                operator === key && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {OPERATORS[key].label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">2. Envoyez {formatFcfa(MONTHLY_PRICE)}</h2>
        <Card className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <span className="truncate font-semibold">Numéro {chosen.label}</span>
          <span className="shrink-0 text-xl font-extrabold tracking-tight text-primary">{chosen.number}</span>
        </Card>
        <Button asChild size="touch" variant="highlight" className="w-full">
          <a href={ussdLink(operator)}>
            <Phone /> Payer maintenant
          </a>
        </Button>
        <p className="text-sm text-muted-foreground">
          Votre téléphone ouvre le menu {chosen.label} ({chosen.ussd}). Faites un dépôt de{" "}
          {formatFcfa(MONTHLY_PRICE)} au {chosen.number}.
        </p>
      </section>

      <form onSubmit={submit} className="space-y-2">
        <h2 className="text-base font-bold">3. Confirmez votre paiement</h2>
        <Field label="ID de transaction" htmlFor="transaction" hint="Il se trouve dans le SMS de confirmation.">
          <Input
            id="transaction"
            className={fieldClass}
            autoComplete="off"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
          />
        </Field>
        <Button type="submit" size="touch" className="w-full" disabled={send.isPending}>
          {send.isPending ? "Envoi…" : "J'ai payé - Envoyer l'ID de transaction"}
        </Button>
        <Button asChild size="touch" variant="outline" className="h-auto min-h-14 w-full whitespace-normal py-3 text-center">
          <a href={proofLink(code, name, { operator, transactionRef: cleanRef })} target="_blank" rel="noreferrer">
            <MessageCircle /> J'ai payé - Envoyer la preuve sur WhatsApp
          </a>
        </Button>
        <p className="text-sm text-muted-foreground">Votre identifiant commerçant : <strong>{code}</strong></p>
      </form>
    </div>
  );
}
