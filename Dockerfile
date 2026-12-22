FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.33.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
RUN mkdir /script-deps && cd /script-deps && printf '{"private":true}\n' > package.json && npm install --no-audit --no-fund postgres@4.1.1

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 COMMIT_SHA=unknown SNAPQUOTE_DEMO_ONLY=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/demo ./demo
COPY --from=build --chown=node:node /app/scripts ./scripts
# The standalone build folds packages into its bundle; the scripts run with plain node, so their one package is
# installed beside them at the version the app pins (built in the build stage, in its own folder).
COPY --from=build --chown=node:node /script-deps/node_modules ./scripts/node_modules
USER node
EXPOSE 3000
CMD ["node", "server.js"]
