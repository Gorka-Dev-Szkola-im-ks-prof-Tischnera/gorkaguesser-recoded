# Malutki serwer plików statycznych. Zjada kilka MB RAM zamiast całej apki Next.js.
FROM caddy:2.10-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html /srv/index.html
COPY assets /srv/assets
COPY fonts /srv/fonts

EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
