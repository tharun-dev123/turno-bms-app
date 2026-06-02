/**
 * Minimal, dependency-free JWT decoding.
 *
 * The battery backend issues a Bearer JWT on login (password + OTP exchange).
 * We decode the payload client-side purely to read identity claims for the
 * profile/session — we do NOT verify the signature here (the server does that
 * on every authenticated request). Never trust these claims for authz.
 */

export type JwtClaims = {
  sub?: string;
  uuid?: string;
  userId?: string | number;
  role?: string;
  name?: string;
  username?: string;
  mobile?: string;
  phone?: string;
  email?: string;
  address?: string;
  exp?: number; // seconds since epoch
  iat?: number;
  [key: string]: unknown;
};

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Decode a base64 (standard or url-safe) string to a UTF-8 string without
 * relying on `atob`/`Buffer`, neither of which is guaranteed in the RN/Hermes
 * runtime. Handles missing padding.
 */
function base64ToUtf8(input: string): string | null {
  let str = input.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4 !== 0) str += '=';

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i]!;
    if (ch === '=') break;
    const val = B64_CHARS.indexOf(ch);
    if (val === -1) continue; // skip stray whitespace/newlines
    buffer = (buffer << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }

  // Decode UTF-8 bytes to a JS string.
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++]!;
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if (b0 >= 0xc0 && b0 < 0xe0) {
      const b1 = bytes[i++]! & 0x3f;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
    } else if (b0 >= 0xe0 && b0 < 0xf0) {
      const b1 = bytes[i++]! & 0x3f;
      const b2 = bytes[i++]! & 0x3f;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
    } else {
      const b1 = bytes[i++]! & 0x3f;
      const b2 = bytes[i++]! & 0x3f;
      const b3 = bytes[i++]! & 0x3f;
      const cp = ((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3;
      const off = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (off >> 10), 0xdc00 + (off & 0x3ff));
    }
  }
  return out;
}

/**
 * Decode the payload segment of a JWT. Returns null on any malformed input
 * rather than throwing, so callers can treat it as "no claims available".
 */
export function decodeJwt(token: string | null | undefined): JwtClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length < 2 || !parts[1]) return null;
  try {
    const json = base64ToUtf8(parts[1]);
    if (!json) return null;
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as JwtClaims;
  } catch {
    return null;
  }
}

/**
 * True when the token carries an `exp` claim that is in the past.
 * Tokens without an `exp` claim are treated as not-expired (server decides).
 */
export function isJwtExpired(token: string | null | undefined, nowMs: number = Date.now()): boolean {
  const claims = decodeJwt(token);
  if (!claims || typeof claims.exp !== 'number') return false;
  return claims.exp * 1000 <= nowMs;
}
