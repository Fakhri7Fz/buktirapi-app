# Bangun React terpisah agar dependensi Vite tidak ikut ke image runtime.
FROM node:22-bookworm-slim AS frontend
WORKDIR /app/src_web/frontend
COPY src_web/frontend/package.json src_web/frontend/package-lock.json ./
RUN npm ci
COPY src_web/frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app/src_web/backend
COPY src_web/backend/package.json src_web/backend/package-lock.json ./
RUN npm ci --omit=dev
COPY src_web/backend/ ./
COPY --from=frontend /app/src_web/frontend/dist ../frontend/dist
COPY src_web/database/ ../database/
CMD ["node", "server.js"]
