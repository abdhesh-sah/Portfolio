# Build from the repository root:  docker build -f Backend/Dockerfile .
# (the backend depends on packages/shared and the root package-lock.json)

# ---- Build stage ----
FROM node:22-slim AS builder
WORKDIR /app

# Manifests first, so the dependency layer is cached
COPY package.json package-lock.json ./
COPY Backend/package.json Backend/
COPY Frontend/package.json Frontend/
COPY packages/shared/package.json packages/shared/
RUN npm ci

COPY packages/shared/ packages/shared/
COPY Backend/ Backend/
RUN npm run build:backend

# ---- Production stage ----
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY Backend/package.json Backend/
COPY Frontend/package.json Frontend/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev -w Backend -w @portfolio/shared

COPY --from=builder /app/packages/shared/dist packages/shared/dist
COPY packages/shared/src/data/ packages/shared/src/data/
COPY --from=builder /app/Backend/dist Backend/dist
COPY Backend/drizzle/ Backend/drizzle/
COPY Backend/scripts/ Backend/scripts/
COPY Backend/start.sh Backend/start.sh

WORKDIR /app/Backend
RUN chmod +x start.sh
USER node
EXPOSE 5000
CMD ["./start.sh"]
