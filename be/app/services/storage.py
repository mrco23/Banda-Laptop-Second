import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from supabase import Client, create_client

from app.config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB

supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)


async def upload_product_image(file: UploadFile, unit_code: str) -> tuple[str, str]:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format gambar harus JPG, PNG, atau WEBP.",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ukuran gambar maksimal 5 MB.",
        )

    ext = Path(file.filename or "image.jpg").suffix.lower() or ".jpg"
    storage_path = f"{unit_code}/{uuid.uuid4().hex}{ext}"

    try:
        supabase.storage.from_(settings.SUPABASE_BUCKET).upload(
            path=storage_path,
            file=content,
            file_options={"content-type": file.content_type},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal mengunggah gambar ke Supabase Storage: {exc}",
        )

    public_url = supabase.storage.from_(settings.SUPABASE_BUCKET).get_public_url(storage_path)
    return public_url, storage_path


def delete_product_image(storage_path: str) -> None:
    try:
        supabase.storage.from_(settings.SUPABASE_BUCKET).remove([storage_path])
    except Exception:
        # Log or ignore missing storage files so DB cleanup isn't blocked
        pass