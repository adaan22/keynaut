import type { Classification, CustomClassifier } from "@superbase/shared";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIN_COMPACT_RE = /^\d{9}$/;
const SIN_FORMATTED_RE = /^\d{3}-\d{3}-\d{3}$/;
const ACCOUNT_RE = /^\d{8,17}$/;
const PHONE_RE = /^(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}$/;
const DOB_RE = /^(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])(?:[T\s].*)?$/;
const ADDRESS_RE =
  /\d+\s+\S+\s+(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|court|ct)\b/i;

const EMAIL_NAME_RE = /(^|_)(e_?mail|email_address)(_|$)/i;
const NAME_NAME_RE =
  /(^|_)(first_name|last_name|full_name|given_name|surname|middle_name|customer_name|legal_name|display_name)(_|$)/i;
const USERNAME_RE = /(user_?name|filename|file_name|table_name|schema_name|login)/i;
const ACCOUNT_NAME_RE =
  /(^|_)(account_number|acct_no|acct_number|account_no|iban|routing_number|bank_account)(_|$)/i;
const SIN_NAME_RE = /(^|_)(sin|ssn|social_insurance|national_id)(_|$)/i;
const PHONE_NAME_RE = /(^|_)(phone|mobile|cell|telephone|tel)(_|$)/i;
const DOB_NAME_RE = /(^|_)(date_of_birth|dob|birth_date|birthdate|birthday)(_|$)/i;
const ADDRESS_NAME_RE =
  /(^|_)(street_address|address_line_?\d*|mailing_address|home_address|postal_code|zip_code|address)(_|$)/i;

export function luhnValid(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function looksLikeEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function looksLikeSin(value: string): boolean {
  const trimmed = value.trim();
  const compact = trimmed.replace(/-/g, "");
  if (!(SIN_COMPACT_RE.test(compact) && (SIN_FORMATTED_RE.test(trimmed) || SIN_COMPACT_RE.test(trimmed)))) {
    return false;
  }
  if (compact[0] === "0" && !luhnValid(compact)) return false;
  return luhnValid(compact);
}

export function looksLikePhone(value: string): boolean {
  const trimmed = value.trim();
  if (!PHONE_RE.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function looksLikeDob(value: string): boolean {
  return DOB_RE.test(value.trim());
}

export function looksLikeAddress(value: string): boolean {
  return ADDRESS_RE.test(value.trim());
}

export function looksLikeAccount(value: string): boolean {
  const compact = value.replace(/[\s-]/g, "");
  return ACCOUNT_RE.test(compact) && !looksLikeSin(value) && !looksLikePhone(value);
}

function ratio(samples: string[], predicate: (value: string) => boolean): number {
  const usable = samples.filter((s) => s.trim().length > 0);
  if (usable.length === 0) return 0;
  const hits = usable.filter(predicate).length;
  return hits / usable.length;
}

export type ClassifierRule = Pick<
  CustomClassifier,
  "matchKind" | "pattern" | "classification" | "confidence"
>;

export type ClassifyResult = {
  classification: Classification;
  confidence: number;
  source: "builtin" | "custom";
};

const CUSTOM_VALUE_RATIO = 0.6;

function compilePattern(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern, "i");
  } catch {
    return null;
  }
}

function matchCustomRule(
  columnName: string,
  samples: string[],
  rules: ClassifierRule[],
): ClassifyResult | null {
  for (const rule of rules) {
    const re = compilePattern(rule.pattern);
    if (!re) continue;
    if (rule.matchKind === "column_name") {
      if (re.test(columnName)) {
        return { classification: rule.classification, confidence: rule.confidence, source: "custom" };
      }
      continue;
    }
    const hits = ratio(samples, (value) => re.test(value));
    if (hits >= CUSTOM_VALUE_RATIO) {
      return {
        classification: rule.classification,
        confidence: Math.max(rule.confidence, hits),
        source: "custom",
      };
    }
  }
  return null;
}

export function classifyColumn(
  columnName: string,
  dataType: string,
  samples: string[],
  customRules: ClassifierRule[] = [],
): ClassifyResult {
  const custom = matchCustomRule(columnName, samples, customRules);
  if (custom) return custom;
  const builtin = classifyBuiltin(columnName, dataType, samples);
  return { ...builtin, source: "builtin" };
}

function classifyBuiltin(
  columnName: string,
  dataType: string,
  samples: string[],
): { classification: Classification; confidence: number } {
  const name = columnName.toLowerCase();

  if (EMAIL_NAME_RE.test(name) || name === "email") {
    const r = ratio(samples, looksLikeEmail);
    return { classification: "email", confidence: Math.max(0.85, r || 0) };
  }
  if (SIN_NAME_RE.test(name)) {
    const r = ratio(samples, looksLikeSin);
    return { classification: "sin", confidence: Math.max(0.8, r || 0) };
  }
  if (ACCOUNT_NAME_RE.test(name)) {
    return { classification: "account_number", confidence: 0.85 };
  }
  if (PHONE_NAME_RE.test(name)) {
    const r = ratio(samples, looksLikePhone);
    return { classification: "phone", confidence: Math.max(0.8, r || 0) };
  }
  if (DOB_NAME_RE.test(name) || (/date/.test(dataType) && /birth/.test(name))) {
    const r = ratio(samples, looksLikeDob);
    return { classification: "date_of_birth", confidence: Math.max(0.8, r || 0) };
  }
  if (ADDRESS_NAME_RE.test(name) && name !== "email_address") {
    const r = ratio(samples, looksLikeAddress);
    return { classification: "address", confidence: Math.max(0.75, r || 0) };
  }
  if (!USERNAME_RE.test(name) && (NAME_NAME_RE.test(name) || name === "name")) {
    return { classification: "name", confidence: 0.75 };
  }

  const emailRatio = ratio(samples, looksLikeEmail);
  if (emailRatio >= 0.6) return { classification: "email", confidence: emailRatio };

  const phoneRatio = ratio(samples, looksLikePhone);
  if (phoneRatio >= 0.6) return { classification: "phone", confidence: phoneRatio };

  const addressRatio = ratio(samples, looksLikeAddress);
  if (addressRatio >= 0.6) return { classification: "address", confidence: addressRatio };

  const sinRatio = ratio(samples, looksLikeSin);
  if (sinRatio >= 0.6) return { classification: "sin", confidence: sinRatio };

  const accountRatio = ratio(samples, looksLikeAccount);
  if (accountRatio >= 0.7 && /int|numeric|text|char|varchar/i.test(dataType)) {
    return { classification: "account_number", confidence: accountRatio };
  }

  return { classification: "none", confidence: 0 };
}
