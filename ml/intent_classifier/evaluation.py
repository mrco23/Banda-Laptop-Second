"""Tahap 7–8 — tuning dengan CV berkelompok, ambang keyakinan, evaluasi, cek target, pemilihan model."""

import io
import time
from dataclasses import dataclass, field

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict, cross_val_score

from . import config
from .models import build_model


# ---------- metrik ----------

def macro_f1(y_true, y_pred) -> float:
    """Tahap 8.1: F1 macro hanya atas intent yang punya data uji."""
    return float(f1_score(y_true, y_pred, labels=sorted(set(y_true)), average="macro", zero_division=0))


def f1_per_intent(y_true, y_pred) -> pd.Series:
    labels = sorted(set(y_true))
    return pd.Series(f1_score(y_true, y_pred, labels=labels, average=None, zero_division=0), index=labels)


def coverage_text(y_true) -> str:
    return f"{len(set(y_true))} dari {len(config.LABELS)} intent"


# ---------- Tahap 7: tuning ----------

def grouped_cv():
    return StratifiedGroupKFold(n_splits=config.CV_FOLDS, shuffle=True, random_state=config.SEED)


def tune(name: str, X, y, groups) -> pd.DataFrame:
    """Coba semua kombinasi fitur x C, nilai dengan F1 macro CV berkelompok."""
    rows = []
    for features in config.FEATURE_SETS:
        for C in config.C_GRID:
            t0 = time.perf_counter()
            scores = cross_val_score(build_model(name, features=features, C=C), X, y, groups=groups,
                                     cv=grouped_cv(), scoring="f1_macro", n_jobs=-1)
            rows.append({"model": name, "features": features, "C": C, "f1_macro_cv": scores.mean(),
                         "std": scores.std(), "detik": time.perf_counter() - t0})
    return pd.DataFrame(rows).sort_values("f1_macro_cv", ascending=False).reset_index(drop=True)


def best_params(tuning: pd.DataFrame) -> dict:
    top = tuning.iloc[0]
    return {"features": top["features"], "C": float(top["C"])}


# ---------- Tahap 8.2: ambang keyakinan ----------

def confidence_threshold(name: str, params: dict, X, y, groups) -> dict:
    """Persentil ke-5 keyakinan tebakan benar pada prediksi out-of-fold CV berkelompok."""
    model = build_model(name, **params)
    proba = cross_val_predict(model, X, y, groups=groups, cv=grouped_cv(), method="predict_proba", n_jobs=-1)
    classes = np.array(sorted(set(y)))
    conf = proba.max(axis=1)
    correct = classes[proba.argmax(axis=1)] == np.asarray(y)
    return {
        "ambang": float(np.percentile(conf[correct], config.CONFIDENCE_PERCENTILE)),
        "median_benar": float(np.median(conf[correct])),
        "median_salah": float(np.median(conf[~correct])) if (~correct).any() else None,
        "f1_macro_oof": macro_f1(y, classes[proba.argmax(axis=1)]),
    }


# ---------- Tahap 8: evaluasi di data uji ----------

@dataclass
class TestResult:
    name: str
    params: dict
    f1_macro: float
    accuracy: float
    coverage: str
    f1_intent: pd.Series
    per_source: dict
    predictions: pd.DataFrame
    confusion: pd.DataFrame
    threshold: float | None = None
    false_reject: dict = field(default_factory=dict)
    out_of_context: dict = field(default_factory=dict)
    size_mb: float | None = None
    latency_ms: float | None = None


def model_size_mb(model) -> float:
    buf = io.BytesIO()
    joblib.dump(model, buf)
    return buf.tell() / 1e6


def latency_ms(model, texts, repeat: int = 3) -> float:
    """Waktu rata-rata memprediksi satu pertanyaan (dipanggil satu per satu, seperti di API)."""
    sample = list(texts)[:50]
    t0 = time.perf_counter()
    for _ in range(repeat):
        for text in sample:
            model.predict([text])
    return (time.perf_counter() - t0) / (repeat * len(sample)) * 1000


def evaluate(name: str, model, test_df: pd.DataFrame, threshold: float | None = None, params=None) -> TestResult:
    X, y = test_df["pertanyaan"].tolist(), test_df["intent"].to_numpy()
    pred = model.predict(X)
    pred_df = test_df[["id", "pertanyaan", "intent", "sumber"]].copy().assign(prediksi=pred)
    if hasattr(model, "predict_proba"):
        pred_df["keyakinan"] = model.predict_proba(X).max(axis=1)

    per_source = {}
    for src, part in pred_df.groupby("sumber"):
        per_source[src] = {"n": len(part), "f1_macro": macro_f1(part["intent"], part["prediksi"]),
                           "akurasi": accuracy_score(part["intent"], part["prediksi"]),
                           "cakupan": coverage_text(part["intent"])}

    labels = list(config.LABELS)
    cm = pd.DataFrame(confusion_matrix(y, pred, labels=labels),
                      index=[f"asli:{l}" for l in labels], columns=[f"tebak:{l}" for l in labels])
    result = TestResult(name=name, params=params or {}, f1_macro=macro_f1(y, pred), accuracy=accuracy_score(y, pred),
                        coverage=coverage_text(y), f1_intent=f1_per_intent(y, pred), per_source=per_source,
                        predictions=pred_df, confusion=cm, threshold=threshold)

    if threshold is not None and "keyakinan" in pred_df:
        below = pred_df["keyakinan"] < threshold
        relevant = pred_df["intent"] != config.OUT_OF_CONTEXT
        wrong = pred_df["prediksi"] != pred_df["intent"]
        pred_df["ragu"] = below
        result.false_reject = {
            "n_relevan": int(relevant.sum()),
            "di_bawah_ambang": int((below & relevant).sum()),
            "rasio": float((below & relevant).sum() / max(relevant.sum(), 1)),
            "salah_tertangkap": int((below & wrong).sum()),
            "total_salah": int(wrong.sum()),
        }
        ooc = ~relevant
        rejected = ooc & ((pred_df["prediksi"] == config.OUT_OF_CONTEXT) | below)
        result.out_of_context = {"n": int(ooc.sum()), "ditolak": int(rejected.sum()),
                                 "rasio": float(rejected.sum() / ooc.sum()) if ooc.any() else None}
    return result


# ---------- Tahap 0: cek target dan pemilihan ----------

def check_targets(result: TestResult, baseline_f1: float) -> pd.DataFrame:
    t = config.TARGETS
    rows = []

    def add(kriteria, target, nilai, lulus):
        status = "belum terukur" if lulus is None else ("✅" if lulus else "❌")
        rows.append({"kriteria": kriteria, "target": target, "hasil": nilai, "status": status})

    add("F1 macro (tulisan manusia)", f">= {t['f1_macro']}", f"{result.f1_macro:.3f} ({result.coverage})",
        result.f1_macro >= t["f1_macro"])
    asli = result.per_source.get(config.REAL_SOURCE)
    add("F1 macro chat asli", f">= {t['f1_macro_asli']}",
        f"{asli['f1_macro']:.3f} ({asli['cakupan']})" if asli else "-",
        asli["f1_macro"] >= t["f1_macro_asli"] if asli else None)
    weak = result.f1_intent[result.f1_intent < t["f1_per_intent"]]
    add("F1 setiap intent", f">= {t['f1_per_intent']}",
        "semua lolos" if weak.empty else ", ".join(f"{k} {v:.2f}" for k, v in weak.items()),
        weak.empty)
    diff = result.f1_macro - baseline_f1
    add("Selisih dari keyword_baseline", f">= +{t['selisih_baseline']}", f"{diff:+.3f}", diff >= t["selisih_baseline"])
    ooc = result.out_of_context
    measurable = ooc.get("n", 0) >= config.MIN_OUT_OF_CONTEXT_TESTS
    add("Pertanyaan di luar konteks ditolak", f">= {t['tolak_di_luar_konteks']:.0%}",
        f"{ooc.get('ditolak', 0)}/{ooc.get('n', 0)}",
        (ooc["rasio"] >= t["tolak_di_luar_konteks"]) if measurable else None)
    fr = result.false_reject
    add("Pertanyaan relevan keliru tertolak", f"<= {t['tolak_keliru']:.0%}",
        f"{fr.get('di_bawah_ambang', 0)}/{fr.get('n_relevan', 0)} ({fr.get('rasio', 0):.1%})" if fr else "-",
        fr["rasio"] <= t["tolak_keliru"] if fr else None)
    add("Ukuran file model", f"< {config.MAX_MODEL_MB} MB",
        f"{result.size_mb:.1f} MB" if result.size_mb is not None else "-",
        result.size_mb < config.MAX_MODEL_MB if result.size_mb is not None else None)
    add("Waktu prediksi", f"< {config.MAX_LATENCY_MS} ms",
        f"{result.latency_ms:.1f} ms" if result.latency_ms is not None else "-",
        result.latency_ms < config.MAX_LATENCY_MS if result.latency_ms is not None else None)
    return pd.DataFrame(rows)


def select_model(results: dict, target_tables: dict) -> tuple[str, list]:
    """Aturan Tahap 0.5. Target yang belum terukur tidak menggugurkan model."""
    reasons = []
    passing = [n for n in results if not (target_tables[n]["status"] == "❌").any()]
    if passing:
        reasons.append(f"Lolos semua target yang terukur: {passing}.")
    else:
        passing = list(results)
        reasons.append("Tidak ada kandidat yang lolos semua target terukur; pemilihan tetap memakai langkah 2–3, "
                       "dan kegagalan target dicatat di laporan.")
    ranked = sorted(passing, key=lambda n: results[n].f1_macro, reverse=True)
    best = ranked[0]
    if len(ranked) == 1:
        reasons.append(f"Hanya {best} yang tersisa.")
        return best, reasons
    second = ranked[1]
    gap = results[best].f1_macro - results[second].f1_macro
    if gap >= config.TIE_MARGIN:
        reasons.append(f"{best} unggul F1 macro {gap:.3f} (>= {config.TIE_MARGIN}).")
        return best, reasons

    reasons.append(f"Selisih F1 macro {gap:.3f} < {config.TIE_MARGIN}: dianggap setara, pakai tie-breaker.")
    reasons.append("(a) Keduanya memberi probabilitas (SVM dikalibrasi) -> belum ada pemenang.")
    o1, o2 = results[best].out_of_context, results[second].out_of_context
    if o1.get("n", 0) >= config.MIN_OUT_OF_CONTEXT_TESTS and o1["rasio"] != o2["rasio"]:
        winner = best if o1["rasio"] > o2["rasio"] else second
        reasons.append(f"(b) {winner} lebih baik menolak pertanyaan di luar konteks.")
        return winner, reasons
    reasons.append("(b) Penolakan di luar konteks belum terukur atau sama -> belum ada pemenang.")
    winner = min((best, second), key=lambda n: (results[n].size_mb, results[n].latency_ms))
    reasons.append(f"(c) {winner} lebih kecil/cepat "
                   f"({results[winner].size_mb:.1f} MB, {results[winner].latency_ms:.1f} ms).")
    return winner, reasons
