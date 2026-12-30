# Framity website browser: opens public websites to take pictures of them.
# Build context is server/:
#   docker build -f browser/Dockerfile -t framity-browser .

FROM node:22-bookworm-slim

# The fonts are for websites in scripts and with emoji that they bring no font for.
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium ca-certificates fonts-liberation fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production BROWSER_HOST=0.0.0.0 BROWSER_PORT=8788 CHROMIUM_PATH=/usr/bin/chromium \
    # Chromium's own sandbox needs rights a container doesn't have. Instead the container is the
    # sandbox: no secrets in it, no root, no capabilities, nothing to write to but /tmp, and a network
    # of its own on which only the API is (docker-compose.yml)
    BROWSER_NO_SANDBOX=1

RUN groupadd --system --gid 1001 framity \
    && useradd --system --uid 1001 --gid framity --no-create-home --home-dir /tmp framity
WORKDIR /app
COPY browser/browser.js browser/page.js browser/package.json ./browser/
# (a package.json with "type": "module" for the shared file too)
COPY browser/package.json ./shared/package.json
COPY shared/src/publicAddress.js ./shared/src/publicAddress.js

USER framity
EXPOSE 8788

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:8788/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "browser/browser.js"]
