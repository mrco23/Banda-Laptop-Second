from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ChatTurn(BaseModel):
    peran: Literal["pembeli", "asisten"]
    teks: str = Field(..., max_length=2000)


# ---------- /extract ----------

class ExtractRequest(BaseModel):
    pertanyaan: str = Field(..., examples=["budget 5jt buat kuliah enaknya apa kak, kalo bisa thinkpad"])
    riwayat: list[ChatTurn] = Field(default_factory=list, description="Beberapa giliran chat terakhir, terlama dulu")


class SearchFilter(BaseModel):
    """Parameter pencarian unit. Juga dipakai sebagai skema JSON yang harus diisi Gemini,
    jadi semua kolom wajib ada tapi boleh null / list kosong."""

    budget_min: int | None = Field(..., description="Batas bawah harga dalam rupiah")
    budget_max: int | None = Field(..., description="Batas atas harga dalam rupiah")
    kebutuhan: list[str] = Field(..., description="kuliah, kantor, pemrograman, desain, editing_video, gaming, lainnya")
    merek: list[str] = Field(..., description="Merek yang disebut, huruf kecil, mis. lenovo, dell, hp")
    tipe: str | None = Field(..., description="Nama/tipe laptop yang disebut, mis. 'thinkpad t14'")
    ram_min_gb: int | None
    storage_min_gb: int | None
    ukuran_layar_inci: float | None


class ExtractResponse(SearchFilter):
    pass


# ---------- /answer ----------

class Unit(BaseModel):
    """Satu unit laptop dari database Express. Kolom tambahan boleh dikirim dan ikut masuk prompt."""

    model_config = ConfigDict(extra="allow")

    id: str | int
    nama: str = Field(..., examples=["Lenovo ThinkPad T480"])
    harga: int = Field(..., description="Harga dalam rupiah", examples=[4750000])
    status: str | None = Field(None, examples=["ready"])
    spesifikasi: dict[str, Any] = Field(default_factory=dict,
                                        examples=[{"cpu": "Intel Core i5-8350U", "ram": "8 GB", "storage": "256 GB SSD"}])
    kondisi: str | None = Field(None, examples=["mulus, baterai 85%"])
    garansi: str | None = Field(None, examples=["1 bulan"])


class AnswerRequest(BaseModel):
    pertanyaan: str
    intent: str = Field(..., description="Intent dari /predict", examples=["rekomendasi"])
    units: list[Unit] = Field(default_factory=list, max_length=50,
                              description="Kandidat unit hasil query database Express (sudah difilter)")
    riwayat: list[ChatTurn] = Field(default_factory=list)
    filter: SearchFilter | None = Field(None, description="Hasil /extract, jika ada, supaya Gemini tahu kriteria pembeli")


class SourceRef(BaseModel):
    sumber: str
    judul: str
    skor: float


class AnswerResponse(BaseModel):
    jawaban: str
    unit_ids: list[str] = Field(..., description="ID unit yang direkomendasikan/disebut dalam jawaban (untuk kartu produk)")
    perlu_penjual: bool = Field(..., description="True jika sebaiknya pembeli diarahkan ke WhatsApp penjual")
    perlu_cek: bool = Field(..., description="True jika pemeriksaan otomatis menemukan hal mencurigakan (mis. harga tidak dikenal)")
    catatan: list[str] = Field(..., description="Alasan perlu_cek / info diagnostik untuk log")
    sumber: list[SourceRef] = Field(..., description="Potongan knowledge base yang dipakai")
    model: str


class LlmAnswer(BaseModel):
    """Skema JSON yang harus diisi Gemini saat menjawab."""

    jawaban: str
    unit_ids: list[str]
    perlu_penjual: bool
