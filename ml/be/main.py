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
from .services import IntentService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Model dimuat sekali saat server menyala.
    service = IntentService(config.MODELS_DIR, config.MAX_LENGTH, config.TOP_K)
    service.load()
    app.state.intent_service = service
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
    return app


app = create_app()
