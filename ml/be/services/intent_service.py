"""Logika klasifikasi intent: memuat model dan memvalidasi pertanyaan. Tidak tahu apa-apa soal HTTP route."""

import logging
from pathlib import Path

from intent_classifier.predict import IntentClassifier

from ..core.errors import ApiError

log = logging.getLogger("intent-api")


class IntentService:
    def __init__(self, models_dir: Path, max_length: int, top_k: int):
        self.models_dir = models_dir
        self.max_length = max_length
        self.top_k = top_k
        self._clf: IntentClassifier | None = None

    def load(self) -> None:
        """Dipanggil sekali saat server menyala. Jika gagal, server tetap hidup dan menjawab 503."""
        try:
            self._clf = IntentClassifier(self.models_dir)
            log.info("Model %s dimuat dari %s", self._clf.version, self.models_dir)
        except Exception:
            log.exception("Model gagal dimuat dari %s", self.models_dir)
            self._clf = None

    @property
    def ready(self) -> bool:
        return self._clf is not None

    def predict(self, text: str) -> dict:
        if self._clf is None:
            raise ApiError(503, "MODEL_BELUM_SIAP", "Model belum berhasil dimuat.")
        if not text.strip():
            raise ApiError(400, "PERTANYAAN_KOSONG", "Pertanyaan tidak boleh kosong.")
        if len(text) > self.max_length:
            raise ApiError(400, "PERTANYAAN_TERLALU_PANJANG", f"Pertanyaan maksimal {self.max_length} karakter.")
        return self._clf.predict(text, top_k=self.top_k)
