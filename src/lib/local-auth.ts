// Comptes locaux (localStorage) avec secours quand Supabase Auth n'est pas joignable :
// inscription / connexion e-mail ou téléphone + mot de passe, et compte de démonstration
// pré-rempli de ventes d'exemple.

import { formatFcfa } from "@/lib/domain";

export interface LocalAccount {
  id: string;
  name: string;
  /** E-mail ou téléphone (+237...) utilisé comme identifiant. */
  identifier: string;
  phone: string;
}

interface StoredAccount extends LocalAccount {
  password: string;
}

const ACCOUNTS_KEY = "crf_accounts";
const SESSION_KEY = "crf_session";
const DEMO_KEY = "crf_demo";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/** Normalise l'identifiant : e-mail en minuscules, téléphone au format +237... */
export function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, "");
  if (digits === "") return "";
  const local = digits.startsWith("237") ? digits.slice(3) : digits.replace(/^0+/, "");
  return `+237${local}`;
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Identifiant valide : e-mail ou numéro camerounais local (9 chiffres après +237). */
export function isValidIdentifier(normalized: string): boolean {
  return isEmail(normalized) || /^\+237\d{8,9}$/.test(normalized);
}

function listAccounts(): StoredAccount[] {
  return readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
}

function saveAccounts(accounts: StoredAccount[]): void {
  writeJson(ACCOUNTS_KEY, accounts);
}

function startSession(account: LocalAccount, demo = false): void {
  writeJson(SESSION_KEY, { ...account, demo });
}

export type AuthOutcome =
  | { ok: true; account: LocalAccount; demo: boolean }
  | { ok: false; error: string };

export function signUpLocal(shop: string, identifierRaw: string, password: string): AuthOutcome {
  const identifier = normalizeIdentifier(identifierRaw);
  if (shop.trim() === "") return { ok: false, error: "Indiquez le nom de votre boutique." };
  if (!isValidIdentifier(identifier))
    return { ok: false, error: "Entrez un e-mail valide ou un téléphone camerounais (ex. 677123456)." };
  if (password.length < 6)
    return { ok: false, error: "Le mot de passe doit contenir au moins 6 caractères." };
  const accounts = listAccounts();
  if (accounts.some((a) => a.identifier === identifier))
    return { ok: false, error: "Un compte existe déjà avec cet identifiant. Connectez-vous." };
  const account: StoredAccount = {
    id: `local-${crypto.randomUUID()}`,
    name: shop.trim(),
    identifier,
    phone: identifier.startsWith("+237") ? identifier.slice(4) : "",
    password,
  };
  accounts.push(account);
  saveAccounts(accounts);
  const view: LocalAccount = { id: account.id, name: account.name, identifier, phone: account.phone };
  startSession(view);
  return { ok: true, account: view, demo: false };
}

export function signInLocal(identifierRaw: string, password: string): AuthOutcome {
  const identifier = normalizeIdentifier(identifierRaw);
  const account = listAccounts().find((a) => a.identifier === identifier);
  if (account === undefined || account.password !== password)
    return { ok: false, error: "E-mail/téléphone ou mot de passe incorrect." };
  const view: LocalAccount = { id: account.id, name: account.name, identifier, phone: account.phone };
  startSession(view);
  return { ok: true, account: view, demo: false };
}

/** Mode Démo : session fictive + ventes et produits d'exemple prêts à l'emploi. */
export function startDemoSession(): LocalAccount {
  const account: LocalAccount = {
    id: DEMO_KEY,
    name: "Boutique Démo",
    identifier: "+237600000000",
    phone: "600000000",
  };
  startSession(account, true);
  seedDemoData();
  return account;
}

export interface LocalSession {
  id: string;
  name: string;
  identifier: string;
  phone: string;
  demo: boolean;
}

export function getLocalSession(): LocalSession | null {
  return readJson<LocalSession | null>(SESSION_KEY, null);
}

export function endLocalSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

const DEMO_PRODUCTS = [
  { name: "Casque Bluetooth", price: 12000, stock: 8 },
  { name: "Ventilateur standing", price: 18500, stock: 4 },
  { name: "Jus Needo 1L", price: 700, stock: 40 },
  { name: "Bière Castel 65cl", price: 1000, stock: 24 },
  { name: "Sac à main cuir", price: 9500, stock: 6 },
  { name: "Baskets homme 42", price: 15000, stock: 3 },
];

const DEMO_SALES: {
  customer_name: string;
  item: string;
  quantity: number;
  total_amount: number;
  payment_method: string;
  pickup: string;
}[] = [
  { customer_name: "Comptoir", item: "Jus Needo 1L", quantity: 4, total_amount: 2800, payment_method: "especes", pickup: "boutique" },
  { customer_name: "Jean Mbarga", item: "Bière Castel 65cl", quantity: 6, total_amount: 6000, payment_method: "om", pickup: "boutique" },
  { customer_name: "Fatou Ndiaye", item: "Sac à main cuir", quantity: 1, total_amount: 9500, payment_method: "momo", pickup: "livraison" },
  { customer_name: "Paul Etoundi", item: "Ventilateur standing", quantity: 1, total_amount: 18500, payment_method: "credit", pickup: "livraison" },
  { customer_name: "Marie Abena", item: "Baskets homme 42", quantity: 1, total_amount: 15000, payment_method: "credit", pickup: "boutique" },
  { customer_name: "Comptoir", item: "Casque Bluetooth", quantity: 2, total_amount: 24000, payment_method: "especes", pickup: "boutique" },
];

function seedDemoData(): void {
  if (readJson(`${DEMO_KEY}_seeded`, false)) return;
  writeJson(`${DEMO_KEY}_seeded`, true);
  writeJson(`${DEMO_KEY}_products`, DEMO_PRODUCTS);
  writeJson(`${DEMO_KEY}_sales`, DEMO_SALES);
}

export interface DemoSale {
  customer_name: string;
  item: string;
  quantity: number;
  total_amount: number;
  payment_method: string;
  pickup: string;
}

export function demoProducts(): { name: string; price: number; stock: number }[] {
  return readJson(`${DEMO_KEY}_products`, []);
}

export function demoSales(): DemoSale[] {
  return readJson(`${DEMO_KEY}_sales`, []);
}

/** Résumé texte de la démo, utile pour l'écran d'accueil du mode démo. */
export function demoSummary(): string {
  const sales = demoSales();
  const cash = sales
    .filter((s) => s.payment_method !== "credit")
    .reduce((sum, s) => sum + s.total_amount, 0);
  const debts = sales
    .filter((s) => s.payment_method === "credit")
    .reduce((sum, s) => sum + s.total_amount, 0);
  return `${formatFcfa(cash)} en caisse · ${formatFcfa(debts)} de dettes · ${sales.length} ventes du jour`;
}
