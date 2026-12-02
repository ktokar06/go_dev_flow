FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV HOST=0.0.0.0
ENV PORT=5174
ENV BROWSER=none
ENV DISABLE_ESLINT_PLUGIN=true
EXPOSE 5174
CMD ["npm", "start"]
