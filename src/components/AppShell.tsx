import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Boxes,
  ClipboardList,
  Home,
  MessageCircle,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Field, fieldClass, LoadState } from "@/components/bits";
import { Logo } from "@/components/Logo";
import { isUnlocked, LockScreen, markUnlocked } from "@/components/Security";
import { SubscribePanel } from "@/components/Subscribe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import { useSaveSettings, useSettings } from "@/lib/data";
import {
  endLocalSession,
  getLocalSession,
  signInLocal,
  signUpLocal,
  startDemoSession,
} from "@/lib/local-auth";
import { renewalReminder } from "@/lib/subscription";
import { getMySubscription } from "@/lib/subscription.functions";

export interface CurrentUser {
  id: string;
  name: string;
}

const UserContext = createContext<CurrentUser | null>(null);

export function useCurrentUser(): CurrentUser {
  const user = useContext(UserContext);
  if (!user) throw new Error("useCurrentUser doit être utilisé dans un écran connecté");
  return user;
}

export type Subscription = Awaited<ReturnType<typeof getMySubscription>>;
const SubscriptionContext = createContext<Subscription | null>(null);

export function useSubscription(): Subscription {
  const subscription = useContext(SubscriptionContext);
  if (!subscription) throw new Error("useSubscription doit être utilisé dans un écran connecté");
  return subscription;
}

function signOut() {
  endLocalSession();
  void supabase.auth
    .signOut()
    .catch(() => undefined)
    .then(() => {
      queryClientLocalClear();
      window.location.href = "/";
    });
}

function queryClientLocalClear() {
  window.dispatchEvent(new Event("crf-auth-changed"));
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Logo className="size-14 animate-pulse" />
    </div>
  );
}

export interface AuthError {
  code: string;
  description: string | null;
}

function SignInScreen({ authError }: { authError: AuthError | null }) {
  const [panel, setPanel] = useState<"buttons" | "signup" | "signin">("buttons");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-5 pb-8 pt-12">
      <div>
        <Logo className="size-16" />
        <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight">
          COLEY RELAIS FLOW
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Vos ventes, votre stock et votre argent, suivis depuis votre téléphone.
        </p>
        {authError ? (
          <div
            role="alert"
            className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {authError.code === "access_denied"
              ? "Ce compte n'a pas accès à l'application."
              : "La connexion n'a pas abouti."}
            {authError.description ? ` ${authError.description}` : ""} Réessayez ci-dessous.
          </div>
        ) : null}
      </div>
      <div className="mt-10 space-y-3">
        {panel === "buttons" ? (
          <>
            <Button
              size="touch"
              variant="highlight"
              className="h-auto min-h-14 w-full whitespace-normal py-3"
              onClick={() => setPanel("signup")}
            >
              Créer un compte (E-mail ou Téléphone)
            </Button>
            <Button size="touch" variant="outline" className="w-full" onClick={() => setPanel("signin")}>
              Se connecter
            </Button>
            <Button
              size="touch"
              variant="secondary"
              className="w-full"
              onClick={() => {
                startDemoSession();
                window.location.href = "/";
              }}
            >
              Mode Démo
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Le Mode Démo ouvre l'application avec des données d'exemple, sans compte.
            </p>
          </>
        ) : panel === "signup" ? (
          <SignUpForm onBack={() => setPanel("buttons")} />
        ) : (
          <SignInForm onBack={() => setPanel("buttons")} />
        )}
      </div>
    </main>
  );
}

/** Message d'erreur réel de Supabase Auth, traduit quand Supabase le nomme en clair. */
function authErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message !== "") {
    const message = error.message;
    if (/invalid login credentials/i.test(message)) return "E-mail/téléphone ou mot de passe incorrect.";
    if (/already registered|already exists/i.test(message))
      return "Un compte existe déjà avec cet identifiant. Connectez-vous.";
    if (/email not confirmed/i.test(message))
      return "Ce compte attend une confirmation d'e-mail. Utilisez le Mode Démo ou recréez le compte.";
    if (/password/i.test(message) && /short|weak|at least/i.test(message))
      return "Le mot de passe est trop court ou trop faible (6 caractères minimum).";
    if (/rate limit/i.test(message)) return "Trop d'essais. Attendez un instant avant de réessayer.";
    if (/failed to fetch|network|load failed/i.test(message))
      return "Connexion au serveur impossible. Vérifiez votre internet.";
    return message;
  }
  return "L'authentification n'a pas abouti. Réessayez.";
}

function SignUpForm({ onBack }: { onBack: () => void }) {
  const [shop, setShop] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const isEmail = identifier.includes("@");
      const { data, error: supabaseError } = await supabase.auth.signUp({
        email: isEmail ? identifier.trim() : undefined,
        phone: isEmail ? undefined : identifier.trim(),
        password,
        options: { data: { name: shop.trim() } },
      });
      if (supabaseError !== null) throw supabaseError;
      if (data.user !== null && data.session === null) {
        toast.success(
          "Compte créé. Confirmez votre e-mail ou utilisez le Mode Démo en attendant.",
        );
        onBack();
        return;
      }
      toast.success("Compte créé. Bienvenue !");
      window.location.href = "/";
    } catch (supabaseError) {
      const fallback = signUpLocal(shop, identifier, password);
      if (fallback.ok) {
        toast.success("Compte créé sur ce téléphone (mode hors ligne).");
        window.location.href = "/";
        return;
      }
      setError(authErrorMessage(supabaseError));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Créer un compte">
      <Field label="Nom de votre boutique" htmlFor="su-shop">
        <Input
          id="su-shop"
          className={fieldClass}
          value={shop}
          onChange={(e) => setShop(e.target.value)}
          autoComplete="off"
          required
        />
      </Field>
      <Field label="E-mail ou téléphone (+237)" htmlFor="su-id" hint="Ex. chezpaul@mail.com ou 677123456">
        <Input
          id="su-id"
          className={fieldClass}
          inputMode="email"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="off"
          required
        />
      </Field>
      <Field label="Mot de passe" htmlFor="su-pass" hint="6 caractères minimum">
        <Input
          id="su-pass"
          className={fieldClass}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
      </Field>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="touch" variant="highlight" className="w-full" disabled={pending}>
        {pending ? "Création…" : "Créer mon compte"}
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={onBack}>
        Retour
      </Button>
    </form>
  );
}

function SignInForm({ onBack }: { onBack: () => void }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const isEmail = identifier.includes("@");
      const { error: supabaseError } = await supabase.auth.signInWithPassword({
        email: isEmail ? identifier.trim() : undefined,
        phone: isEmail ? undefined : identifier.trim(),
        password,
      });
      if (supabaseError !== null) throw supabaseError;
      window.location.href = "/";
    } catch (supabaseError) {
      const fallback = signInLocal(identifier, password);
      if (fallback.ok) {
        toast.success("Connecté sur ce téléphone (mode hors ligne).");
        window.location.href = "/";
        return;
      }
      setError(authErrorMessage(supabaseError));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Se connecter">
      <Field label="E-mail ou téléphone (+237)" htmlFor="si-id">
        <Input
          id="si-id"
          className={fieldClass}
          inputMode="email"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="off"
          required
        />
      </Field>
      <Field label="Mot de passe" htmlFor="si-pass">
        <Input
          id="si-pass"
          className={fieldClass}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </Field>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="touch" className="w-full" disabled={pending}>
        {pending ? "Connexion…" : "Se connecter"}
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={onBack}>
        Retour
      </Button>
    </form>
  );
}

/** Première visite : le commerçant donne le nom de sa boutique et son téléphone. */
function Welcome({ userId }: { userId: string }) {
  const save = useSaveSettings();
  const [shop, setShop] = useState("");
  const [phone, setPhone] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (shop.trim() === "") return;
    save.mutate(
      { user_id: userId, shop_name: shop.trim(), dial_code: "237", phone: phone.trim() },
      {
        onSuccess: () => toast.success("Bienvenue ! Votre essai gratuit de 7 jours a démarré."),
        onError: () => toast.error("Enregistrement impossible. Réessayez."),
      },
    );
  };
  return (
    <main className="mx-auto min-h-dvh max-w-md space-y-5 px-5 pb-10 pt-10">
      <Logo className="size-16" />
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Bienvenue !</h1>
        <p className="mt-1 text-muted-foreground">
          Encore deux informations et votre essai gratuit de 7 jours commence.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom de votre boutique" htmlFor="w-shop">
          <Input
            id="w-shop"
            className={fieldClass}
            placeholder="Boutique Chez Paul"
            value={shop}
            onChange={(e) => setShop(e.target.value)}
            required
          />
        </Field>
        <Field label="Votre numéro de téléphone" htmlFor="w-phone">
          <Input
            id="w-phone"
            className={fieldClass}
            type="tel"
            inputMode="tel"
            placeholder="6 77 12 34 56"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Button type="submit" size="touch" variant="highlight" className="w-full" disabled={save.isPending}>
          Commencer
        </Button>
      </form>
    </main>
  );
}

/** Demande le nom de la boutique à la première visite, puis affiche l'écran. */
function FirstVisitGate({ userId, children }: { userId: string; children: ReactNode }) {
  const settings = useSettings();
  if (settings.isPending) return <Splash />;
  if (settings.data === null) return <Welcome userId={userId} />;
  return <>{children}</>;
}

const TABS = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/commandes", label: "Commandes", icon: ClipboardList },
  { to: "/comptes", label: "Comptes", icon: Wallet },
  { to: "/stock", label: "Stock", icon: Boxes },
] as const;

function TabLink({ tab }: { tab: (typeof TABS)[number] }) {
  const Icon = tab.icon;
  return (
    <Link
      to={tab.to}
      activeOptions={{ exact: tab.to === "/", includeSearch: false }}
      className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground data-[status=active]:font-bold data-[status=active]:text-primary"
    >
      <Icon className="size-6" />
      {tab.label}
    </Link>
  );
}

export function AppShell({
  title,
  back = false,
  authError = null,
  children,
}: {
  title: string;
  back?: boolean;
  authError?: AuthError | null;
  children: ReactNode;
}) {
  const lovableSession = lovable.auth.useSession();
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [localTick, setLocalTick] = useState(0);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const refresh = () => setLocalTick((t) => t + 1);
    window.addEventListener("crf-auth-changed", refresh);
    return () => window.removeEventListener("crf-auth-changed", refresh);
  }, []);
  const localUser = localTick >= 0 ? getLocalSession() : null;
  const session = localUser !== null ? null : lovableSession.data;
  const isPending = localUser === null && lovableSession.isPending;
  const userId = localUser !== null ? localUser.id : (session?.user.id ?? null);
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  useEffect(() => {
    setUnlocked(userId === null ? null : isUnlocked(userId));
  }, [userId]);
  useEffect(() => {
    if (!isPending && userId === null) queryClient.clear();
  }, [isPending, userId, queryClient]);
  const fetchSubscription = useServerFn(getMySubscription);
  const subscription = useQuery({
    queryKey: ["subscription", userId],
    queryFn: () => fetchSubscription(),
    enabled: userId !== null,
  });

  if (!session && localUser === null) {
    if (isPending) {
      return <Splash />;
    }
    return <SignInScreen authError={authError} />;
  }

  const user: CurrentUser = localUser !== null
    ? { id: localUser.id, name: localUser.name }
    : {
        id: session!.user.id,
        name: session!.user.name ?? session!.user.email ?? "Mon compte",
      };
  const [first, second, third, fourth] = TABS;

  if (subscription.isPending) return <Splash />;
  if (subscription.isError) {
    return (
      <main className="mx-auto max-w-md px-4 pt-12">
        <LoadState isPending={false} isError onRetry={() => void subscription.refetch()}>
          {null}
        </LoadState>
      </main>
    );
  }
  const plan = subscription.data;
  const reminder = renewalReminder(plan);

  if (plan.hasLock && unlocked !== true) {
    if (unlocked === null) return <Splash />;
    return (
      <LockScreen
        userId={user.id}
        code={plan.code}
        name={user.name}
        onUnlocked={() => {
          markUnlocked(user.id);
          setUnlocked(true);
        }}
      />
    );
  }

  if (!plan.active) {
    return (
      <main className="mx-auto min-h-dvh max-w-md space-y-4 px-4 pb-10 pt-8">
        <Logo className="size-12" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">S'abonner</h1>
          <p className="mt-1 text-muted-foreground">
            {plan.state === "expire" && plan.daysLeft === 0
              ? "Votre accès est terminé. Abonnez-vous pour retrouver vos commandes et vos comptes."
              : "Abonnez-vous pour continuer."}
          </p>
        </div>
        <SubscribePanel code={plan.code} name={user.name} />
        <Button size="touch" variant="outline" className="w-full" onClick={() => void subscription.refetch()}>
          J'ai été activé, actualiser
        </Button>
        <Button size="touch" variant="ghost" className="w-full text-destructive" onClick={signOut}>
          Se déconnecter
        </Button>
      </main>
    );
  }

  return (
    <UserContext.Provider value={user}>
      <SubscriptionContext.Provider value={plan}>
      <FirstVisitGate userId={user.id}>
      <div className="mx-auto min-h-dvh max-w-md pb-28">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-background/95 px-3">
          {back ? (
            <Link
              to="/commandes"
              aria-label="Retour aux commandes"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-accent"
            >
              <ArrowLeft className="size-6" />
            </Link>
          ) : null}
          <Logo className="size-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold uppercase tracking-wide text-primary">
              Coley Relais Flow
            </p>
            <h1 className="truncate text-lg font-bold leading-tight tracking-tight">{title}</h1>
          </div>
          <Link
            to="/reglages"
            aria-label="Réglages"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-accent"
          >
            <Settings className="size-6" />
          </Link>
        </header>
        {plan.state === "essai" && !plan.isAdmin ? (
          <Link
            to="/abonnement"
            className="block bg-accent px-4 py-2 text-center text-sm font-semibold text-accent-foreground"
          >
            Essai gratuit : il reste {plan.daysLeft} jour{plan.daysLeft > 1 ? "s" : ""} · S'abonner
          </Link>
        ) : null}
        {reminder !== null && !plan.isAdmin ? (
          <Link
            to="/abonnement"
            className="block bg-highlight px-4 py-2 text-center text-sm font-bold text-highlight-foreground"
          >
            {reminder}
          </Link>
        ) : null}
        <main className="space-y-4 px-4 pt-4">
          {mounted ? (
            children
          ) : (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-2xl bg-muted" />
              <div className="h-24 animate-pulse rounded-2xl bg-muted" />
            </div>
          )}
        </main>
        <nav
          aria-label="Menu principal"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-center">
            <TabLink tab={first} />
            <TabLink tab={second} />
            <div className="flex justify-center">
              <Link
                to="/commandes/nouvelle"
                aria-label="Nouvelle commande"
                className="-mt-7 flex size-16 items-center justify-center rounded-full bg-highlight text-highlight-foreground shadow-lg ring-4 ring-background"
              >
                <Plus className="size-8" strokeWidth={2.5} />
              </Link>
            </div>
            <TabLink tab={third} />
            <TabLink tab={fourth} />
          </div>
        </nav>
      </div>
      </FirstVisitGate>
      </SubscriptionContext.Provider>
    </UserContext.Provider>
  );
}
