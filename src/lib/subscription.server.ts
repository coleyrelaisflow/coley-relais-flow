// Accès privilégié aux fiches commerçants. Toujours vérifier l'appelant avant d'utiliser ces fonctions.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const COLUMNS = "user_id, name, email, trial_ends_at, paid_until, created_at";

/** Fiche du commerçant ; créée à la première visite, ce qui démarre l'essai gratuit. */
export async function ensureMerchant(userId: string, name: string, email: string) {
  const existing = await supabaseAdmin.from("merchants").select(COLUMNS).eq("user_id", userId).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data;
  const created = await supabaseAdmin
    .from("merchants")
    .upsert({ user_id: userId, name, email }, { onConflict: "user_id", ignoreDuplicates: true });
  if (created.error) throw created.error;
  const row = await supabaseAdmin.from("merchants").select(COLUMNS).eq("user_id", userId).single();
  if (row.error) throw row.error;
  return row.data;
}

export async function listMerchants() {
  const { data, error } = await supabaseAdmin
    .from("merchants")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("user_id")
    .limit(1000);
  if (error) throw error;
  return data;
}

export async function setPaidUntil(userId: string, compute: (current: string | null) => string) {
  const current = await supabaseAdmin.from("merchants").select("paid_until").eq("user_id", userId).maybeSingle();
  if (current.error) throw current.error;
  if (!current.data) return false;
  const { error } = await supabaseAdmin
    .from("merchants")
    .update({ paid_until: compute(current.data.paid_until) })
    .eq("user_id", userId);
  if (error) throw error;
  return true;
}

/** Compare le code saisi au code PIN configuré, sans s'arrêter au premier caractère différent. */
export function checkPin(pin: string): "ok" | "wrong" | "missing" {
  const expected = (process.env["ADMIN_PIN"] ?? "").trim();
  if (expected === "") return "missing";
  let diff = pin.length ^ expected.length;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= (pin.charCodeAt(i % Math.max(pin.length, 1)) || 0) ^ expected.charCodeAt(i);
  }
  return diff === 0 ? "ok" : "wrong";
}
