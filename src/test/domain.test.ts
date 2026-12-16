import { describe, expect, it } from "vitest";

import {
  amountDue,
  buildMessage,
  deliveryRate,
  formatFcfa,
  isLowStock,
  normalizeWhatsapp,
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
    expect(isLowStock({ stock: 3, low_stock_threshold: 3 })).toBe(true);
    expect(isLowStock({ stock: 4, low_stock_threshold: 3 })).toBe(false);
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
