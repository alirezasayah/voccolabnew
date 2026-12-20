# Hosted-teacher mode: the server runs the prototype in headless Chromium. Use Playwright's image (Chromium preinstalled).
FROM mcr.microsoft.com/playwright:v1.49.0-jammy
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev playwright@1.49.0
COPY . .
ENV CC_HOSTED=1 PORT=8080 CC_DATA_DIR=/data
VOLUME /data
EXPOSE 8080
CMD ["node","server.js"]
