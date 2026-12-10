"""REST API klasifikasi intent (FastAPI).

Jalankan dari folder `ml/`:
    uvicorn be.main:app --reload --port 8000

Dokumentasi yang bisa dicoba langsung (Swagger): http://localhost:8000/docs
"""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from intent_classifier import config
from intent_classifier.predict import IntentClassifier

log = logging.getLogger("intent-api")
MODELS_DIR = Path(os.environ.get("INTENT_MODELS_DIR", config.MODELS_DIR))
state: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Model dimuat sekali saat server menyala. Jika gagal, server tetap hidup dan menjawab 503.
    try:
        state["clf"] = IntentClassifier(MODELS_DIR)
        log.info("Model %s dimuat dari %s", state["clf"].version, MODELS_DIR)
    except Exception:
        log.exception("Model gagal dimuat dari %s", MODELS_DIR)
        state["clf"] = None
    yield
    state.clear()


app = FastAPI(
    title="Banda Laptop Second — Intent API",
    description="Menebak jenis pertanyaan calon pembeli (10 intent utama). Dipanggil oleh backend Express.",
    version="1.0.0",
    lifespan=lifespan,
)


class PredictRequest(BaseModel):
    pertanyaan: str = Field(..., description="Teks pertanyaan mentah dari pembeli",
                            examples=["brp harga thinkpad t14 bg?"])


class IntentScore(BaseModel):
    intent: str
    score: float


class PredictResponse(BaseModel):
    intent: str = Field(..., examples=["tanya_harga"])
    confidence: float = Field(..., description="Probabilitas intent teratas (0–1)", examples=[0.91])
    ragu: bool = Field(..., description="True jika confidence di bawah ambang: backend sebaiknya bertanya balik")
    ambang: float = Field(..., description="Ambang keyakinan dari metadata model", examples=[0.482])
    top: list[IntentScore]
    model_version: str = Field(..., examples=["v2"])


class ErrorDetail(BaseModel):
    kode: str
    pesan: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


def error(status: int, kode: str, pesan: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"kode": kode, "pesan": pesan}})


@app.exception_handler(RequestValidationError)
async def invalid_body(request: Request, exc: RequestValidationError):
    return error(400, "FORMAT_TIDAK_VALID", 'Body harus JSON berisi kolom "pertanyaan" bertipe teks.')


@app.exception_handler(Exception)
async def unexpected(request: Request, exc: Exception):
    log.exception("Kesalahan tak terduga")
    return error(500, "KESALAHAN_SERVER", "Terjadi kesalahan di server.")


@app.post(
    "/api/v1/predict",
    response_model=PredictResponse,
    responses={400: {"model": ErrorResponse}, 503: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Tebak intent satu pertanyaan",
)
def predict(body: PredictRequest):
    clf: IntentClassifier | None = state.get("clf")
    if clf is None:
        return error(503, "MODEL_BELUM_SIAP", "Model belum berhasil dimuat.")
    text = body.pertanyaan
    if not text.strip():
        return error(400, "PERTANYAAN_KOSONG", "Pertanyaan tidak boleh kosong.")
    if len(text) > config.MAX_LENGTH:
        return error(400, "PERTANYAAN_TERLALU_PANJANG", f"Pertanyaan maksimal {config.MAX_LENGTH} karakter.")
    return clf.predict(text)
