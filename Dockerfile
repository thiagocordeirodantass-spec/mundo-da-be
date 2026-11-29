FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY *.mjs *.js *.html *.css *.json ./
RUN mkdir /data && chown node:node /data
USER node
ENV CINEPLAY_DATA_DIR=/data CINEPLAY_AUTH_REQUIRED=1 HOST=0.0.0.0 PORT=8000
EXPOSE 8000
CMD ["node","server.mjs"]
