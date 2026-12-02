FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-impress poppler-utils librsvg2-bin python3 python3-venv fonts-liberation fonts-dejavu-core fonts-noto-core fontconfig ca-certificates && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/elia-venv && /opt/elia-venv/bin/pip install --no-cache-dir python-pptx==1.0.2
ENV PATH="/opt/elia-venv/bin:${PATH}"
RUN python -c 'import pptx' && libreoffice --version
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
RUN for project in purple brown green; do python presentation-backgrounds.py "$project" "/app/template-artwork/$project" || exit 1; done
ENV NODE_ENV=production
EXPOSE 10000
CMD ["node", "server.cjs"]
