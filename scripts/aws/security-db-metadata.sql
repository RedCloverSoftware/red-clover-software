-- Optional: run only through an existing approved connection to the intended DB.
-- Catalog metadata only: no password catalog, secret values or application rows.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '1s';

SELECT current_database() AS database, current_user AS current_role,
       session_user AS session_role, current_setting('server_version') AS postgres_version;

SELECT ssl, version, cipher, bits FROM pg_catalog.pg_stat_ssl WHERE pid = pg_backend_pid();

SELECT rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin,
       rolreplication, rolbypassrls, rolconnlimit
FROM pg_catalog.pg_roles WHERE rolname !~ '^pg_' ORDER BY rolname;

SELECT parent.rolname AS granted_role, child.rolname AS member_role, m.admin_option
FROM pg_catalog.pg_auth_members m
JOIN pg_catalog.pg_roles parent ON parent.oid = m.roleid
JOIN pg_catalog.pg_roles child ON child.oid = m.member
WHERE child.rolname !~ '^pg_'
ORDER BY parent.rolname, child.rolname;

SELECT n.nspname AS schema, pg_catalog.pg_get_userbyid(n.nspowner) AS owner, n.nspacl AS grants
FROM pg_catalog.pg_namespace n
WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' ORDER BY n.nspname;

SELECT n.nspname AS schema, c.relname AS object, c.relkind AS kind,
       pg_catalog.pg_get_userbyid(c.relowner) AS owner, c.relacl AS grants,
       c.relrowsecurity AS row_security, c.relforcerowsecurity AS force_row_security
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
  AND c.relkind IN ('r', 'p', 'S', 'v', 'm', 'f')
ORDER BY n.nspname, c.relname;

SELECT pg_catalog.pg_get_userbyid(d.defaclrole) AS owner,
       COALESCE(n.nspname, '(all schemas)') AS schema,
       d.defaclobjtype AS object_type, d.defaclacl AS default_grants
FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
ORDER BY owner, schema, object_type;

SELECT n.nspname AS schema, p.proname AS function,
       pg_catalog.pg_get_userbyid(p.proowner) AS owner, p.proacl AS grants
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef AND n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
ORDER BY n.nspname, p.proname;

SELECT extname, extversion FROM pg_catalog.pg_extension ORDER BY extname;

SELECT table_schema, table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name IN ('users', 'media', 'payload_kv', 'payload_migrations')
ORDER BY table_name, ordinal_position;
ROLLBACK;
