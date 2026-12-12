FROM node:26-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY . .
# The Expo mobile app is not part of this web image; keep its toolchain out of
# the runtime dependency tree.
RUN rm -rf apps/mobile
RUN npm install
# The build needs dev dependencies; they are removed before the copy below.
RUN npm run build && npm prune --omit=dev
FROM node:26-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-12" && apk upgrade --no-cache
WORKDIR /app
COPY --from=build /app ./
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
EXPOSE 3000
# IMPORTANT: your server MUST listen on 0.0.0.0 and process.env.PORT.
RUN mkdir -p /app /home/appjet && chown -R 10001:10001 /app /home/appjet
ENV HOME=/home/appjet
USER 10001:10001
CMD ["npm","run","start","--workspace=@cricketmitra/web"]
