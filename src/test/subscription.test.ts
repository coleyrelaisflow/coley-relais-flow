import { describe, expect, it } from "vitest";

import {
  extendPaidUntil,
  isValidPin,
  merchantCode,
  proofLink,
  proofMessage,
  subscriptionStatus,
  suspendedDates,
} from "@/lib/subscription";

const signup = new Date("2026-12-01T10:00:00Z");
const trial = { trial_ends_at: "2026-12-08T10:00:00Z", paid_until: null };

describe("abonnement", () => {
  it("donne 7 jours d'essai gratuit à un nouveau commerçant", () => {
    const status = subscriptionStatus(trial, signup);
    expect(status.state).toBe("essai");
    expect(status.active).toBe(true);
    expect(status.daysLeft).toBe(7);
  });

  it("bloque l'accès après 7 jours sans abonnement", () => {
    const status = subscriptionStatus(trial, new Date("2026-12-08T10:00:01Z"));
    expect(status.state).toBe("expire");
    expect(status.active).toBe(false);
  });

  it("l'activation débloque le compte pour 30 jours", () => {
    const now = new Date("2026-12-20T08:00:00Z");
    const paidUntil = extendPaidUntil(null, now);
    expect(paidUntil).toBe("2027-01-19T08:00:00.000Z");
    expect(subscriptionStatus({ ...trial, paid_until: paidUntil }, now).state).toBe("abonne");
    expect(
      subscriptionStatus({ ...trial, paid_until: paidUntil }, new Date("2027-01-19T08:00:01Z")).active,
    ).toBe(false);
  });

  it("une activation avant la fin ajoute 30 jours à la fin en cours", () => {
    expect(extendPaidUntil("2027-01-19T08:00:00Z", new Date("2027-01-10T08:00:00Z"))).toBe(
      "2027-02-18T08:00:00.000Z",
    );
  });

  it("le message de preuve contient l'identifiant du commerçant", () => {
    const code = merchantCode("27f11cf9-0c42-455d-aeb5-483b451bc4e2");
    expect(code).toBe("CRF-27F11CF9");
    expect(proofMessage(code, "Awa")).toContain("Identifiant commerçant : CRF-27F11CF9");
  });

  it("la suspension bloque tout de suite un compte en essai ou abonné", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    const paid = { ...trial, paid_until: "2027-01-19T08:00:00Z" };
    for (const merchant of [trial, paid]) {
      const status = subscriptionStatus({ ...merchant, ...suspendedDates(merchant, now) }, now);
      expect(status.state).toBe("expire");
      expect(status.active).toBe(false);
    }
  });

  it("la preuve de paiement part vers le WhatsApp du propriétaire (+237 679650671)", () => {
    expect(proofLink("CRF-27F11CF9", "Awa")).toContain("https://wa.me/237679650671?");
  });

  it("un code PIN contient de 4 à 8 chiffres", () => {
    expect(isValidPin("2026")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("12ab")).toBe(false);
  });
});
