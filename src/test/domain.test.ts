import { describe, expect, it } from "vitest";

import {
  amountDue,
  buildDebtMessage,
  buildMessage,
  cashTotal,
  debtTotal,
  deliveryRate,
  formatFcfa,
  isLowStock,
  normalizeWhatsapp,
  PAYMENT_BADGE_STYLES,
  PICKUP_LABELS,
  saleCollected,
  settlementGap,
  summarizeDeliveries,
  whatsappLink,
} from "@/lib/domain";

const base = { status: "livree", payment_method: "especes", amount_collected: null };

describe("montants", () => {
  it("le client paie le montant de la commande plus les frais de livraison", () => {
    expect(amountDue({ total_amount: 15000, delivery_fee: 1000 })).toBe(16000);
  });

  it("affiche les montants en FCFA avec séparateur de milliers", () => {
    expect(formatFcfa(1250000)).toBe("1 250 000 FCFA");
    expect(formatFcfa(-500)).toBe("-500 FCFA");
  });
});

describe("comptes par livreur ou point relais", () => {
  it("net à reverser = encaissé sur les commandes livrées − frais de livraison", () => {
    const summary = summarizeDeliveries([
      { ...base, total_amount: 15000, delivery_fee: 1000 },
      { ...base, total_amount: 8000, delivery_fee: 500, payment_method: "om" },
      { ...base, status: "annulee", total_amount: 99000, delivery_fee: 1000 },
      { ...base, status: "en_transit", total_amount: 5000, delivery_fee: 1000 },
    ]);
    expect(summary.deliveredCount).toBe(2);
    expect(summary.collected).toBe(24500);
    expect(summary.fees).toBe(1500);
    expect(summary.net).toBe(23000);
    expect(summary.byMethod).toEqual({ especes: 16000, om: 8500, momo: 0 });
  });

  it("utilise le montant réellement encaissé quand il diffère du montant dû", () => {
    const summary = summarizeDeliveries([
      { ...base, total_amount: 10000, delivery_fee: 1000, amount_collected: 10000 },
    ]);
    expect(summary.net).toBe(9000);
  });

  it("l'écart est le montant reçu moins le net à reverser", () => {
    expect(settlementGap(23000, 23000)).toBe(0);
    expect(settlementGap(23000, 20000)).toBe(-3000);
  });
});

describe("tableau de bord", () => {
  it("taux de livraison réussie = livrées ÷ commandes terminées", () => {
    const orders = ["livree", "livree", "livree", "annulee", "en_attente", "en_transit"].map(
      (status) => ({ status }),
    );
    expect(deliveryRate(orders)).toBe(75);
    expect(deliveryRate([{ status: "en_attente" }])).toBeNull();
  });

  it("alerte de stock bas quand le stock atteint le seuil", () => {
    expect(isLowStock({ stock: 4, low_stock_threshold: 5 })).toBe(true);
    expect(isLowStock({ stock: 5, low_stock_threshold: 5 })).toBe(false);
  });
});

describe("messages WhatsApp", () => {
  it("ajoute l'indicatif du pays aux numéros locaux", () => {
    expect(normalizeWhatsapp("6 77 12 34 56", "237")).toBe("237677123456");
    expect(normalizeWhatsapp("+237 677 12 34 56", "237")).toBe("237677123456");
    expect(normalizeWhatsapp("237677123456", "237")).toBe("237677123456");
  });

  it("rappelle le montant à payer, frais de livraison compris", () => {
    const order = {
      customer_name: "Aïcha",
      item: "Robe wax",
      zone: "Bonamoussadi",
      total_amount: 15000,
      delivery_fee: 1000,
    };
    const text = buildMessage("rappel", order, { shopName: "Coley Shop", relayName: null });
    expect(text).toContain("Bonjour Aïcha");
    expect(text).toContain("16 000 FCFA");
    expect(text).toContain("Coley Shop");
    const link = whatsappLink("677123456", "237", text);
    expect(link.startsWith("https://wa.me/237677123456?text=")).toBe(true);
  });

  it("indique le point relais dans le message d'arrivée", () => {
    const text = buildMessage(
      "arrivee",
      { customer_name: "Paul", item: "Baskets", zone: "", total_amount: 20000, delivery_fee: 0 },
      { shopName: "", relayName: "Relais Akwa" },
    );
    expect(text).toContain("Relais Akwa");
    expect(text).toContain("20 000 FCFA");
  });
});

describe("ventes et dettes", () => {
  const sale = (over: Partial<Parameters<typeof saleCollected>[0]> = {}) => ({
    status: "livree",
    total_amount: 10000,
    delivery_fee: 0,
    payment_method: "especes",
    amount_collected: null,
    credit_settled: false,
    ...over,
  });

  it("la caisse additionne les ventes encaissées du jour", () => {
    expect(
      cashTotal([
        sale({ payment_method: "especes", total_amount: 5000 }),
        sale({ payment_method: "om", total_amount: 3000, delivery_fee: 500 }),
        sale({ status: "en_attente", payment_method: "momo" }),
      ]),
    ).toBe(8500);
  });

  it("une vente à crédit ne rentre dans la caisse que si la dette est réglée", () => {
    expect(saleCollected(sale({ payment_method: "credit", credit_settled: false }))).toBeNull();
    expect(saleCollected(sale({ payment_method: "credit", credit_settled: true }))).toBe(10000);
    expect(
      cashTotal([sale({ payment_method: "credit", credit_settled: true, total_amount: 7500 })]),
    ).toBe(7500);
  });

  it("le total des dettes additionne les crédits non réglés seulement", () => {
    expect(
      debtTotal([
        sale({ payment_method: "credit", credit_settled: false, total_amount: 4000 }),
        sale({ payment_method: "credit", credit_settled: false, total_amount: 2500, delivery_fee: 500 }),
        sale({ payment_method: "credit", credit_settled: true, total_amount: 9000 }),
        sale({ payment_method: "especes", total_amount: 12000 }),
      ]),
    ).toBe(7000);
  });

  it("le message de dette rappelle le client, l'article et le montant", () => {
    const text = buildDebtMessage(
      { customer_name: "Aïcha", item: "Sac à main", total_amount: 15000, delivery_fee: 0 },
      "Coley Shop",
    );
    expect(text).toContain("Bonjour Aïcha");
    expect(text).toContain("Sac à main");
    expect(text).toContain("15 000 FCFA");
    expect(text).toContain("Coley Shop");
  });

  it("chaque mode de paiement a son badge : vert, orange, jaune, rouge", () => {
    expect(PAYMENT_BADGE_STYLES.especes).toContain("bg-success");
    expect(PAYMENT_BADGE_STYLES.om).toContain("bg-orange-500");
    expect(PAYMENT_BADGE_STYLES.momo).toContain("bg-highlight");
    expect(PAYMENT_BADGE_STYLES.credit).toContain("bg-destructive");
    expect(PICKUP_LABELS.boutique).toBe("Boutique");
    expect(PICKUP_LABELS.point_relais).toBe("Point Relais");
    expect(PICKUP_LABELS.livraison).toBe("Livraison");
  });
});
