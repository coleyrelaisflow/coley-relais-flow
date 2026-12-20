import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fingerprint, LockKeyhole } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, fieldClass } from "@/components/bits";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable-client";
import { biometricSupported, checkBiometric, enrollBiometric, forgetBiometric, hasBiometric } from "@/lib/biometric";
import { isValidPin, proofLink } from "@/lib/subscription";
import { removeMyLock, saveMyLock, verifyMyLock } from "@/lib/subscription.functions";

const UNLOCK_KEY = "crf-unlocked";

/** L'application reste déverrouillée jusqu'à la fermeture de l'onglet ou de l'application. */
export function isUnlocked(userId: string): boolean {
  return window.sessionStorage.getItem(UNLOCK_KEY) === userId;
}
export function markUnlocked(userId: string) {
  window.sessionStorage.setItem(UNLOCK_KEY, userId);
}

function PinInput({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <Input
      id={id}
      className={fieldClass + " text-center text-2xl tracking-[0.5em]"}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={8}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
    />
  );
}

export function LockScreen({ userId, code, name, onUnlocked }: { userId: string; code: string; name: string; onUnlocked: () => void }) {
  const verifyFn = useServerFn(verifyMyLock);
  const [pin, setPin] = useState("");
  const [bio, setBio] = useState(false);
  useEffect(() => setBio(hasBiometric(userId)), [userId]);
  const check = useMutation({
    mutationFn: () => verifyFn({ data: { pin } }),
    onSuccess: (result) => {
      if (result.ok) onUnlocked();
      else {
        setPin("");
        toast.error("Code PIN incorrect.");
      }
    },
    onError: () => toast.error("Vérification impossible. Vérifiez votre connexion."),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pin !== "") check.mutate();
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-10">
      <Logo className="mx-auto size-20" />
      <h1 className="text-center text-2xl font-extrabold tracking-tight">Application verrouillée</h1>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Votre code PIN" htmlFor="lock-pin">
          <PinInput id="lock-pin" value={pin} onChange={setPin} />
        </Field>
        <Button type="submit" size="touch" className="w-full" disabled={check.isPending}>
          <LockKeyhole /> Déverrouiller
        </Button>
      </form>
      {bio ? (
        <Button
          size="touch"
          variant="highlight"
          className="w-full"
          onClick={() => {
            checkBiometric(userId)
              .then((ok) => (ok ? onUnlocked() : toast.error("Empreinte non reconnue.")))
              .catch(() => toast.error("Empreinte non reconnue. Utilisez votre code PIN."));
          }}
        >
          <Fingerprint /> Utiliser mon empreinte
        </Button>
      ) : null}
      <p className="text-center text-sm text-muted-foreground">
        Code oublié ?{" "}
        <a
          className="font-semibold text-primary underline"
          href={proofLink(code, name).replace(/\?text=.*/, "?text=" + encodeURIComponent("Bonjour, j'ai oublié mon code PIN COLEY RELAIS FLOW.\nIdentifiant commerçant : " + code))}
          target="_blank"
          rel="noreferrer"
        >
          Écrivez-nous sur WhatsApp
        </a>
      </p>
      <Button
        size="touch"
        variant="ghost"
        className="w-full text-destructive"
        onClick={() => {
          void lovable.auth.signOut({ callbackURL: "/" }).then((result) => {
            if (result?.error) toast.error("La déconnexion n'a pas abouti.");
          });
        }}
      >
        Se déconnecter
      </Button>
    </main>
  );
}

/** Réglages : choisir, changer ou retirer le code PIN, et activer l'empreinte sur ce téléphone. */
export function SecuritySection({ userId, name, hasLock }: { userId: string; name: string; hasLock: boolean }) {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveMyLock);
  const removeFn = useServerFn(removeMyLock);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [bioReady, setBioReady] = useState(false);
  const [bioOn, setBioOn] = useState(false);
  useEffect(() => {
    setBioReady(biometricSupported());
    setBioOn(hasBiometric(userId));
  }, [userId]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["subscription"] });
  const wrong = () => toast.error("Le code PIN actuel est incorrect.");
  const failed = () => toast.error("Enregistrement impossible. Réessayez.");

  const save = useMutation({
    mutationFn: () => saveFn({ data: { currentPin: current, newPin: next } }),
    onSuccess: (result) => {
      if (!result.ok) {
        wrong();
        return;
      }
      markUnlocked(userId);
      setCurrent("");
      setNext("");
      toast.success(hasLock ? "Code PIN changé" : "Verrouillage activé");
      void refresh();
    },
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: () => removeFn({ data: { pin: current } }),
    onSuccess: (result) => {
      if (!result.ok) {
        wrong();
        return;
      }
      forgetBiometric(userId);
      setBioOn(false);
      setCurrent("");
      toast.success("Verrouillage retiré");
      void refresh();
    },
    onError: failed,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidPin(next)) {
      toast.error("Le code doit contenir de 4 à 8 chiffres.");
      return;
    }
    save.mutate();
  };

  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold">Sécurité</h2>
      <p className="text-sm text-muted-foreground">
        {hasLock
          ? "Un code PIN est demandé à chaque ouverture de l'application."
          : "Protégez l'application : un code PIN sera demandé à chaque ouverture."}
      </p>
      <form onSubmit={submit} className="space-y-3 rounded-2xl bg-secondary p-4">
        {hasLock ? (
          <Field label="Code PIN actuel" htmlFor="pin-current">
            <PinInput id="pin-current" value={current} onChange={setCurrent} />
          </Field>
        ) : null}
        <Field label={hasLock ? "Nouveau code PIN" : "Choisir un code PIN"} htmlFor="pin-next" hint="De 4 à 8 chiffres">
          <PinInput id="pin-next" value={next} onChange={setNext} />
        </Field>
        <Button type="submit" size="touch" className="w-full" disabled={save.isPending}>
          {hasLock ? "Changer mon code PIN" : "Activer le code PIN"}
        </Button>
        {hasLock ? (
          <Button
            type="button"
            size="touch"
            variant="outline"
            className="w-full text-destructive"
            disabled={remove.isPending}
            onClick={() => {
              if (current === "") toast.error("Saisissez d'abord votre code PIN actuel.");
              else remove.mutate();
            }}
          >
            Retirer le verrouillage
          </Button>
        ) : null}
      </form>
      {hasLock && bioReady ? (
        <Button
          size="touch"
          variant="outline"
          className="w-full"
          onClick={() => {
            if (bioOn) {
              forgetBiometric(userId);
              setBioOn(false);
              toast.success("Empreinte désactivée sur ce téléphone");
              return;
            }
            enrollBiometric(userId, name)
              .then(() => {
                setBioOn(true);
                toast.success("Empreinte activée sur ce téléphone");
              })
              .catch(() => toast.error("Ce téléphone n'a pas pu enregistrer l'empreinte."));
          }}
        >
          <Fingerprint /> {bioOn ? "Désactiver l'empreinte sur ce téléphone" : "Déverrouiller avec mon empreinte"}
        </Button>
      ) : null}
    </section>
  );
}
