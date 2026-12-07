using Dapper;

namespace Oms.Api.Data;

/// <summary>
/// Closes the database to every client except this API. On Supabase, tables in the public schema are
/// reachable through the Data API with the anon/authenticated roles; the API itself connects as the
/// table owner, which row-level security does not restrict (no FORCE), so this changes nothing for it.
/// Runs after every EnsureSchema step so tables created at start-up are covered too.
/// The same SQL is at the end of db/supabase_init.sql.
/// </summary>
public static class DatabaseLockdown
{
    public const string Sql = """
        DO $$
        DECLARE
          t record;
          r text;
        BEGIN
          -- Row-level security with no policies: only the owner (this API) can read or write.
          -- Tables owned by another role are skipped, so the API can never lock itself out.
          FOR t IN SELECT tablename FROM pg_tables
                   WHERE schemaname = 'public' AND tableowner = current_user AND NOT rowsecurity
          LOOP
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
          END LOOP;

          -- Supabase's client roles get no table access at all (they exist only on Supabase).
          FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
              EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
              EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
              BEGIN
                EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
                EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
              EXCEPTION WHEN insufficient_privilege THEN
                RAISE WARNING 'Could not change default privileges for %', r;
              END;
            END IF;
          END LOOP;
        END $$;
        """;

    public static async Task EnsureAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        await conn.ExecuteAsync(Sql);

        var open = (await conn.QueryAsync<string>("""
            SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity ORDER BY tablename
            """)).ToList();
        if (open.Count > 0)
            app.Logger.LogWarning(
                "Row-level security is off for tables this API does not own: {Tables}", string.Join(", ", open));
    }
}
