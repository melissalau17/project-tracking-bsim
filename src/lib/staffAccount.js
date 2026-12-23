const RANDOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export const GROUPED_ROLE_CODES = new Set(["DBG_OFFICER", "ASMEN", "PIC_ASESMEN"]);

export function emailNameOf(email) {
  return String(email || "")
    .trim()
    .toLowerCase()
    .split("@")[0];
}

function randomSuffix(length) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < length; i += 1) {
    suffix += RANDOM_CHARS[bytes[i] % RANDOM_CHARS.length];
  }
  return suffix;
}

/** Default staff password: email local-part plus 3 to 5 random characters. */
export function defaultStaffPassword(email) {
  const name = emailNameOf(email) || "staff";
  const extra = 3 + Math.floor(Math.random() * 3);
  let password = `${name}${randomSuffix(extra)}`;
  while (password.length < 8) {
    password += randomSuffix(1);
  }
  return password;
}

export function roleNeedsHomeUnit(roleCode) {
  return GROUPED_ROLE_CODES.has(roleCode);
}

export function rolesNeedHomeUnit(roleCodes = []) {
  return (roleCodes || []).some((code) => roleNeedsHomeUnit(code));
}

export function staffUnitLabel(unit, roleCodes = []) {
  if (unit?.code || unit?.name) {
    return [unit.code, unit.name].filter(Boolean).join(" · ");
  }
  return rolesNeedHomeUnit(roleCodes) ? "Unit belum diatur" : "Lintas unit";
}
