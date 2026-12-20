import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  cleanTransactionRef,
  extendPaidUntil,
  isValidPin,
  isValidTransactionRef,
  merchantCode,
  MONTHLY_PRICE,
  subscriptionStatus,
  suspendedDates,
} from "@/lib/subscription";
import {
  createPaymentRequest,
  deleteLock,
  ensureMerchant,
  getAutoActivate,
  listMerchants,
  listPendingPayments,
  lockExists,
  rejectPayment,
  saveLock,
  savePin,
  setAutoActivate,
  setPaidUntil,
  suspendMerchant,
  verifyLock,
  verifyPin,
} from "@/lib/subscription.server";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Abonnement du commerçant connecté. */
export const getMySubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const claims = context.claims as Record<string, unknown>;
    const merchant = await ensureMerchant(context.userId, text(claims["name"]), text(claims["email"]));
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const isAdmin = role.data === true;
    const status = subscriptionStatus(merchant, new Date());
    return {
      ...status,
      active: status.active || isAdmin,
      isAdmin,
      code: merchantCode(context.userId),
      hasLock: await lockExists(context.userId),
    };
  });

const pinSchema = z.string().min(1).max(32);
const newPinSchema = z.string().refine(isValidPin);

/** Vérifie le code PIN de verrouillage du commerçant connecté. */
export const verifyMyLock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const check = await verifyLock(context.userId, data.pin);
    return { ok: check !== "wrong" };
  });

/** Choisit ou change le code PIN de verrouillage. L'ancien code est demandé s'il y en a un. */
export const saveMyLock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ currentPin: z.string().max(32), newPin: newPinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const check = await verifyLock(context.userId, data.currentPin);
    if (check === "wrong") return { ok: false as const };
    await saveLock(context.userId, data.newPin);
    return { ok: true as const };
  });

export const removeMyLock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const check = await verifyLock(context.userId, data.pin);
    if (check === "wrong") return { ok: false as const };
    await deleteLock(context.userId);
    return { ok: true as const };
  });

/** Le commerçant déclare son paiement Mobile Money avec l'ID de transaction. */
export const submitPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        operator: z.enum(["momo", "om"]),
        transactionRef: z.string().transform(cleanTransactionRef).refine(isValidTransactionRef),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const created = await createPaymentRequest(context.userId, data.operator, data.transactionRef, MONTHLY_PRICE);
    if (created === "duplicate") return { ok: false as const, reason: "duplicate" as const };
    let activated = false;
    if (await getAutoActivate()) {
      const now = new Date();
      activated = await setPaidUntil(context.userId, (current) => extendPaidUntil(current, now));
    }
    return { ok: true as const, activated };
  });

type Denied = { ok: false; reason: "forbidden" | "pin" | "not_configured" };

async function denyUnlessAdmin(
  context: { userId: string; supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }> } },
  pin: string,
): Promise<Denied | null> {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.data !== true) return { ok: false, reason: "forbidden" };
  const pinCheck = await verifyPin(pin);
  if (pinCheck === "missing") return { ok: false, reason: "not_configured" };
  if (pinCheck === "wrong") return { ok: false, reason: "pin" };
  return null;
}

export const adminListMerchants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const rows = await listMerchants();
    const names = new Map(rows.map((row) => [row.user_id, row.shop_name || row.name || row.email]));
    const pending = await listPendingPayments();
    return {
      ok: true as const,
      autoActivate: await getAutoActivate(),
      pending: pending.map((row) => ({
        id: row.id,
        userId: row.user_id,
        merchant: names.get(row.user_id) ?? merchantCode(row.user_id),
        operator: row.operator,
        transactionRef: row.transaction_ref,
        amount: row.amount,
        createdAt: row.created_at,
      })),
      merchants: rows.map((row) => ({
        userId: row.user_id,
        code: merchantCode(row.user_id),
        name: row.shop_name || row.name,
        email: row.email,
        phone: row.phone,
        dialCode: row.dial_code,
        hasLock: row.has_lock,
        activations: row.activations_count,
        createdAt: row.created_at,
        status: subscriptionStatus(row, now),
      })),
    };
  });

const targetSchema = z.object({ pin: pinSchema, userId: z.string().uuid() });

export const adminActivateSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => targetSchema.parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const found = await setPaidUntil(data.userId, (current) => extendPaidUntil(current, now));
    return { ok: true as const, found };
  });

export const adminSuspendSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => targetSchema.parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const found = await suspendMerchant(data.userId, (current) => suspendedDates(current, now));
    return { ok: true as const, found };
  });

/** Efface le code de verrouillage d'un commerçant qui l'a oublié. */
export const adminResetLock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => targetSchema.parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    await deleteLock(data.userId);
    return { ok: true as const };
  });

export const adminRejectPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, requestId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    await rejectPayment(data.requestId);
    return { ok: true as const };
  });

export const adminSetAutoActivate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    await setAutoActivate(data.enabled);
    return { ok: true as const };
  });

export const adminChangePin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, newPin: newPinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    await savePin(data.newPin);
    return { ok: true as const };
  });
