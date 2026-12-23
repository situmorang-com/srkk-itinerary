FROM node:24.24.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server.js ./
COPY public ./public
RUN mkdir -p /app/data
EXPOSE 3000
CMD ["node", "server.js"]
