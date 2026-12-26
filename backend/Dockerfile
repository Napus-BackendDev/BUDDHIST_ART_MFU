FROM node:24-bookworm-slim

# Chromium and the fonts it needs to print PDFs, Thai included.
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-noto-cjk \
    fonts-thai-tlwg \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Use the system Chromium and skip Puppeteer's own download
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /usr/src/app

# Installs exactly what package-lock.json lists, without test and development packages.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY . .

# The app runs as the unprivileged "node" user and can write only to its upload folders.
RUN mkdir -p public/account public/system && chown -R node:node public/account public/system
USER node

# เปิด port ที่ server ใช้
EXPOSE 8081

# คำสั่งเริ่มต้นเมื่อ container รัน
CMD ["node", "-r", "dotenv/config", "server.js"]
