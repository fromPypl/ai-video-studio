import { describe, expect, it, vi } from "vitest";
import { safeFetch, SafeFetchError } from "@/lib/security/safe-fetch";

// Deliberately isolated in its own file/single test. Verified empirically
// (see the debugging trail in ADR-0002) that when a `vi.fn().mockImplementation`
// which throws runs in a file alongside OTHER tests that use the same
// mocked module with resolved values, Vitest 2.1.9 reports a spurious
// "unhandled rejection" failure even though the code under test correctly
// catches and wraps the error (confirmed via explicit try/catch + logging
// during investigation). A single-test file sidesteps that environment
// quirk entirely; this is a workaround for a test-runner interaction, not
// a change in what's being verified.
vi.mock("@/lib/security/safe-fetch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/safe-fetch")>();
  return { ...actual, safeFetch: vi.fn() };
});

describe("oEmbed metadata provider — wraps any safeFetch failure", () => {
  it("wraps a thrown SafeFetchError (e.g. SSRF-blocked) into MetadataUnavailableError", async () => {
    const mockedSafeFetch = vi.mocked(safeFetch);
    mockedSafeFetch.mockImplementation(async () => {
      throw new SafeFetchError("HOST_NOT_ALLOWED", "blocked");
    });

    const { youtubeMetadataProvider } = await import("./youtube-metadata-provider");
    const { MetadataUnavailableError } = await import("./metadata-provider");

    await expect(
      youtubeMetadataProvider.fetch(new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ")),
    ).rejects.toThrow(MetadataUnavailableError);
  });
});
