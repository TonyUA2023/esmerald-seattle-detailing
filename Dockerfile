# Esmerald Apex — Next.js 16 production image (standalone output).
#
#   docker build -t esmerald-detailing .
#   docker run -p 3000:3000 --env-file .env.production esmerald-detailing
#
# NEXT_PUBLIC_* values are baked into the build: pass them as --build-arg
# (they have safe defaults). Everything else (DATABASE_URL, AUTH_SECRET,
# BREVO_API_KEY, GOOGLE_* …) is read at runtime from the container environment.

ARG NODE_VERSION=22

# ---------------------------------------------------------------- deps
FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------------------------------------------------------------- build
FROM node:${NODE_VERSION}-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

ARG NEXT_PUBLIC_SITE_URL=https://esmeraldseattledetail.com
ARG NEXT_PUBLIC_BUSINESS_EMAIL=
ARG NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
ARG NEXT_PUBLIC_BING_SITE_VERIFICATION=
ARG NEXT_PUBLIC_FACEBOOK_APP_ID=
ARG NEXT_PUBLIC_TWITTER_HANDLE=
ARG NEXT_PUBLIC_INSTAGRAM_URL=
ARG NEXT_PUBLIC_FACEBOOK_URL=
ARG NEXT_PUBLIC_TIKTOK_URL=
ARG NEXT_PUBLIC_YOUTUBE_URL=
ARG NEXT_PUBLIC_GOOGLE_BUSINESS_URL=
ARG NEXT_PUBLIC_YELP_URL=
ARG NEXT_PUBLIC_GOOGLE_RATING=
ARG NEXT_PUBLIC_GOOGLE_REVIEW_COUNT=
ARG NEXT_PUBLIC_ELFSIGHT_REVIEWS_ID=
ARG NEXT_PUBLIC_MAP_TILE_URL=
ARG NEXT_PUBLIC_MAP_TILE_ATTRIBUTION=
ARG NEXT_PUBLIC_LB_BACKEND_URL=
ARG NEXT_PUBLIC_LB_AGENT_TOKEN=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_BUSINESS_EMAIL=$NEXT_PUBLIC_BUSINESS_EMAIL \
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=$NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION \
    NEXT_PUBLIC_BING_SITE_VERIFICATION=$NEXT_PUBLIC_BING_SITE_VERIFICATION \
    NEXT_PUBLIC_FACEBOOK_APP_ID=$NEXT_PUBLIC_FACEBOOK_APP_ID \
    NEXT_PUBLIC_TWITTER_HANDLE=$NEXT_PUBLIC_TWITTER_HANDLE \
    NEXT_PUBLIC_INSTAGRAM_URL=$NEXT_PUBLIC_INSTAGRAM_URL \
    NEXT_PUBLIC_FACEBOOK_URL=$NEXT_PUBLIC_FACEBOOK_URL \
    NEXT_PUBLIC_TIKTOK_URL=$NEXT_PUBLIC_TIKTOK_URL \
    NEXT_PUBLIC_YOUTUBE_URL=$NEXT_PUBLIC_YOUTUBE_URL \
    NEXT_PUBLIC_GOOGLE_BUSINESS_URL=$NEXT_PUBLIC_GOOGLE_BUSINESS_URL \
    NEXT_PUBLIC_YELP_URL=$NEXT_PUBLIC_YELP_URL \
    NEXT_PUBLIC_GOOGLE_RATING=$NEXT_PUBLIC_GOOGLE_RATING \
    NEXT_PUBLIC_GOOGLE_REVIEW_COUNT=$NEXT_PUBLIC_GOOGLE_REVIEW_COUNT \
    NEXT_PUBLIC_ELFSIGHT_REVIEWS_ID=$NEXT_PUBLIC_ELFSIGHT_REVIEWS_ID \
    NEXT_PUBLIC_MAP_TILE_URL=$NEXT_PUBLIC_MAP_TILE_URL \
    NEXT_PUBLIC_MAP_TILE_ATTRIBUTION=$NEXT_PUBLIC_MAP_TILE_ATTRIBUTION \
    NEXT_PUBLIC_LB_BACKEND_URL=$NEXT_PUBLIC_LB_BACKEND_URL \
    NEXT_PUBLIC_LB_AGENT_TOKEN=$NEXT_PUBLIC_LB_AGENT_TOKEN

COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build does not need the database: pages fall back to the bundled catalog
# and refresh from MySQL at runtime (ISR).
RUN npm run build

# ---------------------------------------------------------------- runtime
FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

# Next.js server (standalone) + static assets
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Database setup (schema + seed + admin user), run on start by the entrypoint
COPY --from=builder --chown=nextjs:nodejs /app/scripts/db-setup.mjs ./scripts/db-setup.mjs
COPY --from=builder --chown=nextjs:nodejs /app/scripts/run-migration.mjs ./scripts/run-migration.mjs
COPY --from=builder --chown=nextjs:nodejs /app/database ./database
COPY --from=builder --chown=nextjs:nodejs /app/src/data ./src/data
COPY --from=deps --chown=nextjs:nodejs /app/node_modules/mysql2 ./node_modules/mysql2
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
