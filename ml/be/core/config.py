"""Pengaturan API. Nilai yang bisa diganti lewat environment variable dibaca di sini saja."""

import os
from pathlib import Path

from dotenv import load_dotenv

from intent_classifier import config as ml_config

ML_DIR = Path(__file__).resolve().parents[2]  # folder ml/
load_dotenv(ML_DIR / ".env")

APP_TITLE = "Banda Laptop Second — Intent & RAG API"
APP_DESCRIPTION = (
    "Menebak jenis pertanyaan calon pembeli (10 intent utama) dan menyusun jawaban "
    "untuk intent spesifikasi/rekomendasi dengan Gemini. Dipanggil oleh backend Express."
)
APP_VERSION = "1.1.0"
API_PREFIX = "/api/v1"

# --- Intent classifier ---
MODELS_DIR = Path(os.environ.get("INTENT_MODELS_DIR", ml_config.MODELS_DIR))
MAX_LENGTH = ml_config.MAX_LENGTH
TOP_K = 3

# --- Gemini ---
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_EMBED_MODEL = os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001")
GEMINI_EMBED_DIM = int(os.environ.get("GEMINI_EMBED_DIM", "768"))
GEMINI_TIMEOUT_MS = int(os.environ.get("GEMINI_TIMEOUT_MS", "30000"))

# --- RAG ---
KNOWLEDGE_DIR = Path(os.environ.get("RAG_KNOWLEDGE_DIR", ML_DIR / "knowledge"))
INDEX_DIR = Path(os.environ.get("RAG_INDEX_DIR", ML_DIR / "knowledge" / "_index"))
RAG_TOP_K = int(os.environ.get("RAG_TOP_K", "3"))
RAG_MIN_SCORE = float(os.environ.get("RAG_MIN_SCORE", "0.62"))  # cosine; potongan di bawah ini diabaikan
CHUNK_CHARS = 1200       # ±300 token per potongan
CHUNK_OVERLAP = 200
MAX_UNITS = 8            # unit laptop maksimal yang dimasukkan ke prompt
MAX_HISTORY = 6          # giliran chat terakhir yang dimasukkan ke prompt
