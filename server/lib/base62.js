const ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function base62Encode(n) {
  let value = BigInt(n);
  if (value === 0n) return ALPHABET[0];
  let out = "";
  while (value > 0n) {
    out = ALPHABET[Number(value % 62n)] + out;
    value /= 62n;
  }
  return out;
}

export function isValidShortcode(code) {
  return /^[0-9a-zA-Z-]{1,16}$/.test(code);
}