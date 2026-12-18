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
  const ids = data.map((row) => row.user_id);
  const phones = new Map<string, string>();
  if (ids.length > 0) {
    const settings = await supabaseAdmin.from("seller_settings").select("user_id, phone").in("user_id", ids);
    if (settings.error) throw settings.error;
    for (const row of settings.data) phones.set(row.user_id, row.phone);
  }
  return data.map((row) => ({ ...row, phone: phones.get(row.user_id) ?? "" }));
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

export async function suspendMerchant(
  userId: string,
  compute: (current: { trial_ends_at: string }) => { trial_ends_at: string; paid_until: null },
) {
  const current = await supabaseAdmin.from("merchants").select("trial_ends_at").eq("user_id", userId).maybeSingle();
  if (current.error) throw current.error;
  if (!current.data) return false;
  const { error } = await supabaseAdmin.from("merchants").update(compute(current.data)).eq("user_id", userId);
  if (error) throw error;
  return true;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

/** Empreinte du code PIN : le code lui-même n'est jamais enregistré. */
async function hashPin(pin: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: 100000 },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

/** Compare le code saisi au code PIN enregistré, sans s'arrêter au premier caractère différent. */
export async function verifyPin(pin: string): Promise<"ok" | "wrong" | "missing"> {
  const { data, error } = await supabaseAdmin.from("admin_settings").select("pin_hash, pin_salt").maybeSingle();
  if (error) throw error;
  if (!data) return "missing";
  const actual = await hashPin(pin, data.pin_salt);
  let diff = actual.length ^ data.pin_hash.length;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ (data.pin_hash.charCodeAt(i) || 0);
  return diff === 0 ? "ok" : "wrong";
}

export async function savePin(pin: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const { error } = await supabaseAdmin
    .from("admin_settings")
    .upsert({ id: true, pin_hash: await hashPin(pin, salt), pin_salt: salt, updated_at: new Date().toISOString() });
  if (error) throw error;
}
