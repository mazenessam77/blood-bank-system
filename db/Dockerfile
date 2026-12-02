FROM postgres:16-alpine
# Running as postgres directly means the entrypoint never needs gosu, whose old Go build carries the CVEs
RUN apk upgrade --no-cache && rm -f /usr/local/bin/gosu
USER postgres
HEALTHCHECK --interval=5s --timeout=3s --retries=10 CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" || exit 1
