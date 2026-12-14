# Small always-on service: receives Resend webhooks for kontakt@ and forwards
# the mail to the owner. Only the runtime dependency (resend) is installed.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server.mjs forward.mjs ./

# Run as the unprivileged user that ships with the node image.
USER node

EXPOSE 8080
CMD ["node", "server.mjs"]
