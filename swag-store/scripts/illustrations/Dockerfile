FROM python:3.11-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libxrender1 libxi6 libxkbcommon0 libsm6 libgl1 libxfixes3 libxxf86vm1 libegl1 libgomp1 librsvg2-bin fonts-lato && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir bpy==4.2.0 --extra-index-url https://download.blender.org/pypi/ && pip install --no-cache-dir "numpy<2" pillow scipy shapely fonttools brotli pillow-avif-plugin
USER nobody
