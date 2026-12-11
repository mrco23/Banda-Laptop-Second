"""Dependency FastAPI: mengambil objek yang dibuat saat server menyala (lihat lifespan di main.py)."""

from fastapi import Request

from ..services import IntentService, RagService


def get_intent_service(request: Request) -> IntentService:
    return request.app.state.intent_service


def get_rag_service(request: Request) -> RagService:
    return request.app.state.rag_service
