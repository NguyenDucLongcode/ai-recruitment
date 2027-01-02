# Image Backend NestJS — KHÔNG chứa file .env hay secret thật; mọi secret được truyền lúc runtime
FROM node:24-alpine

WORKDIR /app

# Cài đặt dependencies trước để tận dụng Docker layer cache
COPY package*.json ./
RUN npm ci

# Copy source code (đã loại trừ .env, .git, uploads, node_modules qua .dockerignore)
COPY . .

# Sinh Prisma Client và build NestJS production
RUN npx prisma generate
RUN npm run build

EXPOSE 8080

CMD ["npm", "run", "start:prod"]
