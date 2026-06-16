FROM python:3.11-slim

RUN pip install --no-cache-dir \
    "titiler.application==0.18.5" \
    uvicorn[standard]

EXPOSE 8000
CMD ["uvicorn", "titiler.application.main:app", "--host", "0.0.0.0", "--port", "8000"]
