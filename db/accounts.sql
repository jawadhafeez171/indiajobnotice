-- Accounts (8 Dec 2026, owner's choice): optional sign-in (Google, Auth.js) and saved jobs
-- kept with the account. Run once as the database owner (the agent's DATABASE_URL); safe to run again.
-- The site reaches these tables as role site_app (ACCOUNTS_DATABASE_URL), which can touch nothing else.
-- The role itself is made by hand: CREATE ROLE site_app LOGIN PASSWORD '...';

-- Auth.js Postgres adapter tables (names and columns as @auth/pg-adapter expects)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  email VARCHAR(255),
  "emailVerified" TIMESTAMPTZ,
  image TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users (lower(email));

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type VARCHAR(255) NOT NULL,
  provider VARCHAR(255) NOT NULL,
  "providerAccountId" VARCHAR(255) NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at BIGINT,
  id_token TEXT,
  scope TEXT,
  session_state TEXT,
  token_type TEXT,
  UNIQUE (provider, "providerAccountId")
);

CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires TIMESTAMPTZ NOT NULL,
  "sessionToken" VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_token (
  identifier TEXT NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  token TEXT NOT NULL,
  PRIMARY KEY (identifier, token)
);

-- saved jobs of signed-in users (job_id = the job's id or slug, as the browser list keeps it)
CREATE TABLE IF NOT EXISTS saved_jobs (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  job_id TEXT NOT NULL,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);

-- Supabase's public API sees none of it; site_app sees only these tables
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'accounts', 'sessions', 'verification_token', 'saved_jobs'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM PUBLIC', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE format('REVOKE ALL ON %I FROM anon', t); END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE format('REVOKE ALL ON %I FROM authenticated', t); END IF;
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO site_app', t);
    EXECUTE format('DROP POLICY IF EXISTS site_app_all ON %I', t);
    EXECUTE format('CREATE POLICY site_app_all ON %I FOR ALL TO site_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
GRANT USAGE, SELECT ON SEQUENCE users_id_seq, accounts_id_seq, sessions_id_seq TO site_app;

-- the email-code sign-in was dropped the same day (owner's choice)
DROP TABLE IF EXISTS auth_attempts;
