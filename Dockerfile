# Container image for Citable (any container host; citable.flisk.si itself runs as a Cloudflare Worker). `flisk up` does not use this file: locally,
# Flisk builds its own image from services/app/web/service.json.
# 1.4: safeFetch connects to the address it checked and names the host through fetch's tls.serverName.
FROM oven/bun:1.5-slim
ENV NODE_ENV=production
WORKDIR /app

COPY services/app/web/package.json ./
RUN bun install --ignore-scripts --production
# Bun runs the TypeScript as is.
COPY services/app/web/src ./src
COPY services/app/web/tsconfig.json ./

USER bun
ENV PORT=10000
EXPOSE 10000
HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD bun -e "fetch('http://localhost:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["bun", "src/index.ts"]
