# Image untuk deploy API (intent + RAG). Build dari folder ml/:
#   docker build -t banda-ml-api .
#   docker run -p 8000:8000 --env-file .env banda-ml-api
#
# Python dikunci ke 3.14.6, sama dengan saat training: file model .joblib tidak dijamin
# terbaca di versi Python/scikit-learn lain.
FROM python:3.14.6-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Dependensi dulu, supaya layer ini di-cache selama requirements tidak berubah.
COPY requirements.txt ./requirements.txt
COPY be/requirements.txt ./be/requirements.txt
RUN pip install -r be/requirements.txt

COPY intent_classifier ./intent_classifier
COPY be ./be
COPY models ./models
COPY knowledge ./knowledge

RUN useradd --create-home appuser && chown -R appuser /app
USER appuser

# Railway mengisi PORT; lokal default 8000.
ENV PORT=8000
EXPOSE 8000

# Indeks RAG tidak ikut Git, jadi dibangun saat container menyala jika belum ada
# (butuh GEMINI_API_KEY). Jika gagal, server tetap jalan dan /answer menjawab tanpa konteks toko.
CMD ["sh", "-c", "python -m be.ingest --if-missing || echo 'Ingest dilewati'; exec uvicorn be.main:app --host 0.0.0.0 --port ${PORT}"]
