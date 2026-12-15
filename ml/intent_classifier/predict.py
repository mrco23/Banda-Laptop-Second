"""Memuat model intent dan memprediksi pertanyaan baru (dipakai API FastAPI di `be/`).

    from intent_classifier.predict import IntentClassifier
    clf = IntentClassifier()
    clf.predict("masih ready bg?")
    # {"intent": "tanya_ketersediaan", "confidence": 0.82, "ragu": False, "ambang": 0.46, "top": [...],
    #  "model_version": "v2"}

Coba dari terminal (jalankan dari folder `ml/`):
    python -m intent_classifier.predict "brp harga thinkpad t14 bg?"
"""

import argparse
import json
from pathlib import Path

import joblib
import numpy as np

from . import config
from .persist import METADATA_FILE, MODEL_FILE


class IntentClassifier:
    def __init__(self, models_dir: str | Path = config.MODELS_DIR):
        models_dir = Path(models_dir)
        self.model = joblib.load(models_dir / MODEL_FILE)
        self.metadata = json.loads((models_dir / METADATA_FILE).read_text(encoding="utf-8"))
        self.threshold = float(self.metadata["ambang_keyakinan"])
        self.version = self.metadata.get("version")
        self.labels = list(self.model.classes_)

    def predict(self, text: str, top_k: int = 3) -> dict:
        if not isinstance(text, str) or not text.strip():
            raise ValueError("Pertanyaan tidak boleh kosong.")
        if len(text) > config.MAX_LENGTH:
            raise ValueError(f"Pertanyaan terlalu panjang (maks. {config.MAX_LENGTH} karakter).")
        scores = self.model.predict_proba([text])[0]
        order = np.argsort(scores)[::-1]
        confidence = float(scores[order[0]])
        return {
            "intent": self.labels[order[0]],
            "confidence": round(confidence, 4),
            "ragu": confidence < self.threshold,
            "ambang": round(self.threshold, 4),
            "top": [{"intent": self.labels[i], "score": round(float(scores[i]), 4)} for i in order[:top_k]],
            "model_version": self.version,
        }


def main():
    p = argparse.ArgumentParser(description="Prediksi intent satu atau beberapa pertanyaan.")
    p.add_argument("text", nargs="+", help="Pertanyaan (beri tanda kutip)")
    args = p.parse_args()
    clf = IntentClassifier()
    for text in args.text:
        r = clf.predict(text)
        flag = "  [RAGU]" if r["ragu"] else ""
        top = ", ".join(f"{t['intent']}={t['score']:.2f}" for t in r["top"])
        print(f"{text!r}\n  -> {r['intent']} ({r['confidence']:.2f}){flag} | {top}")


if __name__ == "__main__":
    main()
