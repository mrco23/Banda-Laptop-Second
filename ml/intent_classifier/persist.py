"""Tahap 9 — simpan model final, metadata, arsip versi lama, dan uji muat ulang."""

import json
import platform
import shutil
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import scipy
import sklearn

from . import config

MODEL_FILE = "intent_model.joblib"
METADATA_FILE = "metadata.json"

# Kalimat uji cepat setelah menyimpan (Tahap 9.4).
SMOKE_SENTENCES = [
    "masih ready bg?",
    "brp harga thinkpad t14?",
    "batre nya masih awet ga kak",
    "spek ram nya berapa min",
    "budget 5jt buat kuliah enaknya apa",
    "lokasi toko dimana bang",
    "minta no wa nya dong",
    "assalamualaikum",
    "maksudnya gimana?",
    "siapa presiden indonesia sekarang",
]


def library_versions() -> dict:
    return {"python": platform.python_version(), "sklearn": sklearn.__version__, "pandas": pd.__version__,
            "numpy": np.__version__, "scipy": scipy.__version__, "joblib": joblib.__version__}


def _version_number(tag: str) -> int:
    return int(str(tag).lstrip("v")) if str(tag).lstrip("v").isdigit() else 0


def current_version(models_dir: Path = config.MODELS_DIR) -> str | None:
    meta = models_dir / METADATA_FILE
    if (models_dir / MODEL_FILE).exists() and meta.exists():
        return json.loads(meta.read_text(encoding="utf-8")).get("version", "v1")
    return None


def next_version(models_dir: Path = config.MODELS_DIR) -> str:
    tags = [p.name for p in (models_dir / "arsip").glob("v*") if p.is_dir()]
    if (cur := current_version(models_dir)):
        tags.append(cur)
    return f"v{max([_version_number(t) for t in tags] or [0]) + 1}"


def archive_current(models_dir: Path = config.MODELS_DIR) -> Path | None:
    """Pindahkan model + metadata yang sedang dipakai ke models/arsip/<versi>/."""
    version = current_version(models_dir)
    if version is None:
        return None
    dest = models_dir / "arsip" / version
    dest.mkdir(parents=True, exist_ok=True)
    for name in (MODEL_FILE, METADATA_FILE):
        shutil.move(str(models_dir / name), str(dest / name))
    return dest


def _snapshot(model) -> list:
    proba = model.predict_proba(SMOKE_SENTENCES)
    return [(model.classes_[i], round(float(p[i]), 6)) for p, i in zip(proba, proba.argmax(axis=1))]


def save_model(model, metadata: dict, models_dir: Path = config.MODELS_DIR) -> dict:
    """Arsipkan versi lama, simpan versi baru, lalu muat ulang dan cocokkan hasil (uji cepat)."""
    models_dir.mkdir(parents=True, exist_ok=True)
    version = next_version(models_dir)
    archived = archive_current(models_dir)
    metadata = {"version": version, "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                **metadata, "versions": library_versions()}

    before = _snapshot(model)
    joblib.dump(model, models_dir / MODEL_FILE)
    (models_dir / METADATA_FILE).write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")

    after = _snapshot(joblib.load(models_dir / MODEL_FILE))
    if before != after:
        raise RuntimeError(f"Uji muat ulang gagal: hasil sebelum dan sesudah disimpan berbeda.\n{before}\n{after}")
    return {"version": version, "archived_to": str(archived) if archived else None,
            "smoke_test": list(zip(SMOKE_SENTENCES, after))}
