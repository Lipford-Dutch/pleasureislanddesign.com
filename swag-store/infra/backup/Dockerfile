FROM postgres:16-alpine
RUN apk add --no-cache age
COPY backup.sh /usr/local/bin/backup.sh
USER postgres
ENTRYPOINT ["/usr/local/bin/backup.sh"]
