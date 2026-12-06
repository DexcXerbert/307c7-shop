FROM node:24-bookworm-slim

WORKDIR /app

COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci

COPY backend/package*.json ./backend/
RUN cd backend && npm ci --omit=dev

COPY frontend ./frontend
COPY backend ./backend

RUN cd frontend && npm run build

ENV NODE_ENV=production

EXPOSE 3000

WORKDIR /app/backend

CMD ["npm", "start"]