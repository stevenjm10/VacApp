FROM node:24-alpine
WORKDIR /front
RUN chown node:node .
USER node
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
CMD ["npm", "run", "dev"]
