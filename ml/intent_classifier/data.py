"""Tahap 1–3 — memuat, memvalidasi, membersihkan, dan membagi data tanpa kebocoran."""

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse.csgraph import connected_components
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from . import config
from .preprocessing import normalize_text


class DataValidationError(ValueError):
    """Dataset tidak layak dipakai; pipeline berhenti (Tahap 1.3 dan 2.3)."""


@dataclass
class DataReport:
    path: str = ""                                      # folder data
    sha256: dict = field(default_factory=dict)          # hash per file
    n_raw: dict = field(default_factory=dict)           # jumlah baris per file
    dropped_empty: int = 0
    dropped_duplicates: int = 0
    duplicates_by_intent: dict = field(default_factory=dict)
    n_clean: int = 0
    warnings: list = field(default_factory=list)

    def warn(self, message: str):
        self.warnings.append(message)


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _read_csv(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, dtype=str, keep_default_na=False, na_values=[""])
    df.columns = [str(c).strip().lower() for c in df.columns]
    missing = [c for c in config.REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise DataValidationError(f"{path.name}: kolom wajib tidak ada: {missing}. Kolom yang ada: {list(df.columns)}")
    df["file"] = path.name
    return df


def _rows(df: pd.DataFrame, mask, cols=("id", "pertanyaan", config.LABEL_COL, "sumber"), limit=20) -> str:
    return df.loc[mask, list(cols)].head(limit).to_string()


def validate(df: pd.DataFrame, report: DataReport) -> pd.DataFrame:
    """Tahap 1.3: error menghentikan pipeline, peringatan dicatat di laporan."""
    df = df.copy()
    for col in ("pertanyaan", config.LABEL_COL, "sumber", "id"):
        df[col] = df[col].astype("string")

    # 8. spasi/huruf besar pada label dan sumber diperbaiki otomatis
    for col in (config.LABEL_COL, "sumber"):
        fixed = df[col].str.strip().str.lower()
        n_changed = int((fixed != df[col]).fillna(False).sum())
        if n_changed:
            report.warn(f"{n_changed} nilai `{col}` dirapikan (spasi/huruf besar).")
        df[col] = fixed
    df["pertanyaan"] = df["pertanyaan"].str.strip()
    df["id"] = df["id"].str.strip()

    # 4. id kosong atau kembar
    bad_id = df["id"].isna() | (df["id"] == "")
    if bad_id.any():
        raise DataValidationError(f"{int(bad_id.sum())} baris tanpa `id`:\n{_rows(df, bad_id)}")
    dup_id = df["id"].duplicated(keep=False)
    if dup_id.any():
        raise DataValidationError(f"`id` kembar:\n{_rows(df, dup_id)}")

    # 5. baris kosong dibuang
    empty = df["pertanyaan"].isna() | (df["pertanyaan"] == "") | df[config.LABEL_COL].isna() | (df[config.LABEL_COL] == "")
    if empty.any():
        report.dropped_empty = int(empty.sum())
        report.warn(f"{report.dropped_empty} baris dengan pertanyaan/label kosong dibuang.")
        df = df[~empty].copy()

    # 2. label harus tepat 10 intent yang disepakati
    unknown = ~df[config.LABEL_COL].isin(config.LABELS)
    if unknown.any():
        raise DataValidationError(f"Label di luar 10 intent yang disepakati:\n{_rows(df, unknown)}")
    absent = sorted(set(config.LABELS) - set(df[config.LABEL_COL]))
    if absent:
        raise DataValidationError(f"Intent tidak muncul sama sekali di dataset: {absent}")

    # 3. nilai sumber; file latih hanya berisi sumber latih, file uji hanya sumber uji
    bad_src = ~df["sumber"].isin(config.SOURCES)
    if bad_src.any():
        raise DataValidationError(f"Nilai `sumber` tidak dikenal (boleh: {config.SOURCES}):\n{_rows(df, bad_src)}")
    in_test_file = df["file"] == config.TEST_FILE
    misplaced = in_test_file != df["sumber"].isin(config.TEST_SOURCES)
    if misplaced.any():
        raise DataValidationError(
            f"{config.TRAIN_FILE} hanya boleh berisi {config.TRAIN_SOURCES}, {config.TEST_FILE} hanya {config.TEST_SOURCES}:\n"
            + _rows(df, misplaced, cols=("id", "pertanyaan", "sumber", "file"))
        )

    # 6. teks lebih panjang dari batas API
    too_long = df["pertanyaan"].str.len() > config.MAX_LENGTH
    if too_long.any():
        report.warn(f"{int(too_long.sum())} pertanyaan lebih dari {config.MAX_LENGTH} karakter: {df.loc[too_long, 'id'].tolist()}")

    # 7. satu intent_rinci di lebih dari satu intent_utama
    if "intent_rinci" in df.columns:
        multi = df.groupby("intent_rinci")[config.LABEL_COL].nunique()
        multi = multi[multi > 1]
        if len(multi):
            report.warn(f"intent_rinci yang tercatat di lebih dari satu intent_utama: {multi.index.tolist()}")
    return df


def clean(df: pd.DataFrame, report: DataReport) -> pd.DataFrame:
    """Tahap 2: duplikat dicek pada teks hasil normalisasi; konflik label menghentikan pipeline."""
    df = df.copy()
    df["text_norm"] = df["pertanyaan"].map(normalize_text)

    labels_per_text = df.groupby("text_norm")[config.LABEL_COL].nunique()
    conflict = df["text_norm"].isin(labels_per_text[labels_per_text > 1].index)
    if conflict.any():
        raise DataValidationError(
            "Konflik label (teks sama setelah normalisasi, label berbeda). Perbaiki di dataset:\n"
            + _rows(df.sort_values("text_norm"), conflict, cols=("id", "pertanyaan", "text_norm", config.LABEL_COL), limit=50)
        )

    df["_prio"] = df["sumber"].map(config.SOURCE_PRIORITY)
    df = df.sort_values("_prio", kind="stable")
    dup = df["text_norm"].duplicated(keep="first")
    report.dropped_duplicates = int(dup.sum())
    report.duplicates_by_intent = df.loc[dup, config.LABEL_COL].value_counts().reindex(config.LABELS, fill_value=0).to_dict()
    df = df[~dup].sort_index().drop(columns="_prio").reset_index(drop=True)
    return df.rename(columns={config.LABEL_COL: "intent"})


def load_dataset(data_dir: str | Path = config.DATA_DIR) -> tuple[pd.DataFrame, DataReport]:
    """Muat file latih dan uji dari tim Data Science (`ds/data/`), validasi, lalu bersihkan."""
    data_dir = Path(data_dir)
    paths = [data_dir / config.TRAIN_FILE, data_dir / config.TEST_FILE]
    missing = [str(p) for p in paths if not p.exists()]
    if missing:
        raise FileNotFoundError(f"Dataset tidak ditemukan: {missing}. Atur folder lewat env INTENT_DATA atau --data.")
    report = DataReport(path=str(data_dir), sha256={p.name: file_sha256(p) for p in paths})

    frames = [_read_csv(p) for p in paths]
    report.n_raw = {f["file"].iat[0]: len(f) for f in frames}

    df = pd.concat(frames, ignore_index=True)
    df = validate(df, report)
    df = clean(df, report)
    report.n_clean = len(df)
    return df, report


def composition(df: pd.DataFrame) -> pd.DataFrame:
    """Jumlah data per intent x sumber."""
    return pd.crosstab(df["intent"], df["sumber"], margins=True, margins_name="total")


def split_by_source(df: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    """Tahap 3.1: latih = sintetis, uji = tulisan manusia."""
    idx = np.arange(len(df))
    is_test = df["sumber"].isin(config.TEST_SOURCES).to_numpy()
    return idx[~is_test], idx[is_test]


def _char_vectors(texts) :
    return TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5)).fit_transform(texts)


def max_similarity_to_test(df: pd.DataFrame, train_idx: np.ndarray, test_idx: np.ndarray) -> np.ndarray:
    """Untuk setiap baris latih: kemiripan tertinggi dengan baris uji mana pun."""
    vectors = _char_vectors(df["text_norm"])
    return cosine_similarity(vectors[train_idx], vectors[test_idx]).max(axis=1)


def remove_leakage(df, train_idx, test_idx, threshold: float = config.LEAKAGE_THRESHOLD):
    """Tahap 3.2: buang baris latih yang kemiripannya dengan data uji >= ambang."""
    sim = max_similarity_to_test(df, train_idx, test_idx)
    leak = sim >= threshold
    return train_idx[~leak], train_idx[leak]


def similarity_groups(texts, threshold: float = config.GROUP_THRESHOLD) -> np.ndarray:
    """Tahap 7.1: kalimat dengan kemiripan >= ambang (langsung atau berantai) satu kelompok."""
    vectors = _char_vectors(texts)
    _, groups = connected_components(cosine_similarity(vectors) >= threshold, directed=False)
    return groups
