// Règles métier pures (sans accès réseau) : statuts, montants, messages WhatsApp, comptes.

export const STATUSES = [
  "en_attente",
  "confirmee",
  "en_transit",
  "livree",
  "reportee",
  "annulee",
] as const;
export type OrderStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  en_attente: "En attente",
  confirmee: "Confirmée",
  en_transit: "En transit / En point relais",
  livree: "Livrée",
  reportee: "Reportée",
  annulee: "Annulée",
};

export const STATUS_SHORT: Record<OrderStatus, string> = {
  en_attente: "En attente",
  confirmee: "Confirmée",
  en_transit: "En transit",
  livree: "Livrée",
  reportee: "Reportée",
  annulee: "Annulée",
};

/** Commandes dont l'argent n'est pas encore rentré. */
export const ACTIVE_STATUSES: readonly OrderStatus[] = [
  "en_attente",
  "confirmee",
  "en_transit",
  "reportee",
];

export const PAYMENT_METHODS = ["especes", "om", "momo", "credit"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  especes: "Espèces",
  om: "Orange Money",
  momo: "MTN MoMo",
  credit: "Crédit / Dette",
};

/** Couleurs des badges de l'historique des ventes : Vert, Orange, Jaune, Rouge. */
export const PAYMENT_BADGE_STYLES: Record<PaymentMethod, string> = {
  especes: "bg-success/15 text-success",
  om: "bg-orange-500/15 text-orange-600",
  momo: "bg-highlight/40 text-highlight-foreground",
  credit: "bg-destructive/15 text-destructive",
};

export function isStatus(value: string): value is OrderStatus {
  return (STATUSES as readonly string[]).includes(value);
}
export function isPaymentMethod(value: string): value is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}

export const PICKUP_METHODS = ["boutique", "point_relais", "livraison"] as const;
export type PickupMethod = (typeof PICKUP_METHODS)[number];
export const PICKUP_LABELS: Record<PickupMethod, string> = {
  boutique: "Boutique",
  point_relais: "Point Relais",
  livraison: "Livraison",
};

export function isPickupMethod(value: string): value is PickupMethod {
  return (PICKUP_METHODS as readonly string[]).includes(value);
}

export function formatFcfa(amount: number): string {
  const rounded = Math.round(amount);
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${rounded < 0 ? "-" : ""}${digits} FCFA`;
}

export function parseAmount(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  return digits === "" ? 0 : Number.parseInt(digits, 10);
}

interface Amounts {
  total_amount: number;
  delivery_fee: number;
}

/** Ce que le client doit payer : montant de la commande + frais de livraison. */
export function amountDue(order: Amounts): number {
  return order.total_amount + order.delivery_fee;
}

/** Numéro au format attendu par WhatsApp : indicatif + numéro, chiffres uniquement. */
export function normalizeWhatsapp(raw: string, dialCode: string): string {
  const trimmed = raw.trim();
  const dial = dialCode.replace(/\D/g, "");
  let digits = trimmed.replace(/\D/g, "");
  if (digits === "") return "";
  if (trimmed.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (dial !== "" && digits.startsWith(dial) && digits.length > dial.length + 7) return digits;
  if (digits.startsWith("0")) digits = digits.slice(1);
  return `${dial}${digits}`;
}

export function whatsappLink(phone: string, dialCode: string, text: string): string {
  return `https://wa.me/${normalizeWhatsapp(phone, dialCode)}?text=${encodeURIComponent(text)}`;
}

export type MessageKind = "confirmation" | "arrivee" | "rappel";
export const MESSAGE_LABELS: Record<MessageKind, string> = {
  confirmation: "Confirmer la commande",
  arrivee: "Prévenir de l'arrivée",
  rappel: "Rappeler le montant",
};

interface MessageOrder extends Amounts {
  customer_name: string;
  item: string;
  zone: string;
}

/** Message WhatsApp qui rappelle à un client qu'il doit payer sa dette. */
export function buildDebtMessage(
  debt: { customer_name: string; item: string; total_amount: number; delivery_fee: number },
  shopName: string,
): string {
  const due = formatFcfa(debt.total_amount + debt.delivery_fee);
  const signature = shopName.trim() === "" ? "" : `\n— ${shopName.trim()}`;
  return `Bonjour ${debt.customer_name.trim()},\nPetit rappel : votre achat (${debt.item.trim()}) est toujours à régler.\nMontant dû : ${due}\nMerci de régler dès que possible. ${signature}`;
}

export function buildMessage(
  kind: MessageKind,
  order: MessageOrder,
  ctx: { shopName: string; relayName: string | null },
): string {
  const due = formatFcfa(amountDue(order));
  const fee =
    order.delivery_fee > 0
      ? ` (dont ${formatFcfa(order.delivery_fee)} de livraison)`
      : "";
  const signature = ctx.shopName.trim() === "" ? "" : `\n— ${ctx.shopName.trim()}`;
  const hello = `Bonjour ${order.customer_name.trim()},`;
  const where = ctx.relayName ?? "notre point relais";
  if (kind === "confirmation") {
    const zone = order.zone.trim() === "" ? "" : `\nLivraison : ${order.zone.trim()}`;
    return `${hello}\nVotre commande est bien enregistrée ✅\nArticle : ${order.item.trim()}${zone}\nTotal à payer : ${due}${fee}\nPaiement par Orange Money, MoMo ou espèces.\nMerci de confirmer par un simple « OK ».${signature}`;
  }
  if (kind === "arrivee") {
    return `${hello}\nVotre colis (${order.item.trim()}) est arrivé 📦\nÀ retirer chez : ${where}\nMontant à payer : ${due}${fee}\nMerci de passer le récupérer dès que possible.${signature}`;
  }
  return `${hello}\nPetit rappel avant la livraison de votre commande (${order.item.trim()}) 🚚\nMontant à préparer : ${due}${fee}\nPaiement par Orange Money, MoMo ou espèces.\nMerci !${signature}`;
}

interface DeliveredOrder extends Amounts {
  status: string;
  amount_collected: number | null;
  payment_method: string | null;
}

export interface RelaySummary {
  deliveredCount: number;
  /** Argent encaissé auprès des clients. */
  collected: number;
  /** Frais de livraison gardés par le livreur ou le point relais. */
  fees: number;
  /** Net à reverser au vendeur : encaissé − frais. */
  net: number;
  byMethod: Record<PaymentMethod, number>;
}

/** Comptes d'un livreur ou point relais : seules les commandes livrées comptent. */
export function summarizeDeliveries(orders: readonly DeliveredOrder[]): RelaySummary {
  const summary: RelaySummary = {
    deliveredCount: 0,
    collected: 0,
    fees: 0,
    net: 0,
    byMethod: { especes: 0, om: 0, momo: 0 },
  };
  for (const order of orders) {
    if (order.status !== "livree") continue;
    const collected = order.amount_collected ?? amountDue(order);
    summary.deliveredCount += 1;
    summary.collected += collected;
    summary.fees += order.delivery_fee;
    const method =
      order.payment_method !== null && isPaymentMethod(order.payment_method)
        ? order.payment_method
        : "especes";
    summary.byMethod[method] += collected;
  }
  summary.net = summary.collected - summary.fees;
  return summary;
}

/** Écart : montant reçu − net à reverser. Négatif = il manque de l'argent. */
export function settlementGap(net: number, received: number): number {
  return received - net;
}

/** Taux de livraison réussie : livrées ÷ commandes terminées (livrées, reportées, annulées). */
export function deliveryRate(orders: readonly { status: string }[]): number | null {
  let delivered = 0;
  let finished = 0;
  for (const order of orders) {
    if (order.status === "livree") delivered += 1;
    if (order.status === "livree" || order.status === "reportee" || order.status === "annulee") {
      finished += 1;
    }
  }
  return finished === 0 ? null : Math.round((delivered / finished) * 100);
}

/** Seuil par défaut : alerte quand il reste moins de 5 unités. */
export const DEFAULT_LOW_STOCK = 5;

export const SALE_TYPES = ["magasin", "livraison"] as const;
export type SaleType = (typeof SALE_TYPES)[number];
export const SALE_TYPE_LABELS: Record<SaleType, string> = {
  magasin: "Vente en magasin (Sur place)",
  livraison: "Livraison (Coursier / Point relais)",
};

/** Recettes encaissées, séparées entre ventes en magasin et ventes en livraison. */
export function splitReceipts(orders: readonly (DeliveredOrder & { sale_type: string })[]): {
  magasin: number;
  livraison: number;
  total: number;
} {
  const magasin = summarizeDeliveries(orders.filter((o) => o.sale_type === "magasin")).collected;
  const livraison = summarizeDeliveries(orders.filter((o) => o.sale_type !== "magasin")).collected;
  return { magasin, livraison, total: magasin + livraison };
}

export interface SaleLike extends Amounts {
  status: string;
  payment_method: string | null;
  amount_collected: number | null;
  credit_settled: boolean;
}

/** Recette d'une vente encaissée : la dette à crédit ne rentre dans la caisse que réglée. */
export function saleCollected(sale: SaleLike): number | null {
  if (sale.payment_method === "credit") return sale.credit_settled ? amountDue(sale) : null;
  if (sale.status !== "livree") return null;
  return sale.amount_collected ?? amountDue(sale);
}

/** La caisse du jour : somme des ventes du jour encaissées (dettes réglées incluses). */
export function cashTotal(sales: readonly SaleLike[]): number {
  return sales.reduce((sum, sale) => sum + (saleCollected(sale) ?? 0), 0);
}

/** Ventes à crédit non réglées, donc de l'argent qui reste dehors. */
export function debtTotal(sales: readonly SaleLike[]): number {
  return sales
    .filter((sale) => sale.payment_method === "credit" && !sale.credit_settled)
    .reduce((sum, sale) => sum + amountDue(sale), 0);
}

/** Alerte de stock faible : il reste moins d'unités que le seuil. */
export function isLowStock(product: { stock: number; low_stock_threshold: number }): boolean {
  return product.stock < product.low_stock_threshold;
}

/** Date locale au format AAAA-MM-JJ. */
export function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

/** Début et fin (exclue) d'une journée locale, en ISO. */
export function dayRange(day: string): { start: string; end: string } {
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}
