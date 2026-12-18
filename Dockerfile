FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run download:model && npm run build && npm test
ENV HOST_BIND=0.0.0.0
EXPOSE 3000
CMD ["npm", "start"]
