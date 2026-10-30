# Build only in reviewed I environment; supply a reviewed immutable Debian base.
ARG CONVERTER_BASE
FROM ${CONVERTER_BASE}
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer python3 python3-reportlab python3-docx poppler-utils fonts-noto-cjk fonts-wqy-zenhei fontconfig && rm -rf /var/lib/apt/lists/*
ENV LANG=C.UTF-8
USER 65532:65532
WORKDIR /job
# No app, DB/OSS SDK, credentials or Docker socket in the converter image.
