<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Prisma in this repo

Migrations under `prisma/migrations/` are hand-authored SQL and applied at boot
with `prisma migrate deploy`. **Never run `prisma migrate dev`** (or `db push`) —
there is schema drift between `schema.prisma` and the live database, and the
generator would fold it into your migration. Write the SQL yourself, in a new
folder that sorts after the last one, and prefer `IF NOT EXISTS` so the file is a
no-op where the change already landed.

The Prisma client is generated to `lib/generated/prisma`, so every import is
`from '@/lib/generated/prisma/client'` — never `@prisma/client`. Use the shared
singleton: `import { prisma } from '@/lib/prisma'`.
