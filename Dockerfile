FROM node:22-alpine AS builder
WORKDIR /app

COPY server/package*.json ./server/
RUN npm --prefix server ci || npm --prefix server install

COPY web/package*.json ./web/
RUN npm --prefix web ci || npm --prefix web install

COPY server ./server
COPY web ./web

RUN npm --prefix server run build && npm --prefix web run build

FROM node:22-alpine
WORKDIR /app/server
ENV NODE_ENV=production
ENV PORT=8787

COPY --from=builder /app/server/package*.json ./
COPY --from=builder /app/server/node_modules ./node_modules
COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/web/dist /app/web/dist

EXPOSE 8787
CMD ["node", "dist/index.js"]
