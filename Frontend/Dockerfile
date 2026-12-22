# Build from the repository root:  docker build -f Frontend/Dockerfile .
# (the frontend depends on packages/shared and the root package-lock.json)

# ---- Build stage ----
FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY Backend/package.json Backend/
COPY Frontend/package.json Frontend/
COPY packages/shared/package.json packages/shared/
RUN npm ci

COPY packages/shared/ packages/shared/
COPY Frontend/ Frontend/
# The frontend imports seed data from the backend for its offline fallback
COPY Backend/src/data/seed-data.json Backend/src/data/seed-data.json

# Vite bakes these in at build time
ARG VITE_API_URL
ARG VITE_SENTRY_DSN
ARG VITE_SENTRY_ENVIRONMENT
RUN npm run build:frontend

# ---- Serve with Nginx ----
FROM nginx:stable-alpine
COPY --from=builder /app/Frontend/dist /usr/share/nginx/html
COPY Frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
