import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;

function deriveScrypt(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/**
 * Hashes a password with Node's built-in `crypto.scrypt` (zero native C++ addons,
 * compatible with both Docker Node and Cloudflare Workers `nodejs_compat`).
 * Stored format: `scrypt$<saltHex>$<hashHex>`
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SCRYPT_SALT_BYTES).toString("hex");
  const hash = await deriveScrypt(password, salt);
  return `scrypt$${salt}$${hash.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$<salt>$<hash>` string
 * using constant-time comparison.
 */
export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = await deriveScrypt(password, salt);
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function getPepper(): string {
  return process.env.AUTH_PEPPER || "innovation-express-default-dev-pepper";
}

/**
 * Generates an opaque 256-bit random session token (sent in HttpOnly cookie)
 * and its SHA-256 hash (stored in PostgreSQL `sessions`).
 */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashSessionToken(token) };
}

export function hashSessionToken(token: string): string {
  return sha256Hex(token);
}

/**
 * Generates a cryptographically random 6-digit OTP code (zero-padded).
 */
export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * Hashes an OTP code bound to its normalized email + purpose + server pepper.
 */
export function hashOtpCode(
  email: string,
  purpose: string,
  code: string
): string {
  const normalized = `${getPepper()}:${purpose}:${email.trim().toLowerCase()}:${code.trim()}`;
  return sha256Hex(normalized);
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function hashIpAddress(ip: string): string {
  return sha256Hex(`${getPepper()}:ip:${ip || "unknown"}`).slice(0, 32);
}
