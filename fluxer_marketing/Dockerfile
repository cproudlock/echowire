# SPDX-License-Identifier: AGPL-3.0-or-later

FROM node:24-bookworm-slim AS node

FROM rust:1-bookworm AS builder

ARG BUILD_VERSION=""
ARG TARGETARCH

WORKDIR /usr/src/app

RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates pkg-config \
	&& rm -rf /var/lib/apt/lists/*

# echowire: bookworm ships Node 18, and pnpm 11 (the version pinned in
# packageManager, which pnpm switches to on its own) needs 22.13 or newer, so
# take Node from the official image instead of apt.
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
	&& node --version \
	&& npm --version \
	&& npm install -g pnpm@11.27.0 \
	&& pnpm --version

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches patches
COPY fluxer_marketing/package.json fluxer_marketing/package.json
RUN pnpm install --frozen-lockfile --filter fluxer_marketing --config.block-exotic-subdeps=false

COPY Cargo.lock Cargo.lock
COPY fluxer_marketing fluxer_marketing
COPY fluxer_common/rs/fluxer-common fluxer_common/rs/fluxer-common
COPY fluxer_common/js/fluxer-markdown-parser/rust fluxer_common/js/fluxer-markdown-parser/rust
COPY fluxer_common/js/fluxer-fonts/manifest.json fluxer_common/js/fluxer-fonts/manifest.json
COPY fluxer_common/js/fluxer-fonts/NOTICE.md fluxer_common/js/fluxer-fonts/NOTICE.md
COPY fluxer_common/js/fluxer-fonts/LICENSE-IBM-PLEX.txt fluxer_common/js/fluxer-fonts/LICENSE-IBM-PLEX.txt
COPY fluxer_common/js/fluxer-fonts/css/locale-fallbacks.css fluxer_common/js/fluxer-fonts/css/locale-fallbacks.css
COPY fluxer_common/js/fluxer-fonts/files/FluxerSans fluxer_common/js/fluxer-fonts/files/FluxerSans
COPY fluxer_common/js/fluxer-fonts/files/FluxerMono fluxer_common/js/fluxer-fonts/files/FluxerMono
RUN printf '%s\n' \
	'[workspace]' \
	'members = ["fluxer_marketing", "fluxer_common/rs/fluxer-common", "fluxer_common/js/fluxer-markdown-parser/rust"]' \
	'resolver = "2"' \
	'' \
	'[workspace.package]' \
	'edition = "2024"' \
	'license = "AGPL-3.0-or-later"' \
	> Cargo.toml
RUN pnpm install --frozen-lockfile --filter fluxer_marketing --config.block-exotic-subdeps=false
RUN OXIDE_VERSION="$(node -p "require('./fluxer_marketing/package.json').optionalDependencies['@tailwindcss/oxide-linux-x64-gnu']")" \
	&& case "${TARGETARCH}" in \
		amd64) OXIDE_PKG="@tailwindcss/oxide-linux-x64-gnu" ;; \
		arm64) OXIDE_PKG="@tailwindcss/oxide-linux-arm64-gnu" ;; \
		*) echo "unsupported TARGETARCH: ${TARGETARCH}" >&2; exit 1 ;; \
	esac \
	&& npm install --prefix /tmp/tailwind-oxide --no-audit --no-fund "${OXIDE_PKG}@${OXIDE_VERSION}" \
	&& mkdir -p node_modules/@tailwindcss \
	&& cp -R "/tmp/tailwind-oxide/node_modules/${OXIDE_PKG}" "node_modules/${OXIDE_PKG}" \
	&& rm -rf /tmp/tailwind-oxide

ENV FLUXER_BUILD_VERSION="${BUILD_VERSION}"

RUN cargo test -p fluxer_marketing \
	&& cargo build --release -p fluxer_marketing \
	&& cp target/release/fluxer_marketing /usr/local/bin/fluxer-marketing

FROM debian:bookworm-slim AS runtime

ARG BUILD_VERSION=""

WORKDIR /usr/local/bin

RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

COPY --from=builder /usr/local/bin/fluxer-marketing /usr/local/bin/fluxer-marketing

ENV BUILD_VERSION="${BUILD_VERSION}"
ENV FLUXER_MARKETING_HOST="0.0.0.0"
ENV FLUXER_MARKETING_PORT="8080"

USER 65532:65532

EXPOSE 8080

CMD ["/usr/local/bin/fluxer-marketing"]
