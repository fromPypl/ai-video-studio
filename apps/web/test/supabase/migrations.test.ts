import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Regression test for the incident where 0001_init.sql created `projects`
// and `profiles` with RLS policies but no table-level GRANT, producing
// "permission denied for table projects" (Postgres 42501) at runtime.
// RLS only filters rows a role may already touch; the role still needs a
// base GRANT first. This statically parses every migration file (in order)
// so a future migration that creates a table without granting it to
// `authenticated` fails at test time instead of in the browser.

const migrationsDir = path.resolve(__dirname, "../../../../supabase/migrations");

function loadMigrationsSql(): string {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return files.map((f) => readFileSync(path.join(migrationsDir, f), "utf8")).join("\n");
}

// Table names can be double-quoted in SQL (required for reserved words —
// `references` is one, hence public."references" in 0003_*.sql). An
// earlier version of this regex only matched bare \w+ identifiers and
// silently never checked the "references" table's grants at all — the
// grant existed, but nothing was verifying it. Both regexes below accept
// an optional pair of double quotes around the identifier so that gap
// can't recur silently.
const TABLE_NAME = `"?(\\w+)"?`;

function findCreatedTables(sql: string): string[] {
  const regex = new RegExp(`create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?public\\.${TABLE_NAME}`, "gi");
  const tables = new Set<string>();
  for (const match of sql.matchAll(regex)) {
    tables.add(match[1]!);
  }
  return [...tables];
}

function findAuthenticatedGrants(sql: string): Map<string, Set<string>> {
  const regex = new RegExp(
    `grant\\s+([a-z_,\\s]+?)\\s+on\\s+(?:table\\s+)?public\\.${TABLE_NAME}\\s+to\\s+([a-z_,\\s]+?);`,
    "gis",
  );
  const grants = new Map<string, Set<string>>();
  for (const match of sql.matchAll(regex)) {
    const roles = match[3]!.split(",").map((r) => r.trim().toLowerCase());
    if (!roles.includes("authenticated")) continue;

    const table = match[2]!;
    const privileges = match[1]!.split(",").map((p) => p.trim().toLowerCase());
    const existing = grants.get(table) ?? new Set<string>();
    privileges.forEach((p) => existing.add(p));
    grants.set(table, existing);
  }
  return grants;
}

describe("supabase migrations grant hygiene", () => {
  const sql = loadMigrationsSql();
  const createdTables = findCreatedTables(sql);
  const grantsByTable = findAuthenticatedGrants(sql);

  it("finds all tables created across every migration (regex sanity check)", () => {
    // A hardcoded, exhaustive list (not just arrayContaining a subset) so
    // that a table name the regex fails to match — like the earlier
    // silent miss on the quoted "references" identifier — shows up as a
    // length/content mismatch here instead of just quietly not being
    // checked by the test below.
    expect(createdTables.sort()).toEqual([
      "assets",
      "profiles",
      "projects",
      "references",
      "revisions",
      "scenes",
      "style_analyses",
    ]);
  });

  it.each(createdTables)("grants the authenticated role SELECT on public.%s", (table) => {
    const privileges = grantsByTable.get(table);
    expect(
      privileges,
      `public.${table} is created by a migration but no "grant ... on public.${table} to authenticated" ` +
        `was found across supabase/migrations/*.sql. RLS policies alone are not enough — this reproduces ` +
        `the "permission denied for table ${table}" (42501) incident.`,
    ).toBeDefined();
    expect(privileges?.has("select")).toBe(true);
  });

  it("grants USAGE on schema public to authenticated", () => {
    const hasSchemaUsage = /grant\s+usage\s+on\s+schema\s+public\s+to\s+[a-z_,\s]*authenticated/is.test(
      sql,
    );
    expect(hasSchemaUsage).toBe(true);
  });
});
