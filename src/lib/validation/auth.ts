export interface PasswordCriteria {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  noSpaces: boolean;
}

const NAME_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s'-]{1,49}$/;
const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function validatePersonName(
  value: string,
  label: string,
): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (trimmed.length > 50) return `${label} cannot exceed 50 characters.`;
  if (!NAME_PATTERN.test(trimmed)) {
    return `${label} may only contain letters, spaces, hyphens, or apostrophes.`;
  }
  return undefined;
}

export function validateEmailAddress(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Email address is required.";
  if (trimmed.length > 254) return "Email address is too long.";
  if (/\s/.test(trimmed) || !EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address (e.g. name@company.com).";
  }
  const domainPart = trimmed.split("@")[1] ?? "";
  const tld = domainPart.split(".").pop() ?? "";
  if (tld.length < 2) {
    return "Enter a valid email domain.";
  }
  return undefined;
}

export function evaluatePasswordCriteria(password: string): PasswordCriteria {
  return {
    minLength: password.length >= 8 && password.length <= 128,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9\s]/.test(password),
    noSpaces: password.length > 0 && !/\s/.test(password),
  };
}

export function validateStrongPassword(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password cannot exceed 128 characters.";

  const c = evaluatePasswordCriteria(password);
  if (!c.hasUppercase || !c.hasLowercase || !c.hasNumber || !c.hasSpecial) {
    return "Include uppercase, lowercase, a number, and a special character.";
  }
  return undefined;
}

export function validateLoginPassword(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  return undefined;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return "Confirm your password.";
  if (confirmPassword !== password) return "Passwords do not match.";
  return undefined;
}

export function sanitizeInternalNextPath(candidate: string | null): string {
  if (!candidate) return "/dashboard";
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/dashboard";
  }
  return candidate;
}
