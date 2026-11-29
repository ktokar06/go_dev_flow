FROM golang:1.27-alpine

RUN apk add --no-cache openssh-client \
    && addgroup -S app \
    && adduser -S -G app -h /home/app app

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN go build -o /godevflow-api ./cmd/server \
	&& go build -o /godevflow-jobs ./cmd/jobs \
	&& go build -o /godevflow-maintenance ./cmd/maintenance \
	&& go build -o /godevflow-encrypt-integrations ./cmd/encrypt-integrations \
	&& go build -o /godevflow-workspace-owner ./cmd/workspace-owner \
    && mkdir -p /data/uploads /home/app/.ssh \
    && chown -R app:app /data /home/app /app

COPY entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh

ENV CONFIG_FILE=/app/config/config.properties
ENV UPLOAD_DIR=/data/uploads

USER app

EXPOSE 8080

ENTRYPOINT ["/entrypoint.sh"]
CMD ["/godevflow-api"]