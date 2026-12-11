from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Product, StoreSetting
from app.schemas import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/chat", tags=["Chat"])


@router.post("", response_model=ChatResponse)
def chat_with_assistant(payload: ChatRequest, db: Session = Depends(get_db)):
    setting = db.query(StoreSetting).first()
    wa_number = setting.whatsapp_number if setting else "6281234567890"

    # Temporary keyword fallback until AE Intent + pgvector RAG pipeline is connected
    query_text = payload.message.strip().lower()
    available_units = (
        db.query(Product)
        .options(selectinload(Product.images))
        .filter(Product.is_available.is_(True), Product.stock_status == "ready")
        .all()
    )

    matched = [
        unit
        for unit in available_units
        if any(
            word in f"{unit.brand} {unit.name} {unit.processor}".lower()
            for word in query_text.split()
            if len(word) > 2
        )
    ][:3]

    if matched:
        reply = (
            "Berikut beberapa unit laptop yang sesuai dengan kata kunci Anda. "
            "Anda dapat melihat detail spesifikasi atau menghubungi admin melalui WhatsApp."
        )
    else:
        reply = (
            "Asisten AI sedang dalam tahap integrasi penuh. "
            "Silakan telusuri katalog atau hubungi admin melalui WhatsApp untuk rekomendasi unit."
        )

    return ChatResponse(
        reply=reply,
        recommended_units=matched,
        wa_number=wa_number,
    )