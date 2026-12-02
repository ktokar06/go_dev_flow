FROM golang:1.27-alpine

WORKDIR /app

COPY . .

RUN apk add --no-cache ca-certificates openssh-client tzdata \
    && adduser -D -u 10001 app \
    && go build -o /usr/local/bin/ ./cmd/... \
    && mkdir -p /app/config /app/logs /data/uploads /home/app/.ssh \
    && chown -R app:app /app/logs /data /home/app \
    && chmod 700 /home/app/.ssh

ENV CONFIG_FILE=/app/config/config.properties \
    UPLOAD_DIR=/data/uploads \
    HOST=0.0.0.0 \
    SSH_KEY_FILE=/home/app/.ssh/id_ed25519 \
    SSH_KNOWN_HOSTS_FILE=/home/app/.ssh/known_hosts

USER app

CMD ["server"]