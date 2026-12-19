// Règles de l'abonnement (sans accès réseau) : essai gratuit, tarif, dépôt direct, preuve WhatsApp.
import { formatFcfa, normalizeWhatsapp } from "@/lib/domain";

export const TRIAL_DAYS = 7;
export const SUBSCRIPTION_DAYS = 30;
export const MONTHLY_PRICE = 5000;

/** Numéros du propriétaire pour le dépôt direct, et code à composer pour ouvrir le menu de l'opérateur. */
export const OPERATORS = {
  momo: { label: "MTN MoMo", number: "679 650 671", ussd: "*126#" },
  om: { label: "Orange Money", number: "697 977 182", ussd: "#150#" },
} as const;
export const DEPOSIT_NUMBERS = OPERATORS;

export type Operator = keyof typeof OPERATORS;

export function isOperator(value: string): value is Operator {
  return value === "momo" || value === "om";
}

/** Lien qui ouvre le clavier du téléphone sur le menu de l'opérateur. */
export function ussdLink(operator: Operator): string {
  return "tel:" + encodeURIComponent(OPERATORS[operator].ussd);
}

/** ID de transaction Mobile Money : lettres, chiffres, points et tirets, sans espaces. */
export function cleanTransactionRef(raw: string): string {
  return raw.trim().replace(/\s+/g, "");
}
export function isValidTransactionRef(ref: string): boolean {
  return /^[A-Za-z0-9._-]{4,40}$/.test(ref);
}

/** Rappel de réabonnement : affiché pendant les 5 derniers jours de l'abonnement. */
export const REMINDER_DAYS = 5;

/** WhatsApp du propriétaire pour les preuves de paiement. Vide : WhatsApp laisse choisir le contact. */
export const OWNER_WHATSAPP = "679650671";
const OWNER_DIAL_CODE = "237";

const DAY_MS = 24 * 60 * 60 * 1000;

export type SubscriptionState = "essai" | "abonne" | "expire";

export interface SubscriptionStatus {
  state: SubscriptionState;
  active: boolean;
  /** Fin de l'essai ou de l'abonnement, en ISO. */
  until: string;
  daysLeft: number;
}

export function subscriptionStatus(
  merchant: { trial_ends_at: string; paid_until: string | null },
  now: Date,
): SubscriptionStatus {
  const trialEnd = new Date(merchant.trial_ends_at).getTime();
  const paidEnd = merchant.paid_until === null ? null : new Date(merchant.paid_until).getTime();
  const time = now.getTime();
  const result = (state: SubscriptionState, end: number): SubscriptionStatus => ({
    state,
    active: state !== "expire",
    until: new Date(end).toISOString(),
    daysLeft: Math.max(0, Math.ceil((end - time) / DAY_MS)),
  });
  if (paidEnd !== null && paidEnd > time) return result("abonne", paidEnd);
  if (trialEnd > time) return result("essai", trialEnd);
  return result("expire", Math.max(trialEnd, paidEnd ?? trialEnd));
}

/** Nouvelle fin d'abonnement : 30 jours après aujourd'hui, ou après la fin en cours si elle n'est pas passée. */
export function extendPaidUntil(paidUntil: string | null, now: Date): string {
  const current = paidUntil === null ? 0 : new Date(paidUntil).getTime();
  return new Date(Math.max(current, now.getTime()) + SUBSCRIPTION_DAYS * DAY_MS).toISOString();
}

/** Suspension : l'accès s'arrête tout de suite, jusqu'à la prochaine activation. */
export function suspendedDates(
  merchant: { trial_ends_at: string },
  now: Date,
): { trial_ends_at: string; paid_until: null } {
  const trialEnd = Math.min(new Date(merchant.trial_ends_at).getTime(), now.getTime());
  return { trial_ends_at: new Date(trialEnd).toISOString(), paid_until: null };
}

/** Un code PIN contient de 4 à 8 chiffres. */
export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

const STATE_LABELS: Record<SubscriptionState, string> = {
  essai: "Essai gratuit",
  abonne: "Actif",
  expire: "Expiré",
};

export function stateLabel(state: SubscriptionState): string {
  return STATE_LABELS[state];
}

export function daysLeftLabel(status: SubscriptionStatus): string {
  const days = status.daysLeft + " jour" + (status.daysLeft > 1 ? "s" : "");
  if (status.state === "essai") return "Essai gratuit : il reste " + days;
  if (status.state === "abonne") return "Abonnement : il reste " + days;
  return "Accès terminé";
}

/** Identifiant court du commerçant, à donner avec la preuve de paiement. */
export function merchantCode(userId: string): string {
  return `CRF-${userId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export interface PaymentProof {
  operator: Operator;
  transactionRef: string;
}

export function proofMessage(code: string, name: string, payment?: PaymentProof): string {
  return [
    "Bonjour, j'ai payé mon abonnement COLEY RELAIS FLOW (" + formatFcfa(MONTHLY_PRICE) + ").",
    "Identifiant commerçant : " + code,
    "Nom : " + name,
    ...(payment ? ["Payé par : " + OPERATORS[payment.operator].label] : []),
    ...(payment && payment.transactionRef !== "" ? ["ID de transaction : " + payment.transactionRef] : []),
    "Voici la preuve de paiement.",
  ].join("\n");
}

export function proofLink(code: string, name: string, payment?: PaymentProof): string {
  const phone = normalizeWhatsapp(OWNER_WHATSAPP, OWNER_DIAL_CODE);
  return `https://wa.me/${phone}?text=${encodeURIComponent(proofMessage(code, name, payment))}`;
}

export function renewalReminder(status: SubscriptionStatus): string | null {
  if (status.state !== "abonne" || status.daysLeft > REMINDER_DAYS) return null;
  const days = status.daysLeft + " jour" + (status.daysLeft > 1 ? "s" : "");
  return "Votre abonnement se termine dans " + days + " · Se réabonner";
}

/** Compteurs de l'Espace Administrateur. Chiffre d'affaires : nombre d'activations × tarif mensuel. */
export function adminStats(
  merchants: readonly { status: { state: SubscriptionState }; activations: number }[],
): { total: number; actifs: number; essai: number; revenue: number } {
  let actifs = 0;
  let essai = 0;
  let activations = 0;
  for (const merchant of merchants) {
    if (merchant.status.state === "abonne") actifs += 1;
    if (merchant.status.state === "essai") essai += 1;
    activations += merchant.activations;
  }
  return { total: merchants.length, actifs, essai, revenue: activations * MONTHLY_PRICE };
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso),
  );
}

export function statusLabel(status: SubscriptionStatus): string {
  if (status.state === "abonne") return "Abonné jusqu'au " + formatDate(status.until);
  if (status.state === "essai") return "Essai gratuit jusqu'au " + formatDate(status.until);
  return "Accès terminé depuis le " + formatDate(status.until);
}
