const MAX_EMAIL_LEN = 254;
const MAX_NAME_LEN = 100;
/** OWASP-style baseline: length + character classes (not "8 chars" alone). */
const MIN_PASSWORD_LEN = 12;

const HAS_UPPER = /[A-Z]/;
const HAS_LOWER = /[a-z]/;
const HAS_DIGIT = /[0-9]/;
/** Symbol = not a letter, digit, or space (avoids "passphrase with spaces" counting as special). */
const HAS_SYMBOL = /[^A-Za-z0-9\s]/;

/**
 * Returns the first unmet rule message, or null if the password is acceptable.
 */
export function getPasswordStrengthHint(pwd: string): string | null {
  if (pwd.length < MIN_PASSWORD_LEN) {
    return `At least ${MIN_PASSWORD_LEN} characters.`;
  }
  if (!HAS_UPPER.test(pwd)) {
    return "Add an uppercase letter (A–Z).";
  }
  if (!HAS_LOWER.test(pwd)) {
    return "Add a lowercase letter (a–z).";
  }
  if (!HAS_DIGIT.test(pwd)) {
    return "Add a number (0–9).";
  }
  if (!HAS_SYMBOL.test(pwd)) {
    return "Add a symbol (e.g. ! @ # $).";
  }
  return null;
}

export function isPasswordStrong(pwd: string): boolean {
  return getPasswordStrengthHint(pwd) === null;
}

/** Sensible pattern for app sign-up: local@domain with at least one dot in domain. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * After trimming, returns normalized email (lowercase) or null if invalid/empty.
 */
export function normalizeEmailOrNull(raw: string): string | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  if (t.length > MAX_EMAIL_LEN) return null;
  if (!EMAIL_RE.test(t)) return null;
  return t;
}

export function isValidEmailUserInput(raw: string): boolean {
  return normalizeEmailOrNull(raw) !== null;
}

/**
 * When the field is non-empty, surface why it still fails (for inline hints on mobile).
 */
export function getEmailFieldHintIfAny(raw: string): string | null {
  if (!raw.trim()) return null;
  const t = raw.trim();
  if (t.length > MAX_EMAIL_LEN) return "That email is too long.";
  if (!EMAIL_RE.test(t)) return "Use a valid email, like you@example.com";
  return null;
}

export function getEmailFieldHintForDisplay(
  raw: string,
  ctx: { emailTouched: boolean; submitAttempted: boolean },
): string | null {
  if (!ctx.emailTouched && !ctx.submitAttempted) return null;
  return getEmailFieldHintIfAny(raw);
}

/**
 * For submit/alert/banner: full message including empty.
 */
export function getEmailErrorMessageForSubmit(raw: string): string | null {
  const t = raw.trim();
  if (!t) return "Enter your email address.";
  if (t.length > MAX_EMAIL_LEN) return "That email is too long.";
  if (!EMAIL_RE.test(t)) return "Enter a valid email address.";
  return null;
}

/** No inline nags for last name until the user has left the last field or tried to sign up. */
export type NameHintContext = {
  firstTouched: boolean;
  lastTouched: boolean;
  submitAttempted: boolean;
};

export function getNameRowHintForDisplay(
  firstName: string,
  lastName: string,
  ctx: NameHintContext,
): string | null {
  const f = firstName.trim();
  const l = lastName.trim();
  if (f.length > MAX_NAME_LEN || l.length > MAX_NAME_LEN) {
    if (f || l) return `Use at most ${MAX_NAME_LEN} characters per name.`;
  }
  if (!f && !l) return null;
  if (!f) {
    if (l && (ctx.firstTouched || ctx.submitAttempted)) return "Add your first name.";
    return null;
  }
  if (!l) {
    if (ctx.lastTouched || ctx.submitAttempted) return "Add your last name.";
  }
  return null;
}

export function getNameSubmitError(firstName: string, lastName: string): string | null {
  const f = firstName.trim();
  const l = lastName.trim();
  if (!f && !l) {
    return "Add your first and last name.";
  }
  if (!f) return "Enter your first name.";
  if (!l) return "Enter your last name.";
  if (f.length > MAX_NAME_LEN || l.length > MAX_NAME_LEN) {
    return `Use at most ${MAX_NAME_LEN} characters per name.`;
  }
  return null;
}

export function isRegisterNameOk(firstName: string, lastName: string): boolean {
  return getNameSubmitError(firstName, lastName) === null;
}

export type PasswordHintContext = {
  passwordTouched: boolean;
  confirmTouched: boolean;
  submitAttempted: boolean;
};

export function getPasswordFieldHints(
  password: string,
  confirm: string,
  ctx: PasswordHintContext,
): { password: string | null; confirm: string | null } {
  let p: string | null = null;
  let c: string | null = null;
  if (password.length > 0 && (ctx.passwordTouched || ctx.submitAttempted)) {
    p = getPasswordStrengthHint(password);
  }
  if (confirm.length > 0 && password !== confirm) {
    if (ctx.confirmTouched || ctx.submitAttempted) {
      c = "Does not match the password above.";
    }
  }
  return { password: p, confirm: c };
}

export function canRegisterSubmit(
  firstName: string,
  lastName: string,
  email: string,
  password: string,
  passwordConfirm: string,
): boolean {
  if (!isRegisterNameOk(firstName, lastName)) return false;
  if (getEmailErrorMessageForSubmit(email) !== null) return false;
  if (!isPasswordStrong(password)) return false;
  if (password !== passwordConfirm) return false;
  return true;
}

export function getRegisterPasswordSubmitError(password: string, passwordConfirm: string): string | null {
  const strength = getPasswordStrengthHint(password);
  if (strength) {
    return strength;
  }
  if (password !== passwordConfirm) {
    return "Both password fields must match.";
  }
  return null;
}

/** iOS strong-password generator — keep rules aligned with `getPasswordStrengthHint`. */
const IOS_PASSWORD_RULES =
  "minlength: 12; max-length: 128; required: lower, upper, digit, special;";

export const AUTH_VALIDATION = {
  maxEmailLength: MAX_EMAIL_LEN,
  maxNameLength: MAX_NAME_LEN,
  minPasswordLength: MIN_PASSWORD_LEN,
  iosPasswordRules: IOS_PASSWORD_RULES,
} as const;
