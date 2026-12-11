# be/seed.py
import json
from pathlib import Path
from app.database import SessionLocal
from app.models import Admin, Product, StoreSetting
from app.services.auth import hash_password

INITIAL_ADMIN_EMAIL = "admin@bandalaptop.com"
INITIAL_ADMIN_PASSWORD = "AdminPassword123!"
INITIAL_WA_NUMBER = "6281234567890"


def seed_database():
    db = SessionLocal()
    try:
        # 1. Seed Initial Admin
        existing_admin = db.query(Admin).filter(Admin.email == INITIAL_ADMIN_EMAIL).first()
        if not existing_admin:
            admin = Admin(
                email=INITIAL_ADMIN_EMAIL,
                password_hash=hash_password(INITIAL_ADMIN_PASSWORD),
            )
            db.add(admin)
            print(f"[+] Created admin: {INITIAL_ADMIN_EMAIL}")
        else:
            print(f"[=] Admin already exists: {INITIAL_ADMIN_EMAIL}")

        # 2. Seed Default Store Settings (WhatsApp Number)
        existing_setting = db.query(StoreSetting).first()
        if not existing_setting:
            setting = StoreSetting(whatsapp_number=INITIAL_WA_NUMBER)
            db.add(setting)
            print(f"[+] Created store setting with WA: {INITIAL_WA_NUMBER}")
        else:
            print(f"[=] Store setting already exists: {existing_setting.whatsapp_number}")

        # 3. Seed Initial Products from fe/src/data/units.json (if found)
        units_path = Path(__file__).resolve().parent.parent / "fe" / "src" / "data" / "units.json"
        if units_path.exists():
            with open(units_path, "r", encoding="utf-8") as f:
                units_data = json.load(f)

            added_count = 0
            for item in units_data:
                exists = db.query(Product).filter(Product.unit_code == item["id_unit"]).first()
                if not exists:
                    product = Product(
                        unit_code=item["id_unit"],
                        brand=item["merek"],
                        name=item["tipe"],
                        processor=item["prosesor"],
                        ram=str(item["ram_gb"]),
                        storage=str(item["penyimpanan_gb"]),
                        screen_size=str(item["ukuran_layar_inci"]) if item.get("ukuran_layar_inci") else None,
                        price=item["harga_jual"],
                        stock_status=item.get("status_stok", "ready"),
                        is_available=item.get("aktif", True),
                        condition_grade=item.get("kondisi"),
                        description=item.get("kondisi_ringkas"),
                    )
                    db.add(product)
                    added_count += 1
            print(f"[+] Seeded {added_count} laptop units from units.json")
        else:
            print(f"[!] units.json not found at {units_path} (skipped product seed)")

        db.commit()
        print("Database seeding complete!")
    except Exception as e:
        db.rollback()
        print(f"[X] Error seeding database: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
