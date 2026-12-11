from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

# ==========================================
# 1. AUTH SCHEMAS
# ==========================================
class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)

class AdminResponse(BaseModel):
    id: int
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminResponse

# ==========================================
# 2. PRODUCT IMAGE SCHEMAS
# ==========================================
class ProductImageResponse(BaseModel):
    id: int
    product_id: int
    image_url: str
    storage_path: str
    is_primary: bool
    sort_order: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ReorderImagesRequest(BaseModel):
    image_ids: list[int] = Field(..., min_length=1)

# ==========================================
# 3. PRODUCT / UNIT SCHEMAS (Frontend-Aligned)
# ==========================================
class UnitCreate(BaseModel):
    id_unit: str | None = Field(default=None, max_length=20)
    merek: str = Field(..., min_length=1, max_length=100)
    tipe: str = Field(..., min_length=1, max_length=255)
    prosesor: str = Field(..., min_length=1, max_length=150)
    ram_gb: int = Field(..., gt=0)
    penyimpanan_gb: int = Field(..., gt=0)
    ukuran_layar_inci: float | None = Field(default=None, gt=0)
    harga_jual: int = Field(..., gt=0)
    status_stok: Literal["ready", "sold"] = "ready"
    aktif: bool = True
    kondisi: str | None = Field(default=None, max_length=50)
    kondisi_ringkas: str | None = None

class UnitUpdate(BaseModel):
    merek: str | None = Field(default=None, min_length=1, max_length=100)
    tipe: str | None = Field(default=None, min_length=1, max_length=255)
    prosesor: str | None = Field(default=None, min_length=1, max_length=150)
    ram_gb: int | None = Field(default=None, gt=0)
    penyimpanan_gb: int | None = Field(default=None, gt=0)
    ukuran_layar_inci: float | None = Field(default=None, gt=0)
    harga_jual: int | None = Field(default=None, gt=0)
    status_stok: Literal["ready", "sold"] | None = None
    aktif: bool | None = None
    kondisi: str | None = Field(default=None, max_length=50)
    kondisi_ringkas: str | None = None

class UnitResponse(BaseModel):
    id_unit: str
    merek: str
    tipe: str
    prosesor: str
    ram_gb: int
    penyimpanan_gb: int
    ukuran_layar_inci: float | None = None
    harga_jual: int
    status_stok: str
    aktif: bool
    kondisi: str | None = None
    kondisi_ringkas: str | None = None
    foto: list[str] = []
    images: list[ProductImageResponse] = []

    @model_validator(mode="before")
    @classmethod
    def map_from_orm(cls, data):
        # Converts a SQLAlchemy Product instance into the frontend's expected dict
        if hasattr(data, "__tablename__"):
            sorted_imgs = sorted(
                getattr(data, "images", []) or [],
                key=lambda img: (not img.is_primary, img.sort_order),
            )
            return {
                "id_unit": getattr(data, "unit_code", None) or f"LP{data.id:03d}",
                "merek": data.brand,
                "tipe": data.name,
                "prosesor": data.processor,
                "ram_gb": int(data.ram),
                "penyimpanan_gb": int(data.storage),
                "ukuran_layar_inci": float(data.screen_size) if data.screen_size else None,
                "harga_jual": int(data.price),
                "status_stok": data.stock_status,
                "aktif": data.is_available,
                "kondisi": data.condition_grade,
                "kondisi_ringkas": data.description,
                "foto": [img.image_url for img in sorted_imgs],
                "images": sorted_imgs,
            }
        return data

# ==========================================
# 4. STORE SETTINGS SCHEMAS
# ==========================================
class StoreSettingUpdate(BaseModel):
    wa_number: str = Field(..., pattern=r"^62\d{8,13}$")

class StoreSettingResponse(BaseModel):
    wa_number: str
    updated_at: datetime

    @model_validator(mode="before")
    @classmethod
    def map_from_orm(cls, data):
        if hasattr(data, "__tablename__"):
            return {
                "wa_number": data.whatsapp_number,
                "updated_at": data.updated_at,
            }
        return data

# ==========================================
# 5. CHATBOT SCHEMAS
# ==========================================
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)

class ChatResponse(BaseModel):
    reply: str
    recommended_units: list[UnitResponse] = []
    wa_number: str | None = None