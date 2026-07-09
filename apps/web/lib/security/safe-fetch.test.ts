import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { RequestListener } from "node:http";
import type { DnsLookupFn } from "@/lib/security/safe-fetch";
import {
  ALLOWED_HOSTNAMES,
  SafeFetchError,
  assertUrlIsAllowed,
  resolvePinnedAddress,
  __unsafeTestOnly__,
} from "@/lib/security/safe-fetch";

// `resolvePinnedAddress`/`fetchPinned` take an explicit `lookupFn`
// parameter rather than relying on `vi.mock("node:dns/promises")` — that
// mock was tried first and verified NOT to intercept safe-fetch.ts's own
// import of the Node built-in in this project's vitest setup (the mocked
// fn's call count stayed 0 while production code silently fell through to
// real DNS resolution, which made several assertions pass for the wrong
// reason). Dependency injection sidesteps that footgun entirely.
function fakeLookup(addresses: { address: string; family: number }[]): DnsLookupFn {
  return vi.fn().mockResolvedValue(addresses) as unknown as DnsLookupFn;
}

function failingLookup(): DnsLookupFn {
  return vi.fn().mockRejectedValue(new Error("ENOTFOUND")) as unknown as DnsLookupFn;
}

const FIXTURES_DIR = path.resolve(__dirname, "../../test/fixtures");
const TLS_CERT = fs.readFileSync(path.join(FIXTURES_DIR, "tls-cert.pem"));
const TLS_KEY = fs.readFileSync(path.join(FIXTURES_DIR, "tls-key.pem"));

describe("assertUrlIsAllowed", () => {
  it("accepts an allowlisted https host", () => {
    expect(() => assertUrlIsAllowed(new URL("https://www.youtube.com/watch?v=abc"))).not.toThrow();
  });

  it("rejects non-https protocols", () => {
    expect(() => assertUrlIsAllowed(new URL("http://www.youtube.com/watch?v=abc"))).toThrow(
      SafeFetchError,
    );
  });

  it("rejects URLs carrying userinfo", () => {
    expect(() =>
      assertUrlIsAllowed(new URL("https://user:pass@www.youtube.com/watch?v=abc")),
    ).toThrow(SafeFetchError);
  });

  it("rejects hosts outside the allowlist", () => {
    expect(() => assertUrlIsAllowed(new URL("https://evil.example.com/"))).toThrow(SafeFetchError);
  });

  it("rejects lookalike hosts (suffix/subdomain tricks)", () => {
    expect(() => assertUrlIsAllowed(new URL("https://www.youtube.com.evil.example.com/"))).toThrow(
      SafeFetchError,
    );
    expect(() => assertUrlIsAllowed(new URL("https://notyoutube.com/"))).toThrow(SafeFetchError);
  });
});

describe("resolvePinnedAddress", () => {
  it("rejects a hostname that resolves to a private IP (10.x)", async () => {
    await expect(
      resolvePinnedAddress("internal.example.com", fakeLookup([{ address: "10.0.0.5", family: 4 }])),
    ).rejects.toThrow(SafeFetchError);
  });

  it("rejects the cloud metadata link-local address (169.254.169.254)", async () => {
    await expect(
      resolvePinnedAddress(
        "metadata.example.com",
        fakeLookup([{ address: "169.254.169.254", family: 4 }]),
      ),
    ).rejects.toThrow(SafeFetchError);
  });

  it("rejects loopback IPv6 (::1)", async () => {
    await expect(
      resolvePinnedAddress("localhost-ish.example.com", fakeLookup([{ address: "::1", family: 6 }])),
    ).rejects.toThrow(SafeFetchError);
  });

  it("rejects if ANY resolved address is private, even when others are public (DNS rebinding / multi-A defense)", async () => {
    await expect(
      resolvePinnedAddress(
        "mixed.example.com",
        fakeLookup([
          { address: "8.8.8.8", family: 4 },
          { address: "127.0.0.1", family: 4 },
        ]),
      ),
    ).rejects.toThrow(SafeFetchError);
  });

  it("accepts a hostname that resolves to a public IP", async () => {
    const result = await resolvePinnedAddress(
      "public.example.com",
      fakeLookup([{ address: "8.8.8.8", family: 4 }]),
    );
    expect(result).toEqual({ address: "8.8.8.8", family: 4 });
  });

  it("wraps DNS resolution failures in SafeFetchError", async () => {
    await expect(resolvePinnedAddress("nowhere.example.com", failingLookup())).rejects.toThrow(
      SafeFetchError,
    );
  });

  it("actually uses the real dns.lookup by default (no lookupFn passed)", async () => {
    // Sanity check for the default parameter itself: an obviously-bogus
    // TLD should fail real DNS resolution, proving `resolvePinnedAddress()`
    // without an override still calls something real rather than a stub.
    await expect(resolvePinnedAddress("this-should-not-exist.invalid-tld-zzz")).rejects.toThrow(
      SafeFetchError,
    );
  });
});

// These run the FULL pipeline (allowlist -> DNS pin -> undici fetch with
// the pinned Agent -> redirect/size/timeout handling) against a real local
// HTTPS server, so a wiring mistake like the undici/global-fetch dispatcher
// mismatch discovered while building this (see safe-fetch.ts's top comment)
// shows up as a failing test instead of a silent no-op in production.
describe("safeFetch pipeline (real local HTTPS server, self-signed test cert)", () => {
  let server: https.Server;
  let port: number;
  const testHostname = "safe-fetch-test.invalid";

  beforeEach(() => {
    ALLOWED_HOSTNAMES.add(testHostname);
  });

  afterEach(async () => {
    ALLOWED_HOSTNAMES.delete(testHostname);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function startServer(handler: RequestListener) {
    server = https.createServer({ cert: TLS_CERT, key: TLS_KEY }, handler);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  }

  const loopbackLookup = () => fakeLookup([{ address: "127.0.0.1", family: 4 }]);

  // Bypasses resolvePinnedAddress's private-IP check via pinnedAddressOverride
  // (see safe-fetch.ts's comment on fetchPinned) so these tests exercise the
  // Agent/redirect/size-cap/timeout mechanics against a real loopback
  // server, without re-litigating "is 127.0.0.1 private" — that's already
  // covered exhaustively in the resolvePinnedAddress describe block above.
  async function fetchViaTestSeam(url: string, redirectsLeft = 3) {
    return __unsafeTestOnly__.fetchPinned(
      new URL(url),
      redirectsLeft,
      { ca: [TLS_CERT] },
      undefined,
      { address: "127.0.0.1", family: 4 },
    );
  }

  it("fetches successfully end-to-end through the real pinned-Agent + undici fetch path", async () => {
    await startServer((_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });

    const result = await fetchViaTestSeam(`https://${testHostname}:${port}/oembed`);
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body.toString("utf8"))).toEqual({ ok: true });
  });

  it("rejects when the pinned DNS resolution is private, even though the hostname is allowlisted", async () => {
    await startServer((_req, res) => res.end("should never be reached"));

    // 127.0.0.1 IS private/reserved, so even an allowlisted hostname must
    // be rejected once DNS resolves there — exercised through the same
    // `fetchPinned` production code `safeFetch()` itself calls, just with
    // an injected lookup result instead of a real DNS round-trip.
    await expect(
      __unsafeTestOnly__.fetchPinned(
        new URL(`https://${testHostname}:${port}/`),
        3,
        {},
        loopbackLookup(),
      ),
    ).rejects.toThrow(SafeFetchError);
  });

  it("follows a same-allowlist redirect and re-validates the target", async () => {
    let hits = 0;
    await startServer((req, res) => {
      hits += 1;
      if (req.url === "/start") {
        res.writeHead(302, { location: `https://${testHostname}:${port}/final` });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("final destination");
    });

    const result = await fetchViaTestSeam(`https://${testHostname}:${port}/start`);
    expect(result.body.toString("utf8")).toBe("final destination");
    expect(hits).toBe(2);
  });

  it("gives up after too many redirects", async () => {
    await startServer((req, res) => {
      res.writeHead(302, { location: `https://${testHostname}:${port}${req.url}` });
      res.end();
    });

    await expect(fetchViaTestSeam(`https://${testHostname}:${port}/loop`, 3)).rejects.toThrow(
      /リダイレクトが多すぎます/,
    );
  });

  it("rejects a redirect Location that points outside the allowlist", async () => {
    await startServer((_req, res) => {
      res.writeHead(302, { location: "https://evil.example.com/steal" });
      res.end();
    });

    await expect(fetchViaTestSeam(`https://${testHostname}:${port}/start`)).rejects.toThrow(
      SafeFetchError,
    );
  });

  it("enforces the response size cap even without a Content-Length header", async () => {
    await startServer((_req, res) => {
      res.writeHead(200, { "content-type": "application/octet-stream" });
      const chunk = Buffer.alloc(512 * 1024, "a");
      let sent = 0;
      const interval = setInterval(() => {
        if (sent >= 4 * 1024 * 1024) {
          clearInterval(interval);
          res.end();
          return;
        }
        res.write(chunk);
        sent += chunk.length;
      }, 0);
    });

    await expect(fetchViaTestSeam(`https://${testHostname}:${port}/big`)).rejects.toThrow(
      /応答サイズが上限を超えました/,
    );
  });

  it("times out against a server that never responds", async () => {
    await startServer(() => {
      // never call res.end() — simulates a hung upstream
    });

    await expect(fetchViaTestSeam(`https://${testHostname}:${port}/hang`)).rejects.toThrow(
      SafeFetchError,
    );
  }, 10_000);
});
