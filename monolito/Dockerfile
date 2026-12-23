# Imagen de QA y producción: la web compilada y la API en un solo contenedor.
FROM node:24-alpine AS web
WORKDIR /web
RUN chown node:node .
USER node
COPY front/package.json front/package-lock.json ./
RUN npm ci --ignore-scripts
COPY front/index.html front/vite.config.js ./
COPY front/public ./public
COPY front/src ./src
RUN npm run build

FROM python:3.11-slim
WORKDIR /back
COPY back/requirements.txt .
RUN pip install --no-cache-dir --only-binary :all: --require-hashes -r requirements.txt
COPY back/app ./app
COPY --from=web /web/dist ./web
ARG VERSION=local
RUN echo "$VERSION" > web/version.txt
USER nobody
CMD ["uvicorn", "app.publicada:app", "--host", "0.0.0.0", "--port", "8000"]
