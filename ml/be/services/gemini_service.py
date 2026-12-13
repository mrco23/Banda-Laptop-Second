"""Pembungkus klien Gemini: generate teks, generate JSON terstruktur, dan embedding.

Semua error dari Gemini diubah menjadi ApiError supaya bentuk response tetap {"error": {...}}.
"""

import logging
from typing import TypeVar

import numpy as np
from google import genai
from google.genai import errors, types
from pydantic import BaseModel

from ..core.errors import ApiError

log = logging.getLogger("intent-api")
T = TypeVar("T", bound=BaseModel)
EMBED_BATCH = 100  # batas jumlah teks per request embedding


class GeminiService:
    def __init__(self, api_key: str, model: str, embed_model: str, embed_dim: int, timeout_ms: int):
        self.model = model
        self.embed_model = embed_model
        self.embed_dim = embed_dim
        # Coba ulang otomatis saat Gemini sibuk (503) atau kena rate limit sesaat (429).
        retry = types.HttpRetryOptions(attempts=3, initial_delay=1.0, max_delay=8.0, http_status_codes=[429, 500, 503])
        self._client = (
            genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=timeout_ms, retry_options=retry))
            if api_key else None
        )
        if not api_key:
            log.warning("GEMINI_API_KEY kosong: endpoint RAG akan menjawab 503.")

    @property
    def ready(self) -> bool:
        return self._client is not None

    def _require_client(self) -> genai.Client:
        if self._client is None:
            raise ApiError(503, "GEMINI_BELUM_SIAP", "GEMINI_API_KEY belum diatur di server.")
        return self._client

    def _call(self, fn, *args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except errors.APIError as e:
            log.warning("Gemini error %s: %s", e.code, e)
            if e.code == 429:
                raise ApiError(503, "GEMINI_KUOTA_HABIS", "Kuota Gemini habis, coba lagi sebentar.") from e
            if e.code in (401, 403):
                raise ApiError(503, "GEMINI_BELUM_SIAP", "API key Gemini tidak valid.") from e
            if e.code == 503:
                raise ApiError(503, "GEMINI_SIBUK", "Gemini sedang sibuk, coba lagi sebentar.") from e
            if e.code == 404:
                raise ApiError(503, "GEMINI_MODEL_TIDAK_ADA",
                               "Model Gemini tidak tersedia. Ganti GEMINI_MODEL / GEMINI_EMBED_MODEL di .env.") from e
            raise ApiError(502, "GEMINI_GAGAL", "Gemini gagal memproses permintaan.") from e
        except ApiError:
            raise
        except Exception as e:  # timeout, jaringan, dll.
            log.exception("Gagal menghubungi Gemini")
            raise ApiError(502, "GEMINI_GAGAL", "Tidak bisa menghubungi Gemini.") from e

    def generate_json(self, system: str, prompt: str, schema: type[T], temperature: float = 0) -> T:
        """Meminta Gemini menjawab dalam JSON sesuai skema Pydantic, lalu memvalidasinya."""
        client = self._require_client()
        config = types.GenerateContentConfig(
            system_instruction=system,
            temperature=temperature,
            response_mime_type="application/json",
            response_schema=schema,
        )
        resp = self._call(client.models.generate_content, model=self.model, contents=prompt, config=config)
        try:
            return schema.model_validate_json(resp.text or "{}")
        except Exception as e:
            log.warning("JSON Gemini tidak sesuai skema: %r", resp.text)
            raise ApiError(502, "GEMINI_FORMAT_SALAH", "Jawaban Gemini tidak sesuai format.") from e

    def embed(self, texts: list[str], task_type: str) -> np.ndarray:
        """Mengembalikan matriks (n, dim) yang sudah dinormalisasi (panjang 1) agar dot product = cosine."""
        client = self._require_client()
        config = types.EmbedContentConfig(task_type=task_type, output_dimensionality=self.embed_dim)
        vectors: list[list[float]] = []
        for i in range(0, len(texts), EMBED_BATCH):
            batch = texts[i : i + EMBED_BATCH]
            resp = self._call(client.models.embed_content, model=self.embed_model, contents=batch, config=config)
            vectors.extend(e.values for e in resp.embeddings)
        mat = np.asarray(vectors, dtype=np.float32)
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        return mat / np.clip(norms, 1e-12, None)
