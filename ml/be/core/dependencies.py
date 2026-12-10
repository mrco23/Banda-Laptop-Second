"""Dependency FastAPI: mengambil objek yang dibuat saat server menyala (lihat lifespan di main.py)."""

from fastapi import Request

from ..services import IntentService


def get_intent_service(request: Request) -> IntentService:
    return request.app.state.intent_service
