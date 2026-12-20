// Empreinte digitale (ou visage) du téléphone, pour déverrouiller l'application sur cet appareil.
// À appeler uniquement depuis le navigateur (dans un clic ou un useEffect).

const key = (userId: string) => `crf-bio-${userId}`;

function toBase64(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function challenge(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(new ArrayBuffer(32)));
}

export function biometricSupported(): boolean {
  return typeof window !== "undefined" && "PublicKeyCredential" in window && "credentials" in navigator;
}

export function hasBiometric(userId: string): boolean {
  return biometricSupported() && window.localStorage.getItem(key(userId)) !== null;
}

export function forgetBiometric(userId: string) {
  window.localStorage.removeItem(key(userId));
}

/** Enregistre l'empreinte de ce téléphone. Rejette si l'utilisateur annule ou si l'appareil ne le permet pas. */
export async function enrollBiometric(userId: string, name: string): Promise<void> {
  const userBytes = new TextEncoder().encode(userId);
  const userHandle = new Uint8Array(new ArrayBuffer(userBytes.length));
  userHandle.set(userBytes);
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: challenge(),
      rp: { name: "Coley Relais Flow" },
      user: { id: userHandle, name, displayName: name },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
      timeout: 60000,
    },
  });
  if (!(credential instanceof PublicKeyCredential)) throw new Error("Empreinte non enregistrée");
  window.localStorage.setItem(key(userId), toBase64(credential.rawId));
}

/** Demande l'empreinte. Vrai si le téléphone a reconnu son propriétaire. */
export async function checkBiometric(userId: string): Promise<boolean> {
  const stored = window.localStorage.getItem(key(userId));
  if (stored === null) return false;
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: challenge(),
      allowCredentials: [{ type: "public-key", id: fromBase64(stored) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  return assertion !== null;
}
