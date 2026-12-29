# syntax=docker/dockerfile:1

# ---- Build stage: install dependencies and build the frontend bundle ----
FROM node:22-bookworm AS build
WORKDIR /app

# Install dependencies first (better layer caching). A fresh install here also
# compiles better-sqlite3 for Linux, regardless of the host OS.
COPY package*.json ./
RUN npm ci

COPY . .

# The frontend Google client ID is inlined by Vite at BUILD time, so it must be
# present here. Pass it with: docker build --build-arg VITE_GOOGLE_CLIENT_ID=...
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN npm run build

# ---- Runtime stage ----
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
# Point the SQLite database at the mounted persistent volume.
ENV DB_PATH=/data/nodetrak.db

# Copy the installed dependencies (including the Linux-compiled better-sqlite3
# binary) and the application files from the build stage.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.ts ./server.ts
COPY --from=build /app/src ./src
COPY --from=build /app/package.json ./package.json

# Persistent data directory - mount a volume here so the SQLite file survives
# restarts and redeploys.
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 3000
CMD ["npx", "tsx", "server.ts"]
