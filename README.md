# BASE--DASH-005

Inventory management system built with Next.js, Prisma and PostgreSQL, Clerk, and Inngest.

The current release covers phases 1–6, including catalogs, locations and QR codes, stock movements, inventory counts and schedules, inter-unit transfers, and PDF and CSV exports.

Apply the migrations in order to the new PostgreSQL database with `npm run db:migrate`. Run `npm run test:postgres` to verify the schema, demo seed, stock reconciliation, and full test suite against a temporary PostgreSQL instance.

See the [Portuguese documentation](README.pt-BR.md) for setup and usage.
