"""Handler prediksi intent: menerima body yang sudah divalidasi lalu meneruskannya ke service.

URL, method, dan dokumentasi Swagger-nya diatur di `routes/predict_routes.py`.
"""

from fastapi import Depends

from ..core.dependencies import get_intent_service
from ..schemas import PredictRequest
from ..services import IntentService


def predict(body: PredictRequest, service: IntentService = Depends(get_intent_service)) -> dict:
    return service.predict(body.pertanyaan)
