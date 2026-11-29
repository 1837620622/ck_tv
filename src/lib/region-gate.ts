// 栏目门控：地区 + 口令。
// - 地区只认平台给出的国家（Pages 的平台上下文，或 Worker 的 request.cf）。
//   自己用 Node/Docker 部署时两者都没有；只有部署者确认前面的 Cloudflare 会覆盖 CF-IPCountry，
//   才设 GATE_TRUST_COUNTRY_HEADER=true 去读那个头。
// - 口令和签名密钥写在 gate-config.ts 里，不用环境变量。仓库是公开的，所以口令等于公开。
// - 通过口令后发的 cookie 是「签发时间.HMAC 签名」，服务端每次校验，7 天后失效。

import { countryOf } from './edge-country';
import {
  ADULT_SECTIONS_ENABLED,
  GATE_PASSWORD,
  GATE_SIGNING_KEY,
} from './gate-config';

export { countryOf };

export const GATE_COOKIE = 'cktv-gate';

// 通过口令后的有效期：7 天
export const GATE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

// 签发时间比服务器时间快出的秒数上限，超过的按伪造处理
const CLOCK_SKEW_SECONDS = 300;

// 中国大陆、香港、澳门、台湾
const BLOCKED_COUNTRIES = new Set(['CN', 'HK', 'MO', 'TW']);

type CfRequest = {
  cf?: { country?: string };
  headers?: { get(name: string): string | null };
};

export const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'private, no-store',
};

export function isForeignCountry(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code)) return false;
  if (code === 'XX' || code === 'T1') return false;
  return !BLOCKED_COUNTRIES.has(code);
}

// 栏目可见：总开关打开，并且是国外网络。
export function sectionAllowed(code: string): boolean {
  return ADULT_SECTIONS_ENABLED && isForeignCountry(code);
}

function readCookie(header: string | null, name: string): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    try {
      return decodeURIComponent(trimmed.slice(eq + 1));
    } catch {
      return '';
    }
  }
  return '';
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

// 先各自做 SHA-256 再逐位比较：两边长度不同也走完整比较，不会因为内容或长度提前返回。
async function sameSecret(left: string, right: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(left)),
    crypto.subtle.digest('SHA-256', encoder.encode(right)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) {
    diff |= x[i] ^ y[i];
  }
  return diff === 0;
}

function configuredPassword(): string {
  return GATE_PASSWORD.trim().toLowerCase();
}

function configuredSecret(): string {
  return GATE_SIGNING_KEY.trim();
}

async function sign(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(configuredSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toHex(new Uint8Array(mac));
}

export async function passwordMatches(code: string): Promise<boolean> {
  const expected = configuredPassword();
  if (!expected) return false;
  return sameSecret(code.trim().toLowerCase(), expected);
}

// 签发 cookie 的值：「签发时间（秒）.签名」。口令本身不进 cookie。
export async function issueGateCookie(
  now: number = Date.now()
): Promise<string> {
  const iat = Math.floor(now / 1000);
  const mac = await sign(`${GATE_COOKIE}:${iat}`);
  return `${iat}.${mac}`;
}

async function validGateCookie(value: string, now: number): Promise<boolean> {
  const dot = value.indexOf('.');
  if (dot <= 0) return false;
  const issued = value.slice(0, dot);
  if (!/^\d{1,12}$/.test(issued)) return false;
  const iat = Number(issued);
  const age = Math.floor(now / 1000) - iat;
  if (age < -CLOCK_SKEW_SECONDS || age > GATE_MAX_AGE_SECONDS) return false;
  const expected = await sign(`${GATE_COOKIE}:${iat}`);
  return sameSecret(value.slice(dot + 1), expected);
}

// 地区符合且 cookie 有效。地区不符时不看 cookie。
export async function gateOpen(
  request: CfRequest,
  now: number = Date.now()
): Promise<boolean> {
  if (!sectionAllowed(countryOf(request))) return false;
  const token = readCookie(request.headers?.get('cookie') || null, GATE_COOKIE);
  if (!token) return false;
  return validGateCookie(token, now);
}

// 地区不对是 region，口令或 cookie 不对是 gate。通过时返回 null。
export async function gateDenial(
  request: CfRequest
): Promise<'region' | 'gate' | null> {
  if (!sectionAllowed(countryOf(request))) return 'region';
  return (await gateOpen(request)) ? null : 'gate';
}

export async function gateDenyInit(request: CfRequest): Promise<{
  body: { error: 'region' | 'gate' };
  status: 403;
  headers: Record<string, string>;
} | null> {
  const why = await gateDenial(request);
  if (!why) return null;
  return {
    body: { error: why },
    status: 403,
    headers: { ...PRIVATE_HEADERS, 'x-ck-why': why },
  };
}
