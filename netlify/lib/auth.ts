import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const USERNAME_RE = /^(?=.{3,20}$)[A-Za-z0-9]+(_[A-Za-z0-9]+)?$/;

export function validateUsername(username: string): string | null {
  if (username.length < 3 || username.length > 20) return "Usernames must be between 3 and 20 characters.";
  if (/[^A-Za-z0-9_]/.test(username)) return "Only letters, numbers and _ are allowed.";
  if (username.startsWith("_") || username.endsWith("_")) return "Usernames cannot start or end with _.";
  if ((username.match(/_/g) || []).length > 1) return "Usernames can have at most one _.";
  return null;
}

export function validatePassword(password: string, username: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  if (username && password.toLowerCase().includes(username.toLowerCase())) return "Password cannot contain your username.";
  return null;
}

/** Synthetic internal address. Never collected from or shown to the user. */
export const internalEmailFor = (username: string) => `${username.toLowerCase()}@app.local`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltHex, keyHex] = stored.split("$");
  if (algo !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(password, Buffer.from(saltHex, "hex"), 64);
  const expected = Buffer.from(keyHex, "hex");
  return expected.length === key.length && timingSafeEqual(expected, key);
}

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function ageFrom(birthdate: string, now = new Date()): number {
  const [y, m, d] = birthdate.split("-").map(Number);
  let age = now.getUTCFullYear() - y;
  const md = now.getUTCMonth() + 1 - m;
  if (md < 0 || (md === 0 && now.getUTCDate() < d)) age--;
  return age;
}
