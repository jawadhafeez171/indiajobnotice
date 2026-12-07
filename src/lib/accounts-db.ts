import { Pool } from "pg";

// Accounts (8 Dec 2026, owner's choice): users, sign-in codes and saved jobs, reached as role site_app
// (ACCOUNTS_DATABASE_URL, db/accounts.sql), which can touch those tables only. One small pool per server
// instance; Supabase's pooler (transaction mode) does the real pooling.
let pool: Pool | undefined;

export function accountsPool(): Pool {
  const url = process.env.ACCOUNTS_DATABASE_URL;
  // made when the auth module loads (also while building); without the address only a query fails, not the build
  if (!url && !pool) console.warn("ACCOUNTS_DATABASE_URL is not set: sign-in will not work");
  // Supabase's pooler certificate is signed by Supabase's own CA, which Node does not carry
  pool ??= new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 3, idleTimeoutMillis: 20_000 });
  return pool;
}

/** Saved-job ids as the browser list keeps them: short, unique, at most 500. */
export function cleanIds(ids: unknown): string[] | null {
  if (!Array.isArray(ids)) return null;
  const out: string[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !id || id.length > 200) return null;
    if (!out.includes(id)) out.push(id);
  }
  return out.slice(0, 500);
}

