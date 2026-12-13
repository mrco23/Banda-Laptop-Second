"""Convert the 'data inventoris final' sheet of Data Laptop.xlsx into units.json.

One row = one physical unit (used laptops are never merged into a stock count).

Usage:
    python scripts/clean_dataset.py "<path to Data Laptop.xlsx>" fe/src/data/units.json
"""

import json
import re
import sys
from pathlib import Path

import pandas as pd

SHEET = "data inventoris final"


def parse_price(value):
    digits = re.sub(r"[^\d]", "", str(value))
    return int(digits) if digits else None


def main(src, dst):
    df = pd.read_excel(src, sheet_name=SHEET)
    df = df.rename(columns={"A": "id_unit"})

    units = []
    for row in df.itertuples(index=False):
        units.append(
            {
                "id_unit": str(row.id_unit).strip(),
                "merek": str(row.merek).strip(),
                "tipe": str(row.tipe).strip(),
                "prosesor": re.sub(r"\s+", " ", str(row.prosesor)).strip(),
                "ram_gb": int(row.ram_gb),
                "penyimpanan_gb": int(row.penyimpanan),
                "ukuran_layar_inci": float(row.ukuran_layar_inci),
                "harga_jual": parse_price(row.harga_jual),
                "status_stok": str(row.status).strip().lower(),  # ready | sold
                "aktif": True,  # admin toggle: shown or hidden on the site
                "kondisi": None,  # e.g. "A" / "B" / "C", filled in by admin
                "kondisi_ringkas": None,  # e.g. "Baterai 85%, lecet halus"
                "foto": [],
            }
        )

    ids = [u["id_unit"] for u in units]
    assert len(ids) == len(set(ids)), "duplicate id_unit"
    assert all(u["status_stok"] in {"ready", "sold"} for u in units)
    assert all(u["harga_jual"] for u in units)

    Path(dst).parent.mkdir(parents=True, exist_ok=True)
    Path(dst).write_text(json.dumps(units, ensure_ascii=False, indent=2), encoding="utf-8")
    ready = sum(u["status_stok"] == "ready" for u in units)
    print(f"{len(units)} units written to {dst} ({ready} ready)")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
