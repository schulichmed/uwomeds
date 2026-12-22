# Restore a backup

Every night GitHub Actions saves the database to Cloudflare R2 (`uwomeds-backups/YYYY/MM/DD/`): `schema-and-roles.sql.gz` and `data.sql.gz`. They are kept 30 days. A monthly check opens a GitHub issue if backups stop arriving.

## Manual
Do this with care: restoring replaces what's in the database now. Tell council first.
1. In Cloudflare, open **R2 Object Storage**, then the bucket `uwomeds-backups`, and download both files for the night you want.
2. For a test, restore into a local Supabase (`pnpm exec supabase start`, then load `schema-and-roles.sql` and `data.sql` with `psql`).
3. To restore the live database, pause the site's forms first (post a notice), then in the Supabase dashboard use the SQL editor or `psql` with the database password from the password manager. Load the data file into the existing tables after emptying them.
4. Check sign-in, a club page and the admin pages, then remove the notice.

## With Claude
Claude can explain the steps and check a restore on a local copy. It never has the database password or the service-role key, and never restores the live database.
