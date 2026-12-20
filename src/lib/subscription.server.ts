// Accès privilégié aux fiches commerçants. Toujours vérifier l'appelant avant d'utiliser ces fonctions.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const COLUMNS = "user_id, name, email, trial_ends_at, paid_until, created_at, activations_count";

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

/** Tous les commerçants (sans les administrateurs), avec leur boutique et leur téléphone. */
export async function listMerchants() {
  const { data, error } = await supabaseAdmin
    .from("merchants")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("user_id")
    .limit(1000);
  if (error) throw error;
  const admins = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (admins.error) throw admins.error;
  const adminIds = new Set(admins.data.map((row) => row.user_id));
  const rows = data.filter((row) => !adminIds.has(row.user_id));
  const ids = rows.map((row) => row.user_id);
  const shops = new Map<string, { phone: string; dial_code: string; shop_name: string }>();
  const locked = new Set<string>();
  if (ids.length > 0) {
    const settings = await supabaseAdmin
      .from("seller_settings")
      .select("user_id, phone, dial_code, shop_name")
      .in("user_id", ids);
    if (settings.error) throw settings.error;
    for (const row of settings.data) shops.set(row.user_id, row);
    const locks = await supabaseAdmin.from("merchant_locks").select("user_id").in("user_id", ids);
    if (locks.error) throw locks.error;
    for (const row of locks.data) locked.add(row.user_id);
  }
  return rows.map((row) => {
    const shop = shops.get(row.user_id);
    return {
      ...row,
      phone: shop?.phone ?? "",
      dial_code: shop?.dial_code ?? "237",
      shop_name: shop?.shop_name ?? "",
      has_lock: locked.has(row.user_id),
    };
  });
}

/** Active l'abonnement : nouvelle date de fin, une activation de plus, demandes de paiement validées. */
export async function setPaidUntil(userId: string, compute: (current: string | null) => string) {
  const current = await supabaseAdmin
    .from("merchants")
    .select("paid_until, activations_count")
    .eq("user_id", userId)
    .maybeSingle();
  if (current.error) throw current.error;
  if (!current.data) return false;
  const { error } = await supabaseAdmin
    .from("merchants")
    .update({
      paid_until: compute(current.data.paid_until),
      activations_count: current.data.activations_count + 1,
    })
    .eq("user_id", userId);
  if (error) throw error;
  const requests = await supabaseAdmin
    .from("payment_requests")
    .update({ status: "validee", processed_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "en_attente");
  if (requests.error) throw requests.error;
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

/** Compare le code saisi au code enregistré, sans s'arrêter au premier caractère différent. */
async function matches(pin: string, stored: { pin_hash: string; pin_salt: string }): Promise<boolean> {
  const actual = await hashPin(pin, stored.pin_salt);
  let diff = actual.length ^ stored.pin_hash.length;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ (stored.pin_hash.charCodeAt(i) || 0);
  return diff === 0;
}

async function newHash(pin: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { pin_hash: await hashPin(pin, salt), pin_salt: salt, updated_at: new Date().toISOString() };
}

type PinCheck = "ok" | "wrong" | "missing";

/** Code PIN de l'Espace Administrateur. */
export async function verifyPin(pin: string): Promise<PinCheck> {
  const { data, error } = await supabaseAdmin.from("admin_settings").select("pin_hash, pin_salt").maybeSingle();
  if (error) throw error;
  if (!data) return "missing";
  return (await matches(pin, data)) ? "ok" : "wrong";
}

export async function savePin(pin: string) {
  const { error } = await supabaseAdmin.from("admin_settings").upsert({ id: true, ...(await newHash(pin)) });
  if (error) throw error;
}

export async function getAutoActivate(): Promise<boolean> {
  const { data, error } = await supabaseAdmin.from("admin_settings").select("auto_activate").maybeSingle();
  if (error) throw error;
  return data?.auto_activate ?? false;
}

export async function setAutoActivate(enabled: boolean) {
  const { error } = await supabaseAdmin.from("admin_settings").update({ auto_activate: enabled }).eq("id", true);
  if (error) throw error;
}

/** Code PIN de verrouillage d'un commerçant. */
export async function lockExists(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin.from("merchant_locks").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function verifyLock(userId: string, pin: string): Promise<PinCheck> {
  const { data, error } = await supabaseAdmin
    .from("merchant_locks")
    .select("pin_hash, pin_salt")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return "missing";
  return (await matches(pin, data)) ? "ok" : "wrong";
}

export async function saveLock(userId: string, pin: string) {
  const { error } = await supabaseAdmin.from("merchant_locks").upsert({ user_id: userId, ...(await newHash(pin)) });
  if (error) throw error;
}

export async function deleteLock(userId: string) {
  const { error } = await supabaseAdmin.from("merchant_locks").delete().eq("user_id", userId);
  if (error) throw error;
}

/** Enregistre un paiement déclaré. Un ID de transaction ne peut servir qu'une fois. */
export async function createPaymentRequest(
  userId: string,
  operator: string,
  transactionRef: string,
  amount: number,
): Promise<"ok" | "duplicate"> {
  const { error } = await supabaseAdmin
    .from("payment_requests")
    .insert({ user_id: userId, operator, transaction_ref: transactionRef, amount });
  if (error) {
    if (error.code === "23505") return "duplicate";
    throw error;
  }
  return "ok";
}

export async function listPendingPayments() {
  const { data, error } = await supabaseAdmin
    .from("payment_requests")
    .select("id, user_id, operator, transaction_ref, amount, created_at")
    .eq("status", "en_attente")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(200);
  if (error) throw error;
  return data;
}

export async function rejectPayment(id: string) {
  const { error } = await supabaseAdmin
    .from("payment_requests")
    .update({ status: "refusee", processed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "en_attente");
  if (error) throw error;
}
