# Dev-control proxy (optional): docker compose --profile dev up
FROM node:24-bookworm-slim
WORKDIR /devtools
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.mjs cli.mjs ./
ENV HOST=0.0.0.0 PORT=8787 LOG_DIR=/devtools/logs
EXPOSE 8787
CMD ["node", "server.mjs"]
