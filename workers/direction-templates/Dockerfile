FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg python3-pil fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/templates
COPY package.json package-lock.json ./
RUN PUPPETEER_SKIP_DOWNLOAD=true npm ci --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY project.ts brand-card.ts render.mjs render.sh ./
ENTRYPOINT ["/bin/sh", "/opt/templates/render.sh"]
