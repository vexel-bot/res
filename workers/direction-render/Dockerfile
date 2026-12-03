FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg python3-pil fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/clicko
COPY package.json package-lock.json verify-lock.mjs ./
RUN node verify-lock.mjs && npm ci --ignore-scripts --no-audit --no-fund --cache /opt/clicko/cache \
    && rm -r node_modules && chmod -R a+rX /opt/clicko
COPY render.sh /opt/clicko/render.sh
ENTRYPOINT ["/bin/sh", "/opt/clicko/render.sh"]
