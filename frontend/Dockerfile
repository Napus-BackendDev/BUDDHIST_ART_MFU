FROM node:24-alpine AS build-stage

WORKDIR /app

# Installs exactly what package-lock.json lists.
# Browser-driver postinstall scripts are only needed for end-to-end tests and
# can hang a production image build. The Vue production build does not use them.
COPY package.json package-lock.json ./
COPY vendor ./vendor
RUN npm ci --ignore-scripts

COPY . .

# Public OAuth client ID and API URL must be available during compilation.
ARG VUE_APP_CLIENTID
ARG VUE_APP_API_URL=https://bas.beta.mfu.ac.th

# สร้าง production build
RUN npm run build

# ใช้ Nginx serve static files
FROM nginx:stable-alpine AS production-stage

COPY --from=build-stage /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf

# nginx runs as its own user, not as root. Docker lets that user listen on port 80.
RUN sed -i -e '/^user /d' -e 's#^pid .*#pid /tmp/nginx.pid;#' /etc/nginx/nginx.conf \
    && chown -R nginx:nginx /var/cache/nginx
USER nginx

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
