FROM node:22-alpine

WORKDIR /app

COPY package.json server.js build.js ./
COPY public ./public

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3080

EXPOSE 3080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3080/health || exit 1

CMD ["node", "server.js"]
