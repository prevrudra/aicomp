FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend .
ENV BACKEND_URL=http://backend:8080 STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /src/.next/standalone .
COPY --from=build /src/.next/static .next/static
COPY --from=build /src/public public
USER node
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
CMD ["node", "server.js"]
