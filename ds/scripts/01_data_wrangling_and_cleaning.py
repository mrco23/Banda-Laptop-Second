import os
import re
import hashlib
import unicodedata
import pandas as pd

# ==============================================================================
# KONFIGURASI PIPELINE DATA WRANGLING (TAHAP 1-4 & TAHAP 11)
# ==============================================================================
FILE_PATH = "dataset UMKM final asli tanpa foto laptop.xlsx"
OUTPUT_DIR = "ds/data"
os.makedirs(OUTPUT_DIR, exist_ok=True)

ALLOWED_INTENTS = {
    "di_luar_konteks", "info_toko", "klarifikasi", "minta_kontak_penjual",
    "rekomendasi", "sapaan", "tanya_harga", "tanya_ketersediaan",
    "tanya_kondisi", "tanya_spesifikasi"
}
ALLOWED_SOURCES = {"customer_asli", "dummy", "sintetis", "uji_tambahan"}
SOURCE_PRIORITY = {"customer_asli": 1, "dummy": 2, "uji_tambahan": 3, "sintetis": 4}

SLANG = {
    "bg": "bang", "bng": "bang", "kk": "kak", "min": "admin",
    "ga": "tidak", "gak": "tidak", "gk": "tidak", "nggak": "tidak", "enggak": "tidak",
    "msh": "masih", "yg": "yang", "utk": "untuk", "buat": "untuk", "bt": "untuk",
    "brp": "berapa", "brpa": "berapa", "hrg": "harga", "hrga": "harga", "hrganya": "harganya",
    "spek": "spesifikasi", "spec": "spesifikasi", "leptop": "laptop", "lptop": "laptop",
    "btrai": "baterai", "batre": "baterai", "batt": "baterai",
    "dmn": "dimana", "dmna": "dimana", "lok": "lokasi", "almt": "alamat",
    "rekomen": "rekomendasi", "rekom": "rekomendasi", "kalo": "kalau", "kl": "kalau",
    "aja": "saja", "aj": "saja", "sdh": "sudah", "udah": "sudah", "udh": "sudah",
    "blm": "belum", "bs": "bisa", "ni": "ini", "tu": "itu",
    "bgus": "bagus", "sy": "saya", "tlg": "tolong", "liat": "lihat",
    "ngedesain": "desain", "progremmer": "programmer", "badget": "budget"
}


def compute_sha256(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def normalize_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"\ba+s+a+l+a+m+u?\s*['’]?\s*a+l+a+i+k+u+m+\b", "assalamualaikum", text)
    text = re.sub(r"\b4k\b", "resolusi", text)
    text = re.sub(r"\b\d+(?:[.,]\d+)?\b", "angka", text)
    text = re.sub(r"\d+", " angka ", text)
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"(.)\1{2,}", r"\1", text)
    tokens = [SLANG.get(tok, tok) for tok in text.split()]
    return " ".join(tokens)


def main():
    # Tahap 1: Memuat & Validasi Data
    dataset_sha256 = compute_sha256(FILE_PATH)
    xls = pd.ExcelFile(FILE_PATH)
    df_inv_raw = pd.read_excel(xls, sheet_name="data inventoris final")
    df_q = pd.read_excel(xls, sheet_name="data pertanyaan 40 intens")
    df_q["asal_sheet"] = "data pertanyaan 40 intens"

    if "data uji tambahan" in xls.sheet_names:
        df_uji = pd.read_excel(xls, sheet_name="data uji tambahan")
        df_uji["asal_sheet"] = "data uji tambahan"
        df_q = pd.concat([df_q, df_uji], ignore_index=True)

    required_cols = {"id", "pertanyaan", "intent_utama", "sumber"}
    missing_cols = required_cols - set(df_q.columns)
    if missing_cols:
        raise ValueError(f"Kolom wajib tidak ditemukan: {missing_cols}")

    df_q = df_q.dropna(subset=["pertanyaan", "intent_utama"]).copy()
    df_q["id"] = df_q["id"].astype(str).str.strip()
    df_q["pertanyaan"] = df_q["pertanyaan"].astype(str).str.strip()
    df_q["intent_utama"] = df_q["intent_utama"].astype(str).str.strip().str.lower()
    df_q["sumber"] = df_q["sumber"].astype(str).str.strip().str.lower()

    if set(df_q["intent_utama"].unique()) != ALLOWED_INTENTS:
        raise ValueError("Label intent tidak sesuai dengan 10 intent yang disepakati.")
    if not set(df_q["sumber"].unique()).issubset(ALLOWED_SOURCES):
        raise ValueError("Nilai kolom sumber tidak valid.")
    if (df_q["id"] == "").any() or df_q["id"].duplicated().any():
        raise ValueError("Ditemukan ID kosong atau kembar pada dataset pertanyaan.")

    # Tahap 2: Pembersihan Data Pertanyaan
    df_q["teks_normal"] = df_q["pertanyaan"].apply(normalize_text)

    label_conflicts = df_q.groupby("teks_normal")["intent_utama"].nunique()
    if (label_conflicts > 1).any():
        raise ValueError("Ditemukan konflik label pada teks hasil normalisasi.")

    df_q["prioritas"] = df_q["sumber"].map(SOURCE_PRIORITY)
    df_q_sorted = df_q.sort_values(by=["prioritas", "id"]).reset_index(drop=True)
    dup_mask = df_q_sorted.duplicated(subset=["teks_normal"], keep="first")
    df_dropped = df_q_sorted[dup_mask].copy()
    df_q_clean = (
        df_q_sorted[~dup_mask]
        .drop(columns=["prioritas", "asal_sheet"])
        .sort_values("id")
        .reset_index(drop=True)
    )

    # Pembersihan Data Inventaris UMKM (137 Unit)
    df_inv_clean = df_inv_raw.copy().rename(columns={
        "ID unit": "id_unit",
        "penyimpanan": "penyimpanan_gb"
    })
    for col in ["id_unit", "merek", "tipe", "prosesor", "status"]:
        df_inv_clean[col] = df_inv_clean[col].astype(str).str.strip()

    df_inv_clean["status"] = df_inv_clean["status"].str.lower()
    df_inv_clean["merek"] = df_inv_clean["merek"].str.title().replace({"Hp": "HP"})
    df_inv_clean["ukuran_layar_inci"] = df_inv_clean["ukuran_layar_inci"].apply(
        lambda v: round(float(v) / 10.0, 1) if float(v) > 100 else round(float(v), 1)
    )
    df_inv_clean["ram_gb"] = df_inv_clean["ram_gb"].astype(int)
    df_inv_clean["penyimpanan_gb"] = df_inv_clean["penyimpanan_gb"].astype(int)
    df_inv_clean["harga_jual"] = df_inv_clean["harga_jual"].astype(int)
    df_inv_clean = df_inv_clean.sort_values("id_unit").reset_index(drop=True)

    # Export Dataset Bersih & Dokumentasi Dataset (Tahap 11)
    inv_csv_path = os.path.join(OUTPUT_DIR, "dataset_inventaris_clean.csv")
    q_csv_path = os.path.join(OUTPUT_DIR, "dataset_intent_clean.csv")
    doc_md_path = os.path.join(OUTPUT_DIR, "DOKUMENTASI_DATASET.md")

    df_inv_clean.to_csv(inv_csv_path, index=False)
    df_q_clean.to_csv(q_csv_path, index=False)

    doc_md = f"""# Dokumentasi Dataset — Tim Data Science (A26-CS161)

- **File Sumber:** `{os.path.basename(FILE_PATH)}`
- **SHA-256 Hash:** `{dataset_sha256}`

## 1. Dataset Inventaris Laptop (`dataset_inventaris_clean.csv`)
- **Jumlah Data:** {len(df_inv_clean)} unit laptop (101 Lenovo, 28 HP, 8 Dell)
- **Status Ketersediaan:** 6 `ready` (Rp5.300.000 – Rp7.500.000), 131 `sold`
- **Perbaikan Kualitas Data:** Konversi desimal `ukuran_layar_inci` (`123`->`12.3`, `131`->`13.1`, `133`->`13.3`, `156`->`15.6`), penyeragaman huruf kecil kolom `status`, serta pengecualian data sensitif (harga modal, margin keuntungan, dan data pribadi pembeli).

## 2. Dataset Pertanyaan Pelanggan & Intent (`dataset_intent_clean.csv`)
- **Jumlah Data Awal:** {len(df_q)} baris (26 `customer_asli`, 59 `dummy`, 3.915 `sintetis`)
- **Jumlah Data Bersih:** {len(df_q_clean)} baris ({len(df_dropped)} duplikat pasca-normalisasi dibuang dengan prioritas `customer_asli` -> `dummy` -> `sintetis`)
- **Keterbatasan:** 97,9% data awal merupakan kalimat sintetis terstruktur sehingga variasi kata informal di luar korpus latih masih menjadi ruang pengembangan lanjutan.
"""
    with open(doc_md_path, "w", encoding="utf-8") as f:
        f.write(doc_md)

    print(f"Selesai! SHA-256: {dataset_sha256}")
    print(f"Inventaris bersih: {len(df_inv_clean)} baris -> {inv_csv_path}")
    print(f"Pertanyaan bersih: {len(df_q_clean)} baris -> {q_csv_path}")
    print(f"Dokumentasi dataset -> {doc_md_path}")


if __name__ == "__main__":
    main()
