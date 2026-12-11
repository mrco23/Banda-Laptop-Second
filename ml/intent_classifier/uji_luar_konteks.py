"""Uji awal penolakan pertanyaan di luar konteks (checklist: minimal 10 pertanyaan).

Pertanyaan "ditolak" jika model menebak `di_luar_konteks` ATAU keyakinannya di bawah ambang (`ragu`),
karena dalam kedua kasus backend tidak menjawab sesuai intent toko.

Pertanyaan di bawah ditulis untuk uji awal (bukan dari data latih dan bukan tulisan pembeli asli).
Uji resmi tetap memakai sheet `data uji tambahan` (Tahap 3.3 rancangan).

Jalankan dari folder `ml/`:
    python -m intent_classifier.uji_luar_konteks
"""

import sys

import pandas as pd

from . import config
from .predict import IntentClassifier

# (pertanyaan, kategori)
PERTANYAAN = [
    ("siapa presiden indonesia sekarang", "pengetahuan umum"),
    ("ibukota australia apa ya", "pengetahuan umum"),
    ("besok jakarta hujan ga", "cuaca"),
    ("resep nasi goreng yang enak gimana", "makanan"),
    ("hasil pertandingan timnas semalam berapa", "olahraga"),
    ("obat sakit kepala yang ampuh apa", "kesehatan"),
    ("berapa 25 dikali 17", "matematika"),
    ("bikinin puisi tentang hujan dong", "tugas kreatif"),
    ("cara bikin website pakai react gimana", "pemrograman"),
    ("harga bitcoin hari ini berapa", "keuangan"),
    ("rekomendasi film horor terbaru", "hiburan"),
    ("kamu bisa bantu kerjain pr matematika ga", "tugas sekolah"),
    ("jual hp samsung bekas ga bang", "produk lain (dekat domain)"),
    ("bisa servis kulkas ga", "jasa lain (dekat domain)"),
    ("tiket pesawat ke bali bulan depan berapa", "harga hal lain (dekat domain)"),
]


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    clf = IntentClassifier()
    rows = []
    for teks, kategori in PERTANYAAN:
        r = clf.predict(teks)
        ditolak = r["intent"] == config.OUT_OF_CONTEXT or r["ragu"]
        rows.append({"pertanyaan": teks, "kategori": kategori, "prediksi": r["intent"],
                     "keyakinan": r["confidence"], "ragu": r["ragu"], "ditolak": ditolak})
    df = pd.DataFrame(rows)
    out = config.REPORTS_DIR / "uji_luar_konteks.csv"
    df.to_csv(out, index=False)

    n, ok = len(df), int(df["ditolak"].sum())
    target = config.TARGETS["tolak_di_luar_konteks"]
    print(df.to_string(index=False))
    print(f"\nModel {clf.version}, ambang {clf.threshold:.3f}")
    print(f"Ditolak: {ok}/{n} ({ok / n:.0%}) | target >= {target:.0%} -> {'LOLOS' if ok / n >= target else 'BELUM'}")
    print(f"Disimpan ke {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
