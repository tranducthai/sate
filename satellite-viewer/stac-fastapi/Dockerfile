FROM python:3.11-slim

RUN pip install --no-cache-dir \
    "stac-fastapi.pgstac==3.0.0" \
    uvicorn[standard]

EXPOSE 8080
CMD ["uvicorn", "stac_fastapi.pgstac.app:app", "--host", "0.0.0.0", "--port", "8080"]
