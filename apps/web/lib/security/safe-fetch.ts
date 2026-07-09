import { lookup as dnsLookup } from "node:dns/promises";
import { isIPv6 } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { isPrivateOrReservedIp } from "./ip";

// IMPORTANT: Node's global `fetch` is powered by an internally-bundled
// undici build that is a DIFFERENT instance from the `undici` npm package.
// Passing a `dispatcher` (Agent) created from the npm package into the
// global fetch fails at runtime ("invalid onRequestStart method") because
// their internal handler protocols don't match — confirmed empirically,
// this is not documented anywhere obvious. The pinned-IP Agent below only
// works when paired with undici's OWN `fetch` export, as used here.

// SSRF defense for server-side fetches triggered by user-supplied URLs
// (reference metadata lookups). Every layer from SECURITY_AND_RIGHTS.md
// "URL取得" is enforced here:
//   - allowlist of exact hostnames (not just a domain suffix check)
//   - https only, no embedded userinfo
//   - DNS resolved and validated BEFORE connecting, then the connection is
//     PINNED to that resolved address (see resolvePinnedAddress) — without
//     pinning, a DNS-rebinding attacker could pass the hostname check and
//     then have the *second* (connection-time) DNS lookup return a private
//     IP, since plain fetch()/dns resolution happens twice otherwise
//   - redirects are re-validated in full (hostname + DNS) on every hop, up
//     to a hop limit
//   - request timeout and response size cap

export const ALLOWED_HOSTNAMES = new Set([
  "www.youtube.com",
  "youtube.com",
  "youtu.be",
  "m.youtube.com",
  "www.tiktok.com",
  "tiktok.com",
]);

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_RESPONSE_BYTES = 2_000_000; // 2MB — metadata JSON/HTML only, never media

export class SafeFetchError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "SafeFetchError";
  }
}

// Synchronous checks that don't need the network: scheme, credentials,
// and the hostname allowlist. Split out so it's directly unit-testable
// without mocking DNS/network.
export function assertUrlIsAllowed(url: URL): void {
  if (url.protocol !== "https:") {
    throw new SafeFetchError("PROTOCOL_NOT_ALLOWED", `https以外のプロトコルは許可されていません: ${url.protocol}`);
  }
  if (url.username || url.password) {
    throw new SafeFetchError("USERINFO_NOT_ALLOWED", "URLにユーザー情報を含めることはできません");
  }
  if (!ALLOWED_HOSTNAMES.has(url.hostname.toLowerCase())) {
    throw new SafeFetchError("HOST_NOT_ALLOWED", `許可されていないドメインです: ${url.hostname}`);
  }
}

export type DnsLookupFn = typeof dnsLookup;

// Resolves the hostname and validates every returned address is public.
// Returns one validated address to pin the actual connection to, so the
// TLS/HTTP layer never performs its own (separately exploitable) lookup.
//
// `lookupFn` defaults to the real `dns.lookup` and is only ever overridden
// by tests. It exists as an explicit parameter — not a `vi.mock` of
// "node:dns/promises" — because that mock was verified NOT to intercept
// this module's own import in this project's vitest setup (the mocked
// named export never got called; DNS calls silently fell through to real
// resolution). Explicit injection sidesteps that uncertainty entirely.
export async function resolvePinnedAddress(
  hostname: string,
  lookupFn: DnsLookupFn = dnsLookup,
): Promise<{ address: string; family: 4 | 6 }> {
  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookupFn(hostname, { all: true, verbatim: true });
  } catch {
    throw new SafeFetchError("DNS_RESOLUTION_FAILED", `名前解決に失敗しました: ${hostname}`);
  }

  if (addresses.length === 0) {
    throw new SafeFetchError("DNS_RESOLUTION_FAILED", `名前解決に失敗しました: ${hostname}`);
  }

  for (const { address } of addresses) {
    if (isPrivateOrReservedIp(address)) {
      throw new SafeFetchError(
        "PRIVATE_IP_BLOCKED",
        `${hostname} がプライベート/予約済みアドレスに解決されました: ${address}`,
      );
    }
  }

  const first = addresses[0]!;
  return { address: first.address, family: isIPv6(first.address) ? 6 : 4 };
}

type UndiciResponse = Awaited<ReturnType<typeof undiciFetch>>;

async function readBodyWithLimit(response: UndiciResponse, maxBytes: number): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);

  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new SafeFetchError("RESPONSE_TOO_LARGE", "応答サイズが上限を超えました");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export type SafeFetchResult = {
  status: number;
  headers: UndiciResponse["headers"];
  body: Buffer;
  finalUrl: string;
};

// `extraConnectOptions` and `pinnedAddressOverride` exist ONLY so tests can
// exercise this pipeline against a real local HTTPS server:
//   - `extraConnectOptions` relaxes TLS validation for a throwaway
//     self-signed test cert.
//   - `pinnedAddressOverride` skips `resolvePinnedAddress`'s private-IP
//     check. This is necessary because a real local test server can only
//     bind to a loopback address, which `resolvePinnedAddress` correctly
//     (and deliberately) always rejects — that rejection is covered on its
//     own in resolvePinnedAddress's tests. These overrides let the
//     *mechanics* (Agent wiring, redirect handling, size cap, timeout) be
//     tested against real sockets without fighting the security check that
//     is verified separately.
// Production's `safeFetch()` below never passes anything here, so app code
// has no way to reach or weaken this.
async function fetchPinned(
  url: URL,
  redirectsLeft: number,
  extraConnectOptions: Record<string, unknown>,
  lookupFn: DnsLookupFn = dnsLookup,
  pinnedAddressOverride?: { address: string; family: 4 | 6 },
): Promise<SafeFetchResult> {
  assertUrlIsAllowed(url);

  const { address, family } =
    pinnedAddressOverride ?? (await resolvePinnedAddress(url.hostname, lookupFn));

  const agent = new Agent({
    connect: {
      // Node's custom-lookup contract: callback(err, address, family) by
      // default, or callback(err, [{address, family}]) when the caller
      // passes { all: true }. Handle both since undici's internal caller
      // convention isn't part of its public API contract.
      lookup: (_hostname, options, callback) => {
        if (options && (options as { all?: boolean }).all) {
          callback(null, [{ address, family }]);
        } else {
          callback(null, address, family);
        }
      },
      ...extraConnectOptions,
    },
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  // The agent (and its connection pool) must stay open for as long as we
  // still need to read the response body — closing it right after headers
  // arrive (as an earlier version of this function did, in its `finally`)
  // left the body stream unreadable and made callers hang until the outer
  // fetch timeout, which surfaced as a flaky-looking test rather than an
  // obvious error. Everything through the final body read now shares one
  // try/finally so cleanup only happens once we're truly done.
  try {
    let response: UndiciResponse;
    try {
      response = await undiciFetch(url, {
        dispatcher: agent,
        redirect: "manual",
        signal: controller.signal,
        headers: { "user-agent": "ai-video-studio-metadata-fetcher/1.0" },
      });
    } catch (err) {
      if (err instanceof SafeFetchError) throw err;
      throw new SafeFetchError("FETCH_FAILED", `取得に失敗しました: ${String(err)}`);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (redirectsLeft <= 0) {
        throw new SafeFetchError("TOO_MANY_REDIRECTS", "リダイレクトが多すぎます");
      }
      const location = response.headers.get("location");
      if (!location) {
        throw new SafeFetchError("INVALID_REDIRECT", "リダイレクト先が指定されていません");
      }
      const nextUrl = new URL(location, url);
      return await fetchPinned(
        nextUrl,
        redirectsLeft - 1,
        extraConnectOptions,
        lookupFn,
        pinnedAddressOverride,
      );
    }

    const contentLength = response.headers.get("content-length");
    if (contentLength && Number(contentLength) > MAX_RESPONSE_BYTES) {
      throw new SafeFetchError("RESPONSE_TOO_LARGE", "応答サイズが上限を超えました");
    }

    const body = await readBodyWithLimit(response, MAX_RESPONSE_BYTES);

    return { status: response.status, headers: response.headers, body, finalUrl: url.toString() };
  } finally {
    clearTimeout(timeout);
    await agent.close();
  }
}

export async function safeFetch(
  rawUrl: string,
  { redirectsLeft = MAX_REDIRECTS }: { redirectsLeft?: number } = {},
): Promise<SafeFetchResult> {
  return fetchPinned(new URL(rawUrl), redirectsLeft, {});
}

// Test-only seam — see `fetchPinned` doc comment above. Never import this
// from application code.
export const __unsafeTestOnly__ = { fetchPinned };
