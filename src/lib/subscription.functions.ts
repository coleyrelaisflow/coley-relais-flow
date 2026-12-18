import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { extendPaidUntil, isValidPin, merchantCode, subscriptionStatus, suspendedDates } from "@/lib/subscription";
import {
  ensureMerchant,
  listMerchants,
  savePin,
  setPaidUntil,
  suspendMerchant,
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
    };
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

const pinSchema = z.string().min(1).max(32);

export const adminListMerchants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const rows = await listMerchants();
    return {
      ok: true as const,
      merchants: rows.map((row) => ({
        userId: row.user_id,
        code: merchantCode(row.user_id),
        name: row.name,
        email: row.email,
        phone: row.phone,
        createdAt: row.created_at,
        status: subscriptionStatus(row, now),
      })),
    };
  });

export const adminActivateSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const found = await setPaidUntil(data.userId, (current) => extendPaidUntil(current, now));
    return { ok: true as const, found };
  });

export const adminSuspendSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    const now = new Date();
    const found = await suspendMerchant(data.userId, (current) => suspendedDates(current, now));
    return { ok: true as const, found };
  });

export const adminChangePin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pin: pinSchema, newPin: z.string().refine(isValidPin) }).parse(d))
  .handler(async ({ data, context }) => {
    const denied = await denyUnlessAdmin(context, data.pin);
    if (denied) return denied;
    await savePin(data.newPin);
    return { ok: true as const };
  });
