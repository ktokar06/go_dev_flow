FROM docker.io/library/golang:1.27-alpine AS build
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -o /out/ ./cmd/...

FROM docker.io/library/alpine:3.23
RUN apk add --no-cache ca-certificates tzdata \
	&& adduser -D -u 10001 app \
	&& mkdir -p /app/logs /data/uploads \
	&& chown -R app:app /app /data
WORKDIR /app
COPY --from=build /out/ /usr/local/bin/
ENV CONFIG_FILE=/dev/null \
	UPLOAD_DIR=/data/uploads \
	HOST=0.0.0.0
USER app
EXPOSE 8080
CMD ["server"]
