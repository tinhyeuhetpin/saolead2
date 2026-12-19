// Neon Marketplace connections can use a custom variable prefix. Preserve
// DATABASE_URL for other hosts and local development without copying secrets.
export function resolveDatabaseUrl(env: Readonly<Record<string, string | undefined>>): string | undefined {
  return env.SAOLEAD_DATABASE_URL?.trim() || env.DATABASE_URL?.trim() || undefined;
}
