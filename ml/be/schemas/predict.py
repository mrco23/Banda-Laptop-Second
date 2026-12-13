from pydantic import BaseModel, Field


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
