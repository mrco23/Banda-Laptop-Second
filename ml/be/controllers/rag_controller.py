"""Handler RAG: ekstraksi kriteria dan penyusunan jawaban. URL-nya diatur di `routes/rag_routes.py`."""

from fastapi import Depends

from ..core.dependencies import get_rag_service
from ..schemas import AnswerRequest, ExtractRequest
from ..services import RagService


def extract(body: ExtractRequest, service: RagService = Depends(get_rag_service)):
    return service.extract(body)


def answer(body: AnswerRequest, service: RagService = Depends(get_rag_service)) -> dict:
    return service.answer(body)
