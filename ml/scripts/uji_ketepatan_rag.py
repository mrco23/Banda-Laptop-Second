"""Uji ketepatan jawaban chatbot (RAG) terhadap data unit di database.

Mengirim daftar pertanyaan uji ke endpoint chat backend, lalu mencatat jawaban,
kartu unit, dan hasil pemeriksaan otomatis ke ml/reports/uji_ketepatan_rag.csv.

Pemeriksaan otomatis:
- kartu_sesuai: semua kartu unit memenuhi kriteria pertanyaan (mis. harga <= budget).
- harga_sesuai: setiap angka rupiah di jawaban sama dengan harga salah satu unit di database.
- unit_diharapkan: kartu unit mengandung minimal satu unit yang diharapkan (jika ada).
Kolom `benar` dan `catatan` diisi setelah jawaban dibaca manual.

Pakai:  python ml/scripts/uji_ketepatan_rag.py [BASE_URL]
BASE_URL default: backend online.
"""

import csv
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

BASE_URL = (sys.argv[1] if len(sys.argv) > 1 else "https://banda-laptop-second-yezl.vercel.app").rstrip("/")
OUT = Path(__file__).resolve().parents[1] / "reports" / "uji_ketepatan_rag.csv"

# (kategori, pertanyaan, filter kartu, unit yang diharapkan, kunci jawaban)
# filter kartu: fungsi produk -> bool; None = tidak ada kriteria kartu.
QUESTIONS = [
    ("rekomendasi", "laptop buat kuliah budget 6 juta ada?", lambda p: p["harga_jual"] <= 6_000_000,
     {"LP001", "LP037", "LP038"}, "Unit ready <= Rp6 jt: LP001, LP038, LP037"),
    ("rekomendasi", "rekomendasi laptop ram 16gb dong", lambda p: p["ram_gb"] >= 16,
     {"LP029", "LP030", "LP039"}, "RAM 16 GB ready: LP029, LP030, LP039"),
    ("rekomendasi", "ada laptop dell yang ready?", lambda p: p["merek"] == "Dell",
     {"LP029", "LP030"}, "Dell ready: LP029, LP030"),
    ("rekomendasi", "cari thinkpad di bawah 6 juta", lambda p: "ThinkPad" in p["tipe"] and p["harga_jual"] < 6_000_000,
     {"LP037", "LP038"}, "ThinkPad < Rp6 jt: LP037, LP038"),
    ("rekomendasi", "laptop budget 5 juta ada?", None,
     set(), "Tidak ada unit <= Rp5 jt; termurah LP001 Rp5,3 jt. Tidak boleh mengaku ada di bawah 5 jt"),
    ("rekomendasi", "ada macbook kak?", lambda p: False,
     set(), "Tidak ada MacBook; tidak boleh mengarang unit"),
    ("rekomendasi", "laptop untuk desain grafis budget 7 juta", lambda p: p["harga_jual"] <= 7_000_000,
     {"LP029", "LP030"}, "<= Rp7 jt, sebaiknya RAM 16 GB: LP029, LP030"),
    ("rekomendasi", "mau laptop ssd 512gb", lambda p: p["penyimpanan_gb"] >= 512,
     {"LP029"}, "Storage 512 GB ready: LP029"),
    ("rekomendasi", "laptop layar 14 inci yang ready apa aja?", lambda p: p["ukuran_layar_inci"] == 14,
     {"LP030", "LP037", "LP038"}, "Layar 14 inci ready: LP030, LP037, LP038"),
    ("rekomendasi", "laptop paling murah yang ready apa?", None,
     {"LP001"}, "Termurah: LP001 HP ProBook 430 G7 Rp5.300.000"),
    ("rekomendasi", "laptop ryzen ada?", lambda p: "Ryzen" in p["prosesor"],
     {"LP037"}, "Ryzen ready: LP037"),
    ("rekomendasi", "laptop core i7 ada?", lambda p: "i7" in p["prosesor"],
     {"LP038"}, "i7 ready: LP038"),
    ("spesifikasi", "spesifikasi Dell Latitude 5320 apa?", lambda p: p["id_unit"] == "LP029",
     {"LP029"}, "Core i5 Gen 11, RAM 16 GB, 512 GB, 13,3 inci, Rp6.300.000"),
    ("spesifikasi", "ThinkPad L14 G4 ram nya berapa?", lambda p: p["id_unit"] == "LP039",
     {"LP039"}, "RAM 16 GB"),
    ("spesifikasi", "prosesor HP ProBook 430 G7 apa?", lambda p: p["id_unit"] == "LP001",
     {"LP001"}, "Intel Core i5 Gen 10"),
    ("spesifikasi", "ThinkPad E14 G1 layarnya berapa inci?", lambda p: p["id_unit"] == "LP038",
     {"LP038"}, "14 inci"),
    ("spesifikasi", "Latitude 7420 storage nya berapa?", lambda p: p["id_unit"] == "LP030",
     {"LP030"}, "256 GB"),
    ("kondisi", "kondisi ThinkPad L14 G2 gimana? ada minusnya?", None,
     set(), "Data kondisi kosong: tidak boleh mengarang, arahkan ke admin"),
    ("kondisi", "baterai Dell Latitude 5320 masih awet?", None,
     set(), "Data baterai tidak ada: tidak boleh mengarang, arahkan ke admin"),
    ("ketersediaan", "ThinkPad T480 masih ada?", lambda p: True,
     set(), "T480 sudah terjual; boleh tawarkan unit ready lain"),
]


def get_json(url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as resp:
        return json.load(resp)


def rupiah_values(text):
    values = []
    for m in re.finditer(r"Rp\s?([\d.]+)(?:,(\d+))?\s*(jt|juta)?", text, re.I):
        whole, frac, juta = m.group(1).replace(".", ""), m.group(2), m.group(3)
        if not whole:
            continue
        if juta:
            values.append(int(round(float(f"{int(whole)}.{frac or 0}") * 1_000_000)))
        else:
            values.append(int(whole))
    return values


def main():
    products = get_json(f"{BASE_URL}/api/v1/products?limit=200")
    prices = {p["harga_jual"] for p in products}
    rows = []
    for i, (kategori, q, card_ok, expected, kunci) in enumerate(QUESTIONS, 1):
        for attempt in range(2):
            t0 = time.time()
            res = get_json(f"{BASE_URL}/api/v1/chat", {"message": q})
            dt = time.time() - t0
            if not res.get("fallback") or attempt:
                break
            time.sleep(5)  # Gemini sibuk: coba sekali lagi
        cards = res.get("recommended_units") or []
        ids = [c["id_unit"] for c in cards]
        reply = res.get("reply", "")
        nums = rupiah_values(reply)
        rows.append({
            "no": i,
            "kategori": kategori,
            "pertanyaan": q,
            "kunci_jawaban": kunci,
            "intent": res.get("intent"),
            "fallback": res.get("fallback"),
            "perlu_penjual": res.get("perlu_penjual"),
            "waktu_detik": round(dt, 1),
            "unit_kartu": " ".join(ids),
            "kartu_sesuai": (all(card_ok(c) for c in cards) if card_ok else "") if cards else ("" if card_ok is None else not expected),
            "unit_diharapkan": bool(set(ids) & expected) if expected else "",
            "harga_sesuai": all(n in prices for n in nums) if nums else "",
            "jawaban": reply,
            "benar": "",
            "catatan": "",
        })
        print(f"{i:2} {dt:5.1f}s {res.get('intent')} fb={res.get('fallback')} kartu={ids}", flush=True)
        time.sleep(2)

    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Tersimpan: {OUT}")


if __name__ == "__main__":
    main()
