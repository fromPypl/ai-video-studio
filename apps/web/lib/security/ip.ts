// Classifies IPv4/IPv6 addresses as private/reserved (i.e. not safe for the
// server to fetch on a user's behalf). Hand-rolled rather than a dependency
// so the exact ranges are visible and directly covered by tests — this is
// the single most security-critical function in the SSRF defense, so it is
// worth being able to fully audit in one file.
//
// References: RFC 1918, RFC 4193, RFC 3927/4291, RFC 6598, RFC 5737.

const IPV4_PRIVATE_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // RFC1918
  ["100.64.0.0", 10], // CGNAT (RFC6598)
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local — includes the 169.254.169.254 cloud metadata endpoint
  ["172.16.0.0", 12], // RFC1918
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.168.0.0", 16], // RFC1918
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    result = (result << 8) | n;
  }
  return result >>> 0;
}

function isIpv4InCidr(ip: string, cidr: string, prefixLength: number): boolean {
  const ipInt = ipv4ToInt(ip);
  const cidrInt = ipv4ToInt(cidr);
  if (ipInt === null || cidrInt === null) return false;
  if (prefixLength === 0) return true;
  const mask = prefixLength === 32 ? 0xffffffff : (0xffffffff << (32 - prefixLength)) >>> 0;
  return (ipInt & mask) === (cidrInt & mask);
}

function isPrivateIpv4(ip: string): boolean {
  return IPV4_PRIVATE_RANGES.some(([cidr, prefix]) => isIpv4InCidr(ip, cidr, prefix));
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();

  if (ip === "::1") return true; // loopback
  if (ip === "::") return true; // unspecified

  // IPv4-mapped / IPv4-compatible addresses embed a v4 address that must be
  // checked too — otherwise "::ffff:169.254.169.254" would sail through an
  // IPv6-only check.
  const v4MappedMatch = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4MappedMatch) return isPrivateIpv4(v4MappedMatch[1]!);

  const v4CompatMatch = ip.match(/^::(\d+\.\d+\.\d+\.\d+)$/);
  if (v4CompatMatch) return isPrivateIpv4(v4CompatMatch[1]!);

  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true; // link-local fe80::/10
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true; // unique local fc00::/7
  if (/^ff/.test(ip)) return true; // multicast ff00::/8

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (ip.includes(":")) return isPrivateIpv6(ip);
  return isPrivateIpv4(ip);
}
