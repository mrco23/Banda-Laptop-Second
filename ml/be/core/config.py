"""Pengaturan API. Nilai yang bisa diganti lewat environment variable dibaca di sini saja."""

import os
from pathlib import Path

from intent_classifier import config as ml_config

APP_TITLE = "Banda Laptop Second — Intent API"
APP_DESCRIPTION = "Menebak jenis pertanyaan calon pembeli (10 intent utama). Dipanggil oleh backend Express."
APP_VERSION = "1.0.0"
API_PREFIX = "/api/v1"

MODELS_DIR = Path(os.environ.get("INTENT_MODELS_DIR", ml_config.MODELS_DIR))
MAX_LENGTH = ml_config.MAX_LENGTH
TOP_K = 3
