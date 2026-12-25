# syntax=docker/dockerfile:1.7
#
# ============================================================================
# LeadKart web: the SvelteKit BFF (adapter-node behind server.ts)
# ============================================================================
# Build:
#   docker buildx build --platform=linux/amd64 --tag=leadkart-web:dev .
#
# Run (the variables config.ts requires in production: README, Deployment):
#   docker run --rm -p 3000:3000 \
#     -e GO_API_URL=http://api:8080 -e ORIGIN=https://app.example.com \
#     -e PUBLIC_SITE_URL=https://app.example.com -e SCOPE_COOKIE_SECRET=... \
#     -e BODY_SIZE_LIMIT=... -e WEB_RELEASE=... \
#     leadkart-web:dev
#
# Two stages:
#   build    cgr.dev/chainguard/node:latest-dev (the runtime's image plus a shell, npm and apk), as root: npm ci,
#            vite build, then the dev dependencies pruned.
#   runtime  cgr.dev/chainguard/node: Wolfi-built, signed and SBOM-attested upstream, no shell and no package
#            manager, running as the non-root `node` user (uid 65532, named by number so no passwd lookup is needed). It carries build/, server.ts, package.json and
#            the production node_modules; `node server.ts` serves (Node strips the types).
#
# Pins: Chainguard's free tier publishes only `latest` and `latest-dev`, so the digest is the pin. The two stages are
# one image family from the same build cycle: the same glibc and the same Node (_docker.yml still fails a pair whose
# Node majors differ; `latest` is Node 26 at this digest), so any native production dependency
# is built against the libc it runs on. The two digests move together in one
# Dependabot PR (the `docker` ecosystem in .github/dependabot.yml).
#
# Health: `node server.ts --healthcheck` probes GET /healthz on PORT (3000) and exits 0 or 1. It never loads
# the app, reads its configuration or calls Go: liveness only.
# ============================================================================

# ===========================================================================
# Stage 1: build
# ===========================================================================
FROM cgr.dev/chainguard/node:latest-dev@sha256:44307faa00bb0890a17b55d353330959168808adeec22794117ad61c4e931614 AS build
# The -dev image runs as uid 65532 like the runtime; the build writes /src and npm's cache: root, in this stage only.
USER root
WORKDIR /src

# The lockfile alone first, so a source change reuses the dependency layer. No install scripts: `prepare` runs
# `svelte-kit sync` (needs the sources) and husky (needs .git); the build syncs itself.
# npm 12 (this image) installs no dependency from a URL unless told to; `root` allows only the ones package.json names
# itself (SheetJS, which npm does not carry), each pinned by its integrity (check-url-dependencies).
COPY package.json package-lock.json .npmrc ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts --allow-remote=root --no-audit --no-fund

COPY . .
# source maps are not read at run time: left out of the image
RUN npm run build && find build -name '*.map' -delete && npm prune --omit=dev --ignore-scripts --allow-remote=root

# ===========================================================================
# Stage 2: runtime
# ===========================================================================
FROM cgr.dev/chainguard/node:latest@sha256:7cd060aa046702da869311ee1e03489472f985498a810ccd2bd5d926215ce21c AS runtime

ARG VERSION=dev
LABEL org.opencontainers.image.title="leadkart-web"
LABEL org.opencontainers.image.description="LeadKart web: the SvelteKit BFF in front of the leadkart-go API"
LABEL org.opencontainers.image.source="https://github.com/kai4k/leadkart-web"
LABEL org.opencontainers.image.licenses="Proprietary"
LABEL org.opencontainers.image.version=$VERSION
LABEL org.opencontainers.image.base.name="cgr.dev/chainguard/node:latest"

ENV NODE_ENV=production
ENV PORT=3000
ENV TZ="UTC"

WORKDIR /app
# Owned by root and read-only to the server: the app writes nothing to its own files.
COPY --from=build /src/build ./build
COPY --from=build /src/node_modules ./node_modules
COPY --from=build /src/package.json /src/server.ts ./
USER 65532:65532
EXPOSE 3000

# The image's own probe (no curl or wget in the runtime): the entry's --healthcheck branch.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "server.ts", "--healthcheck"]

ENTRYPOINT ["node", "server.ts"]
