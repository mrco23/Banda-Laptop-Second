"""Knowledge base RAG: memotong dokumen, menyimpan indeks vektor, dan mencari potongan yang relevan.

Vector database: FAISS (`IndexFlatIP`). Karena embedding sudah dinormalisasi, inner product = cosine similarity.
FAISS berjalan di dalam proses API (tanpa server terpisah), jadi cocok untuk hosting gratis.

Indeks disimpan sebagai dua file di INDEX_DIR:
    index.faiss   indeks vektor FAISS (n, dim)
    chunks.json   teks + sumber tiap potongan, urutannya sama dengan id di index.faiss
"""

import json
import logging
import re
from dataclasses import asdict, dataclass
from pathlib import Path

import faiss
import numpy as np

log = logging.getLogger("intent-api")
PLACEHOLDER = re.compile(r"\[ISI[: ]")  # penanda bagian dokumen yang belum diisi tim


@dataclass
class Chunk:
    sumber: str   # nama file
    judul: str    # heading terdekat
    teks: str


def split_markdown(path: Path, max_chars: int, overlap: int) -> list[Chunk]:
    """Memotong per heading (#, ##, ###), lalu memotong lagi bagian yang terlalu panjang."""
    text = path.read_text(encoding="utf-8")
    sections: list[tuple[str, str]] = []
    title, buf = path.stem, []
    for line in text.splitlines():
        m = re.match(r"^#{1,3}\s+(.*)", line)
        if m:
            if "".join(buf).strip():
                sections.append((title, "\n".join(buf).strip()))
            title, buf = m.group(1).strip(), []
        else:
            buf.append(line)
    if "".join(buf).strip():
        sections.append((title, "\n".join(buf).strip()))

    chunks: list[Chunk] = []
    for judul, body in sections:
        if PLACEHOLDER.search(body):
            log.warning("Lewati '%s' di %s: masih berisi [ISI ...]", judul, path.name)
            continue
        start = 0
        while start < len(body):
            end = min(len(body), start + max_chars)
            if end < len(body):  # potong di akhir paragraf/kalimat terdekat
                cut = max(body.rfind("\n\n", start, end), body.rfind(". ", start, end))
                if cut > start + max_chars // 2:
                    end = cut + 1
            chunks.append(Chunk(path.name, judul, f"{judul}\n{body[start:end].strip()}"))
            if end >= len(body):
                break
            start = max(end - overlap, start + 1)
    return chunks


class KnowledgeStore:
    def __init__(self, index_dir: Path):
        self.index_dir = index_dir
        self.index: faiss.Index | None = None
        self.chunks: list[Chunk] = []

    def load(self) -> None:
        idx_path, meta_path = self.index_dir / "index.faiss", self.index_dir / "chunks.json"
        if not idx_path.exists() or not meta_path.exists():
            log.warning("Indeks RAG belum ada di %s. Jalankan: python -m be.ingest", self.index_dir)
            return
        self.index = faiss.read_index(str(idx_path))
        self.chunks = [Chunk(**c) for c in json.loads(meta_path.read_text(encoding="utf-8"))["chunks"]]
        if self.index.ntotal != len(self.chunks):
            log.error("Indeks rusak: %d vektor vs %d potongan. Jalankan ulang ingest.", self.index.ntotal, len(self.chunks))
            self.index, self.chunks = None, []
            return
        log.info("Indeks RAG (FAISS) dimuat: %d potongan", len(self.chunks))

    def save(self, vectors: np.ndarray, chunks: list[Chunk], embed_model: str) -> None:
        self.index_dir.mkdir(parents=True, exist_ok=True)
        vectors = np.ascontiguousarray(vectors, dtype="float32")
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)
        faiss.write_index(index, str(self.index_dir / "index.faiss"))
        (self.index_dir / "vectors.npy").unlink(missing_ok=True)  # format lama
        meta = {"embed_model": embed_model, "dim": int(vectors.shape[1]), "chunks": [asdict(c) for c in chunks]}
        (self.index_dir / "chunks.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    @property
    def ready(self) -> bool:
        return self.index is not None and len(self.chunks) > 0

    def search(self, query_vec: np.ndarray, k: int, min_score: float) -> list[tuple[Chunk, float]]:
        if not self.ready:
            return []
        q = np.ascontiguousarray(query_vec, dtype="float32").reshape(1, -1)
        scores, ids = self.index.search(q, min(k, self.index.ntotal))
        return [(self.chunks[i], float(s)) for s, i in zip(scores[0], ids[0]) if i >= 0 and s >= min_score]
