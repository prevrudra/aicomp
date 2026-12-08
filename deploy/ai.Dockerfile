FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim
WORKDIR /app
COPY ai/pyproject.toml ai/uv.lock ./
RUN uv sync --frozen --no-default-groups --no-cache
COPY ai/app app
COPY ai/model/emulator.joblib ai/model/emulator.sha256 model/
RUN useradd -r app
USER app
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8010", "--log-level", "warning"]
