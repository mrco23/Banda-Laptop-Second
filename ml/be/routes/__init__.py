"""Menggabungkan semua router. Endpoint baru cukup didaftarkan di sini."""

from fastapi import APIRouter

from .predict_routes import router as predict_router

api_router = APIRouter()
api_router.include_router(predict_router)

__all__ = ["api_router"]
