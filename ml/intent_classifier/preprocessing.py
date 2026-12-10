"""Tahap 4 — normalisasi teks chat informal berbahasa Indonesia.

`normalize_text` dipakai di dalam pipeline model, jadi API cukup mengirim teks mentah.
"""

import re
import unicodedata

# Kata slang/singkatan -> bentuk baku.
# Aturan (Tahap 4.3): entri baru hanya dari kata yang muncul di data latih (sintetis),
# bukan dari data uji.
SLANG = {
    # panggilan
    "bg": "bang", "bng": "bang", "abg": "bang", "abang": "bang",
    "ka": "kak", "kk": "kak", "kakak": "kak", "min": "admin", "gan": "agan",
    # kata tanya / kata umum
    "brp": "berapa", "brpa": "berapa", "brapa": "berapa", "berapaan": "berapa",
    "hrg": "harga", "hrga": "harga", "hrgnya": "harganya", "hrganya": "harganya",
    "ga": "tidak", "gak": "tidak", "ngga": "tidak", "nggak": "tidak",
    "ngk": "tidak", "gk": "tidak", "tdk": "tidak", "enggak": "tidak",
    "yg": "yang", "utk": "untuk", "untk": "untuk", "buat": "untuk", "bt": "untuk",
    "sm": "sama", "sma": "sama", "dgn": "dengan", "dg": "dengan",
    "dmn": "dimana", "gmn": "bagaimana", "gimana": "bagaimana",
    "ad": "ada", "adakah": "ada", "msh": "masih", "masi": "masih",
    "lg": "lagi", "aja": "saja", "aj": "saja", "jg": "juga",
    "bs": "bisa", "bsa": "bisa", "pake": "pakai", "pkek": "pakai", "pakek": "pakai",
    "tp": "tapi", "krn": "karena", "kalo": "kalau", "klo": "kalau",
    "trims": "terima kasih", "makasih": "terima kasih", "thx": "terima kasih",
    "tq": "terima kasih",
    "bgus": "bagus", "sy": "saya", "tlg": "tolong", "udah": "sudah", "liat": "lihat",
    # domain laptop
    "leptop": "laptop", "laptp": "laptop", "lappy": "laptop",
    "spek": "spesifikasi", "spec": "spesifikasi", "specs": "spesifikasi",
    "speks": "spesifikasi", "spesifikasinya": "spesifikasi",
    "proc": "prosesor", "processor": "prosesor", "procesor": "prosesor",
    "batre": "baterai", "batrenya": "baterai", "baterainya": "baterai",
    "batrai": "baterai", "battery": "baterai",
    "rdy": "ready", "redy": "ready", "redi": "ready",
    "badget": "budget", "bajet": "budget", "budjet": "budget", "dana": "budget",
    "jt": "juta", "jtan": "juta", "jutaan": "juta", "jeti": "juta",
    "rb": "ribu",
    "progremmer": "programmer", "programer": "programmer", "ngoding": "coding",
    "ngedesain": "desain", "design": "desain", "ngedit": "editing", "edit": "editing",
    "lok": "lokasi", "loc": "lokasi", "alamatnya": "alamat",
    "second": "bekas", "seken": "bekas", "sekon": "bekas",
}

_RESOLUTION = re.compile(r"\b[2-8]\s?k\b")            # "4k", "2k" -> resolusi layar
_NUMBER = re.compile(r"\d+(?:[.,]\d+)?")             # "4.5", "4,5", "5300000"
_NON_ALNUM = re.compile(r"[^a-z\s]")
_REPEAT_CHARS = re.compile(r"(\w)\1{2,}")           # "bangggg" -> "bang"
_SPACES = re.compile(r"\s+")
_SALAM = re.compile(r"\bas+a?l+a?m+u?\s?(?:a?l+a?i?k+u?m+)?\b")


def normalize_text(text: str) -> str:
    """Rapikan satu pertanyaan (urutan langkah sesuai Tahap 4.2)."""
    if not isinstance(text, str):
        return ""
    # 1. huruf kecil, hapus emoji dan aksen
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = text.lower().replace("'", "").replace("`", "")
    # 2. satukan variasi salam
    text = _SALAM.sub(" assalamualaikum ", text)
    # 3. resolusi layar, sebelum angka diganti
    text = _RESOLUTION.sub(" resolusi ", text)
    # 4. angka -> token `angka`: nilai budget tidak menentukan intent
    text = _NUMBER.sub(" angka ", text)
    # 5. hapus tanda baca, 6. rapikan huruf berulang
    text = _NON_ALNUM.sub(" ", text)
    text = _REPEAT_CHARS.sub(r"\1", text)
    # 7. slang -> kata baku
    tokens = [SLANG.get(tok, tok) for tok in text.split()]
    return _SPACES.sub(" ", " ".join(tokens)).strip()
