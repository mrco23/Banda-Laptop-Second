from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Admin, StoreSetting
from app.schemas import StoreSettingResponse, StoreSettingUpdate
from app.services.auth import get_current_admin

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("", response_model=StoreSettingResponse)
def get_store_settings(db: Session = Depends(get_db)):
    setting = db.query(StoreSetting).first()
    if not setting:
        setting = StoreSetting(whatsapp_number="6281234567890")
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.put("", response_model=StoreSettingResponse)
def update_store_settings(
    payload: StoreSettingUpdate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    setting = db.query(StoreSetting).first()
    if not setting:
        setting = StoreSetting(whatsapp_number=payload.wa_number)
        db.add(setting)
    else:
        setting.whatsapp_number = payload.wa_number

    db.commit()
    db.refresh(setting)
    return setting