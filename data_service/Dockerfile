FROM python:3.13-slim
WORKDIR /app
COPY data_service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY data_service/bars.py data_service/ingest.py data_service/main.py data_service/research.py data_service/stored.py data_service/yahoo.py ./data_service/
COPY analysis/agent_positions.py analysis/market_time.py analysis/news.py analysis/pattern_detector.py ./analysis/
ENV TRADEWATCH_BAR_DIR=/bars \
    PYTHONDONTWRITEBYTECODE=1
# Run as a normal user; /bars (daily-bar storage) must stay writable by it.
# A named volume mounted at /bars inherits this ownership on first use; a
# bind-mounted host directory needs to be writable by uid 10001.
RUN useradd --create-home --uid 10001 tradewatch \
 && mkdir -p /bars \
 && chown tradewatch:tradewatch /bars
USER tradewatch
EXPOSE 8000
CMD ["uvicorn", "data_service.main:app", "--host", "0.0.0.0", "--port", "8000"]
