FROM node:24-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
RUN groupadd --system --gid 1001 appuser && useradd --system --uid 1001 --gid appuser appuser && mkdir -p /data && chown appuser:appuser /data
ENV DATA_DIR=/data HOST=0.0.0.0 PORT=8080 REQUIRE_HTTPS=true TRUST_PROXY=true
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "chown -R appuser:appuser /data && exec setpriv --reuid=1001 --regid=1001 --clear-groups node dist/server/index.js"]
