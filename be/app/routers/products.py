from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Admin, Product, ProductImage
from app.schemas import (
    ProductImageResponse,
    ReorderImagesRequest,
    UnitCreate,
    UnitResponse,
    UnitUpdate,
)
from app.services.auth import get_current_admin
from app.services.storage import delete_product_image, upload_product_image

router = APIRouter(prefix="/api/products", tags=["Products"])


def _generate_next_unit_code(db: Session) -> str:
    latest = db.query(Product).order_by(Product.id.desc()).first()
    next_num = (latest.id + 1) if latest else 1
    candidate = f"LP{next_num:03d}"
    while db.query(Product).filter(Product.unit_code == candidate).first():
        next_num += 1
        candidate = f"LP{next_num:03d}"
    return candidate


def _get_product_or_404(db: Session, unit_code: str) -> Product:
    product = (
        db.query(Product)
        .options(selectinload(Product.images))
        .filter(Product.unit_code == unit_code.upper())
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unit '{unit_code}' tidak ditemukan.",
        )
    return product


# ==========================================
# PUBLIC CATALOG ENDPOINTS
# ==========================================
@router.get("", response_model=list[UnitResponse])
def list_products(
    search: str | None = Query(default=None),
    merek: str | None = Query(default=None),
    status_stok: str | None = Query(default=None),
    max_harga: int | None = Query(default=None, gt=0),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Product).options(selectinload(Product.images))

    if not include_inactive:
        query = query.filter(Product.is_available.is_(True))
    if merek:
        query = query.filter(Product.brand.ilike(merek.strip()))
    if status_stok:
        query = query.filter(Product.stock_status == status_stok.strip().lower())
    if max_harga is not None:
        query = query.filter(Product.price <= max_harga)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Product.unit_code.ilike(term),
                Product.brand.ilike(term),
                Product.name.ilike(term),
                Product.processor.ilike(term),
                Product.description.ilike(term),
            )
        )

    return query.order_by(Product.id.asc()).all()


@router.get("/{unit_code}", response_model=UnitResponse)
def get_product_detail(unit_code: str, db: Session = Depends(get_db)):
    return _get_product_or_404(db, unit_code)


# ==========================================
# ADMIN CRUD ENDPOINTS
# ==========================================
@router.post("", response_model=UnitResponse, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: UnitCreate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    unit_code = (
        payload.id_unit.strip().upper()
        if payload.id_unit and payload.id_unit.strip()
        else _generate_next_unit_code(db)
    )

    if db.query(Product).filter(Product.unit_code == unit_code).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kode unit '{unit_code}' sudah digunakan.",
        )

    product = Product(
        unit_code=unit_code,
        brand=payload.merek.strip(),
        name=payload.tipe.strip(),
        processor=payload.prosesor.strip(),
        ram=str(payload.ram_gb),
        storage=str(payload.penyimpanan_gb),
        screen_size=str(payload.ukuran_layar_inci) if payload.ukuran_layar_inci is not None else None,
        price=payload.harga_jual,
        stock_status=payload.status_stok,
        is_available=payload.aktif,
        condition_grade=payload.kondisi,
        description=payload.kondisi_ringkas,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.put("/{unit_code}", response_model=UnitResponse)
def update_product(
    unit_code: str,
    payload: UnitUpdate,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    product = _get_product_or_404(db, unit_code)
    updates = payload.model_dump(exclude_unset=True)

    field_map = {
        "merek": "brand",
        "tipe": "name",
        "prosesor": "processor",
        "harga_jual": "price",
        "status_stok": "stock_status",
        "aktif": "is_available",
        "kondisi": "condition_grade",
        "kondisi_ringkas": "description",
    }

    for fe_key, value in updates.items():
        if fe_key == "ram_gb":
            product.ram = str(value)
        elif fe_key == "penyimpanan_gb":
            product.storage = str(value)
        elif fe_key == "ukuran_layar_inci":
            product.screen_size = str(value) if value is not None else None
        elif fe_key in field_map:
            setattr(product, field_map[fe_key], value)

    db.commit()
    db.refresh(product)
    return product


@router.delete("/{unit_code}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    unit_code: str,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    product = _get_product_or_404(db, unit_code)
    storage_paths = [img.storage_path for img in product.images]

    db.delete(product)
    db.commit()

    for path in storage_paths:
        delete_product_image(path)


# ==========================================
# ADMIN PRODUCT IMAGE ENDPOINTS
# ==========================================
@router.post(
    "/{unit_code}/images",
    response_model=list[ProductImageResponse],
    status_code=status.HTTP_201_CREATED,
)
async def upload_unit_images(
    unit_code: str,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    product = _get_product_or_404(db, unit_code)
    has_primary = any(img.is_primary for img in product.images)
    next_order = max((img.sort_order for img in product.images), default=-1) + 1

    uploaded_records: list[ProductImage] = []
    uploaded_paths: list[str] = []

    try:
        for idx, file in enumerate(files):
            public_url, storage_path = await upload_product_image(file, product.unit_code)
            uploaded_paths.append(storage_path)

            is_primary = (not has_primary) and (idx == 0)
            img = ProductImage(
                product_id=product.id,
                image_url=public_url,
                storage_path=storage_path,
                is_primary=is_primary,
                sort_order=next_order + idx,
            )
            db.add(img)
            uploaded_records.append(img)

        db.commit()
        for img in uploaded_records:
            db.refresh(img)
        return uploaded_records
    except Exception:
        db.rollback()
        for path in uploaded_paths:
            delete_product_image(path)
        raise


@router.put("/{unit_code}/images/reorder", response_model=UnitResponse)
def reorder_unit_images(
    unit_code: str,
    payload: ReorderImagesRequest,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    product = _get_product_or_404(db, unit_code)
    images_by_id = {img.id: img for img in product.images}

    if set(payload.image_ids) != set(images_by_id.keys()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Daftar image_ids harus mencakup semua foto milik unit ini.",
        )

    for index, image_id in enumerate(payload.image_ids):
        img = images_by_id[image_id]
        img.sort_order = index
        img.is_primary = index == 0

    db.commit()
    db.refresh(product)
    return product


@router.delete("/{unit_code}/images/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_unit_image(
    unit_code: str,
    image_id: int,
    db: Session = Depends(get_db),
    _: Admin = Depends(get_current_admin),
):
    product = _get_product_or_404(db, unit_code)
    target = next((img for img in product.images if img.id == image_id), None)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Foto tidak ditemukan pada unit ini.",
        )

    storage_path = target.storage_path
    was_primary = target.is_primary

    db.delete(target)
    db.flush()

    if was_primary:
        remaining = (
            db.query(ProductImage)
            .filter(ProductImage.product_id == product.id)
            .order_by(ProductImage.sort_order.asc())
            .first()
        )
        if remaining:
            remaining.is_primary = True

    db.commit()
    delete_product_image(storage_path)