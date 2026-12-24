# One Python image for the worker, control plane, seed job and demo webhook.
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY worker/requirements.txt worker-requirements.txt
COPY api/requirements.txt api-requirements.txt
RUN pip install --no-cache-dir -r worker-requirements.txt -r api-requirements.txt
COPY configs configs
COPY worker worker
COPY api api
COPY scripts scripts
RUN useradd --create-home app && mkdir /state && chown app /state
USER app
