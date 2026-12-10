"""Tahap 5 — model kandidat dan baseline.

Kedua kandidat memakai fitur TF-IDF yang sama (dipilih lewat tuning di Tahap 7),
sehingga yang dibandingkan hanya classifier-nya. SVM dikalibrasi agar memberi probabilitas.
"""

from collections import Counter

import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from . import config
from .preprocessing import normalize_text


def _tfidf(analyzer: str, ngram_range: tuple, preprocess: bool) -> TfidfVectorizer:
    extra = {"token_pattern": r"(?u)\b\w+\b"} if analyzer == "word" else {}
    return TfidfVectorizer(
        preprocessor=normalize_text if preprocess else None,  # None = hanya huruf kecil (ablation)
        analyzer=analyzer, ngram_range=ngram_range, sublinear_tf=True, **extra,
    )


def make_features(name: str, preprocess: bool = True):
    """Nama fitur dari config.FEATURE_SETS -> transformer TF-IDF."""
    if name == "char_2_4":
        return _tfidf("char_wb", (2, 4), preprocess)
    if name == "char_2_5":
        return _tfidf("char_wb", (2, 5), preprocess)
    if name == "char_3_5":
        return _tfidf("char_wb", (3, 5), preprocess)
    if name == "word_1_2+char_2_5":
        return FeatureUnion([("word", _tfidf("word", (1, 2), preprocess)), ("char", _tfidf("char_wb", (2, 5), preprocess))])
    raise ValueError(f"Fitur tidak dikenal: {name}")


def build_model(name: str, features: str = "char_2_5", C: float = 1.0,
                class_weight: str | None = "balanced", preprocess: bool = True):
    if name == config.BASELINE:
        return KeywordBaseline()
    if name == "tfidf_logreg":
        clf = LogisticRegression(C=C, class_weight=class_weight, max_iter=5000, random_state=config.SEED)
    elif name == "tfidf_svm":
        # Kalibrasi sigmoid (cocok untuk data kecil) lewat CV 5 bagian di data latih.
        clf = CalibratedClassifierCV(
            LinearSVC(C=C, class_weight=class_weight, max_iter=10000, random_state=config.SEED),
            method="sigmoid", cv=5,
        )
    else:
        raise ValueError(f"Model tidak dikenal: {name}")
    return Pipeline([("features", make_features(features, preprocess)), ("clf", clf)])


# Kata kunci baseline (disusun setelah melihat chat asli, jadi skornya cenderung optimis — Tahap 5.5).
KEYWORDS = {
    "minta_kontak_penjual": ["nomor", "kontak", "wa", "whatsapp", "booking", "keep", "pesan", "ambil", "checkout"],
    "info_toko": ["lokasi", "alamat", "toko", "daerah", "posisi", "dimana", "cod", "buka", "maps", "kirim", "ongkir"],
    "tanya_kondisi": ["kondisi", "kelengkapan", "kelengkapannya", "lengkap", "baterai", "mulus", "lecet", "minus",
                      "garansi", "charger", "dus", "tahan"],
    "rekomendasi": ["rekomendasi", "saran", "cocok", "untuk", "budget", "kuliah", "desain", "editing", "gaming",
                    "kerja", "programmer", "coding", "kantor"],
    "tanya_spesifikasi": ["spesifikasi", "ram", "prosesor", "ssd", "hdd", "storage", "layar", "vga", "gen", "core"],
    "tanya_harga": ["harga", "harganya", "berapa", "nego", "pas", "kurang", "diskon"],
    "tanya_ketersediaan": ["ready", "ada", "masih", "stok", "jual", "tersedia", "sisa"],
    "sapaan": ["assalamualaikum", "halo", "hai", "hi", "pagi", "siang", "sore", "malam", "permisi", "salam", "p"],
}


class KeywordBaseline(BaseEstimator, ClassifierMixin):
    """Intent dengan kata kunci terbanyak menang; tanpa kecocokan -> intent terbanyak di data latih."""

    def fit(self, X, y):
        self.classes_ = np.unique(y)
        self.default_ = Counter(y).most_common(1)[0][0]
        self.keywords_ = {k: set(v) for k, v in KEYWORDS.items() if k in set(self.classes_)}
        return self

    def predict(self, X):
        preds = []
        for text in X:
            tokens = normalize_text(text).split()
            scores = {intent: sum(tok in kws for tok in tokens) for intent, kws in self.keywords_.items()}
            best = max(scores.values(), default=0)
            preds.append(self.default_ if best == 0 else next(i for i, s in scores.items() if s == best))
        return np.array(preds)
