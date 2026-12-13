"""Semua angka dan keputusan dari `docs/pipeline/rancangan_pipeline.md` dikumpulkan di sini.

Ubah nilai di file ini (bukan di tengah kode) jika keputusan di dokumen rancangan berubah.
"""

import os
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]
MODELS_DIR = ML_DIR / "models"
REPORTS_DIR = ML_DIR / "reports"

# Tahap 1 — sumber data. Dataset tidak disimpan di Git (216 MB); arahkan dengan env INTENT_DATA jika perlu.
# Default: <Capstone>/Dataset/ di luar repo. `.parent.parent` (bukan `.parents[1]`) supaya tidak error saat
# ML_DIR berada dekat root, mis. /app di container. API tidak membaca dataset, jadi path ini cukup valid.
DEFAULT_DATA = Path(os.environ.get("INTENT_DATA", ML_DIR.parent.parent / "Dataset" / "dataset UMKM Final.xlsx"))
MAIN_SHEET = "data pertanyaan 40 intens"
EXTRA_TEST_SHEET = "data uji tambahan"
LABEL_COL = "intent_utama"
REQUIRED_COLUMNS = ("id", "pertanyaan", LABEL_COL, "sumber")

LABELS = (
    "di_luar_konteks", "info_toko", "klarifikasi", "minta_kontak_penjual", "rekomendasi",
    "sapaan", "tanya_harga", "tanya_ketersediaan", "tanya_kondisi", "tanya_spesifikasi",
)
OUT_OF_CONTEXT = "di_luar_konteks"
SOURCES = ("customer_asli", "dummy", "sintetis", "uji_tambahan")
EXTRA_TEST_SOURCE = "uji_tambahan"
MAX_LENGTH = 500

# Tahap 2 — baris yang dipertahankan jika kembar (angka kecil = prioritas).
SOURCE_PRIORITY = {"customer_asli": 0, "dummy": 1, "uji_tambahan": 2, "sintetis": 3}

# Tahap 3 — pembagian data dan kebocoran.
TRAIN_SOURCES = ("sintetis",)
TEST_SOURCES = ("customer_asli", "dummy", "uji_tambahan")
REAL_SOURCE = "customer_asli"
LEAKAGE_THRESHOLD = 0.8
SENSITIVITY_THRESHOLDS = (0.9, 0.8, 0.7)

# Tahap 5 & 7 — kandidat dan setelan yang dicoba.
CANDIDATES = ("tfidf_logreg", "tfidf_svm")
BASELINE = "keyword_baseline"
FEATURE_SETS = ("char_2_4", "char_2_5", "char_3_5", "word_1_2+char_2_5")
C_GRID = (0.1, 1.0, 10.0, 100.0)
# Setelan model v1 (sebelum tuning), untuk melaporkan pengaruh tuning.
UNTUNED_PARAMS = {
    "tfidf_logreg": {"features": "char_2_5", "C": 10.0},
    "tfidf_svm": {"features": "word_1_2+char_2_5", "C": 1.0},
}
CV_FOLDS = 5
GROUP_THRESHOLD = 0.8  # kalimat latih dengan kemiripan >= ini masuk kelompok CV yang sama
SEED = 42

# Tahap 8 — ambang keyakinan: persentil ke-5 keyakinan tebakan benar di CV.
CONFIDENCE_PERCENTILE = 5

# Tahap 0 — target minimal dan aturan pemilihan.
TARGETS = {
    "f1_macro": 0.85,
    "f1_macro_asli": 0.75,
    "f1_per_intent": 0.70,
    "selisih_baseline": 0.05,
    "tolak_di_luar_konteks": 0.80,   # >= 8 dari 10
    "tolak_keliru": 0.10,            # <= 10% pertanyaan relevan di bawah ambang
}
MIN_OUT_OF_CONTEXT_TESTS = 10
TIE_MARGIN = 0.03
MAX_MODEL_MB = 50
MAX_LATENCY_MS = 100
