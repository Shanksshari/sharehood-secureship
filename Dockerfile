# Stage 1: build the React client
FROM node:22-alpine AS client
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: production dependencies only
FROM node:22-alpine AS deps
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --omit=dev

# Stage 3: small runtime image, non-root user
FROM node:22-alpine
ENV NODE_ENV=production PORT=5000 DB_FILE=/app/data/sharehood.db
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server/ ./
COPY --from=client /client/dist ./public
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg  
RUN mkdir -p data && chown -R node:node data
USER node
EXPOSE 5000
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -qO- http://localhost:5000/api/health || exit 1
CMD ["node", "index.js"]
