FROM node:24-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build

ENV NODE_ENV=production
ENV PORT=8787
ENV UPA_SYSTEM_PROMPT_PATH=server/clinical-system-prompt.txt

EXPOSE 8787

CMD ["node", "server/index.mjs"]
