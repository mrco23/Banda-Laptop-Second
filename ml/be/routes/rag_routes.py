"""Daftar URL untuk RAG (Gemini). Logikanya ada di controller."""

from fastapi import APIRouter

from ..controllers import rag_controller
from ..schemas import AnswerResponse, ErrorResponse, ExtractResponse

router = APIRouter(tags=["rag"])

_errors = {
    400: {"model": ErrorResponse},
    502: {"model": ErrorResponse, "description": "Gemini gagal / format jawaban salah"},
    503: {"model": ErrorResponse, "description": "API key belum diatur atau kuota habis"},
    500: {"model": ErrorResponse},
}

router.add_api_route(
    "/extract",
    rag_controller.extract,
    methods=["POST"],
    response_model=ExtractResponse,
    responses=_errors,
    summary="Ambil kriteria pencarian unit (budget, kebutuhan, merek, ...) dari pertanyaan",
    description="Hasilnya dipakai Express untuk query database unit, lalu dikirim ke /answer sebagai `filter`.",
)

router.add_api_route(
    "/answer",
    rag_controller.answer,
    methods=["POST"],
    response_model=AnswerResponse,
    responses=_errors,
    summary="Susun jawaban dari kandidat unit + knowledge base dengan Gemini",
    description="Dipakai untuk intent tanya_spesifikasi, rekomendasi, dan tanya_kondisi.",
)
