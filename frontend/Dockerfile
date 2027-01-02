# Image Frontend Next.js — KHÔNG chứa .env/.env.local hay secret; chỉ nhúng các biến NEXT_PUBLIC_* công khai
# ================= Stage 1: Build Next.js =================
FROM node:24-alpine AS builder

WORKDIR /app

# Cài dependencies trước để tận dụng Docker layer cache
COPY package*.json ./
RUN npm ci

# Copy toàn bộ source code frontend (ngoại trừ các file trong .dockerignore)
COPY . .

# Các biến NEXT_PUBLIC_* được Next.js nhúng tĩnh tại thời điểm build
ARG NEXT_PUBLIC_BACKEND_URL=http://localhost:8080/api
ARG NEXT_PUBLIC_APP_NAME="AI Recruitment Platform"
ENV NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL
ENV NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME
ENV BACKEND_URL=http://backend:8080/api

RUN npm run build

# ================= Stage 2: Production Runner =================
# Dùng `npm run start` để giữ cấu hình đơn giản, ổn định cho đồ án (không cần bật standalone)
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/i18n ./i18n
COPY --from=builder /app/messages ./messages

EXPOSE 3000

CMD ["npm", "run", "start"]
