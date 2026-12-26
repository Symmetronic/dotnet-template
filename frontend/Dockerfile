FROM --platform=$BUILDPLATFORM node:26.15.1-trixie-slim AS build

ENV DO_NOT_TRACK="1"
ENV NPM_REGISTRY="https://registry.npmjs.org/"

WORKDIR /source

COPY .npmrc package.json package-lock.json ./

RUN npm ci

COPY . .

RUN npm run build

FROM caddy:2.11.9-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /source/dist /srv
