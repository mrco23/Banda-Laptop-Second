"""REST API klasifikasi intent (FastAPI) — titik masuk aplikasi.

Jalankan dari folder `ml/`:
    uvicorn be.main:app --reload --port 8000

Dokumentasi yang bisa dicoba langsung (Swagger): http://localhost:8000/docs

Susunan modul:
    core/         pengaturan (config) dan error handler
    schemas/      bentuk request & response (Pydantic)
    services/     logika: memuat model dan memprediksi
    controllers/  handler request, memanggil service
    routes/       daftar URL: path + method → handler di controllers/
    middleware/   logging request dan waktu proses
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .core import config
from .core.errors import register_exception_handlers
from .middleware import RequestLoggingMiddleware
from .routes import api_router
from .services import GeminiService, IntentService, KnowledgeStore, RagService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Model dan indeks dimuat sekali saat server menyala.
    service = IntentService(config.MODELS_DIR, config.MAX_LENGTH, config.TOP_K)
    service.load()
    app.state.intent_service = service

    gemini = GeminiService(
        config.GEMINI_API_KEY, config.GEMINI_MODEL, config.GEMINI_EMBED_MODEL,
        config.GEMINI_EMBED_DIM, config.GEMINI_TIMEOUT_MS,
    )
    store = KnowledgeStore(config.INDEX_DIR)
    store.load()
    app.state.rag_service = RagService(
        gemini, store,
        top_k=config.RAG_TOP_K, min_score=config.RAG_MIN_SCORE, max_units=config.MAX_UNITS,
        max_history=config.MAX_HISTORY, max_length=config.MAX_LENGTH,
    )
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title=config.APP_TITLE,
        description=config.APP_DESCRIPTION,
        version=config.APP_VERSION,
        lifespan=lifespan,
    )
    app.add_middleware(RequestLoggingMiddleware)
    register_exception_handlers(app)
    app.include_router(api_router, prefix=config.API_PREFIX)

    @app.get("/health", tags=["status"], summary="Cek kesiapan layanan")
    def health() -> dict:
        """Dipakai health check hosting. Selalu 200 selama server hidup; isinya menunjukkan
        komponen mana yang siap."""
        return {
            "status": "ok",
            "model_intent": app.state.intent_service.ready,
            "gemini": bool(config.GEMINI_API_KEY),
            "indeks_rag": app.state.rag_service.store.ready,
            "versi": config.APP_VERSION,
        }

    return app


app = create_app()
