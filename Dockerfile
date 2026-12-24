FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY scripts/assets.js scripts/assets.js
COPY src src
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd -u 10001 --create-home learner \
    && mkdir /data && chown learner /data
COPY --from=frontend /build/dist dist
COPY app.py database.py ./
COPY templates templates
ENV APP_MODE=production DATA_DIR=/data PORT=5100
USER learner
EXPOSE 5100
CMD ["python", "app.py"]
