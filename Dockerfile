# Stage 1: Build Vue 3 + Vite SPA
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL=https://api.kioshub.example.com
ARG VITE_LANDING_PAGE_URL=https://kioshub.example.com
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_LANDING_PAGE_URL=$VITE_LANDING_PAGE_URL

RUN npm run build

# Stage 2: Unprivileged Nginx runtime (UID 101, port 8080)
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
