"""Daftar URL untuk intent: path, method, skema response, dan teks Swagger. Logikanya ada di controller."""

from fastapi import APIRouter

from ..controllers import predict_controller
from ..schemas import ErrorResponse, PredictResponse

router = APIRouter(tags=["intent"])

router.add_api_route(
    "/predict",
    predict_controller.predict,
    methods=["POST"],
    response_model=PredictResponse,
    responses={400: {"model": ErrorResponse}, 503: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    summary="Tebak intent satu pertanyaan",
)
