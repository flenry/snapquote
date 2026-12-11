FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.33.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 COMMIT_SHA=unknown
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/demo ./demo
COPY --from=build --chown=node:node /app/scripts ./scripts
# The standalone build folds packages into its bundle; the scripts run with plain node, so their one package is
# installed beside them at the version the app pins.
RUN cd scripts && npm install --no-save --no-package-lock --no-audit --no-fund postgres@4.1.1 && chown -R node:node node_modules
USER node
EXPOSE 3000
CMD ["node", "server.js"]
