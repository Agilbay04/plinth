FROM node:24.22.1-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN node --version && test "$(node --version)" = v24.22.1 && pnpm install --frozen-lockfile
COPY . .
RUN pnpm vitest run && pnpm tsc --noEmit && pnpm build

FROM nginx:1.27-alpine
LABEL org.opencontainers.image.source="https://github.com/Agilbay04/plinth"
COPY scripts/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /usr/share/nginx/html
RUN chmod -R a=rX /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=12 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
