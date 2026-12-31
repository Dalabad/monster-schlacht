# The version number is the count of commits, the same as on GitHub Pages.
FROM --platform=$BUILDPLATFORM alpine/git AS version
WORKDIR /src
COPY .git .git
RUN git -c safe.directory='*' rev-list --count HEAD > /version

# the game as static files
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY src src
COPY --from=version /version /version
RUN VERSION=$(cat /version) npm run build

# plain JavaScript packages, so one install serves every processor type
FROM --platform=$BUILDPLATFORM node:22-alpine AS packages
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-alpine
WORKDIR /app/server
COPY --from=packages /app/server ./
COPY server/server.js server/store.js ./
COPY --from=build /build/dist /app/game
COPY --from=version /version /app/version
# the database; a volume that is mounted here takes over the owner
RUN mkdir /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
