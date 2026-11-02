FROM node:22-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM dev AS build
ARG VITE_TRACKER_TOKEN
ENV VITE_TRACKER_TOKEN=$VITE_TRACKER_TOKEN
RUN npm run build

FROM nginx:alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
