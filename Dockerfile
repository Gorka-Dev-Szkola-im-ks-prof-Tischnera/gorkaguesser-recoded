FROM node:22-slim

RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy only what's needed for npm ci so this layer is cached
COPY package*.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma

# Install all deps (including devDeps for prisma CLI + tsx)
# postinstall runs "prisma generate" automatically
RUN npm ci

# Copy the rest of the source and build
COPY . .
# Dummy URL so lib/prisma.ts can initialize during next build.
# Overridden at runtime by Railway's real DATABASE_URL env var.
ENV DATABASE_URL="postgresql://build:placeholder@localhost/build"
# NEXT_PUBLIC_* vars are baked into the JS bundle at build time.
# Pass them from Railway's build args (set in Variables tab → available as build args).
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build

# Do not run as root. Only the build output and the one folder the admin
# cosmetics upload writes to need to be writable at runtime.
RUN mkdir -p public/cosmetics && chown -R node:node .next public/cosmetics
USER node

ENV NODE_ENV=production
# Cap V8 heap so GC runs aggressively before RAM billing spikes past $5/month budget
ENV NODE_OPTIONS="--max-old-space-size=256"
EXPOSE 3000

# On each start: apply any pending migrations, then launch the server
CMD ["npm", "run", "start"]
