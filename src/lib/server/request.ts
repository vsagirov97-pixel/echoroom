import "server-only";

/**
 * Client IP as seen by the reverse proxy (first X-Forwarded-For entry). Only ever stored hashed.
 * An IPv6 address is cut to its /64 network: one customer gets a whole /64, so limits per full address
 * could be avoided by changing it for every request.
 */
export function ipFrom(headers: Headers) {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip; // IPv4, also written as ::ffff:1.2.3.4
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export function clientIp(req: Request) {
  return ipFrom(req.headers);
}

/** Rejects cross-site form posts: browsers always send Origin on POST. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (tests, curl) — still rate-limited
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Reads a JSON body with a size cap. */
export async function readJson(req: Request, maxBytes = 32_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("payload_too_large");
  return JSON.parse(text);
}
