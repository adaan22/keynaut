import { createHash, createHmac } from "node:crypto";
import type { AppliedMaskRule } from "@superbase/shared";

export function maskHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

export function maskToken(value: string): string {
  const digest = createHmac("sha256", "superbase-mask-token").update(value).digest("hex").slice(0, 12);
  return `tok_${digest}`;
}

export function maskEmail(value: string): string {
  const trimmed = value.trim();
  const at = trimmed.indexOf("@");
  if (at <= 0) return "a***@example.com";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1) || "example.com";
  const first = local[0] ?? "a";
  return `${first}***@${domain}`;
}

export function maskLast4(value: string): string {
  const compact = value.replace(/[\s-]/g, "");
  if (compact.length <= 4) return "****";
  return `****${compact.slice(-4)}`;
}

export function maskName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "***";
  const parts = trimmed.split(/\s+/);
  return parts.map((part) => (part.length === 0 ? part : `${part[0]}***`)).join(" ");
}

export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return "***-***-****";
  return `***-***-${digits.slice(-4)}`;
}

export function maskAddress(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "***";
  const parts = trimmed.split(/[,\s]+/).filter(Boolean);
  const tail = parts.at(-1);
  if (!tail || tail.length < 2 || parts.length < 2) return "***";
  return `*** ${tail}`;
}

export function maskDob(value: string): string {
  const match = value.match(/(19|20)\d{2}/);
  return match ? `****-**-${match[0]}` : "****-**-**";
}

export function maskValue(value: unknown, rule: AppliedMaskRule): unknown {
  if (value === null || value === undefined) return value;
  if (rule === "none") return value;
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  switch (rule) {
    case "email":
      return maskEmail(text);
    case "name":
      return maskName(text);
    case "last4":
      return maskLast4(text);
    case "phone":
      return maskPhone(text);
    case "address":
      return maskAddress(text);
    case "dob":
      return maskDob(text);
    case "redact":
      return "***";
    case "hash":
      return maskHash(text);
    case "token":
      return maskToken(text);
    default:
      return value;
  }
}
