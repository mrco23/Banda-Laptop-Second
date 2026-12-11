"""Membangun ulang indeks RAG dari dokumen Markdown di folder knowledge/.

Jalankan dari folder `ml/` setiap kali isi knowledge/ berubah:
    python -m be.ingest

Server yang sedang jalan perlu di-restart supaya memuat indeks baru.

    python -m be.ingest --if-missing   # hanya membangun jika indeks belum ada (dipakai saat container start)
"""

import logging
import sys

from .core import config
from .core.errors import ApiError
from .services.gemini_service import GeminiService
from .services.knowledge_service import KnowledgeStore, split_markdown

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger("intent-api")


def main(argv: list[str]) -> int:
    if "--if-missing" in argv and (config.INDEX_DIR / "index.faiss").exists():
        log.info("Indeks sudah ada di %s, ingest dilewati.", config.INDEX_DIR)
        return 0

    files = sorted(config.KNOWLEDGE_DIR.glob("*.md"))
    files = [f for f in files if not f.name.startswith("_") and f.name.lower() != "readme.md"]
    if not files:
        log.error("Tidak ada file .md di %s", config.KNOWLEDGE_DIR)
        return 1

    chunks = [c for f in files for c in split_markdown(f, config.CHUNK_CHARS, config.CHUNK_OVERLAP)]
    if not chunks:
        log.error("Semua bagian dokumen masih berisi [ISI ...]. Lengkapi dulu isinya.")
        return 1
    log.info("%d file -> %d potongan", len(files), len(chunks))

    gemini = GeminiService(
        config.GEMINI_API_KEY, config.GEMINI_MODEL, config.GEMINI_EMBED_MODEL,
        config.GEMINI_EMBED_DIM, config.GEMINI_TIMEOUT_MS,
    )
    try:
        vectors = gemini.embed([c.teks for c in chunks], task_type="RETRIEVAL_DOCUMENT")
    except ApiError as e:
        log.error("%s: %s", e.kode, e.pesan)
        return 1

    KnowledgeStore(config.INDEX_DIR).save(vectors, chunks, config.GEMINI_EMBED_MODEL)
    log.info("Indeks disimpan di %s (dim=%d)", config.INDEX_DIR, vectors.shape[1])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
