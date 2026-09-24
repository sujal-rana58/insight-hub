FROM node:20-alpine AS base

# Backend build
FROM base AS backend-deps
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev

FROM backend-deps AS backend
WORKDIR /app
COPY backend/ ./
RUN npm ci
RUN npx prisma generate --schema=src/prisma/schema.prisma
EXPOSE 5000
CMD ["node", "src/server.js"]

# Frontend build
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM nginx:alpine AS frontend
COPY --from=frontend-build /app/frontend/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]