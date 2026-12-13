"""Error API dan handler-nya. Semua error dikembalikan dalam bentuk {"error": {"kode", "pesan"}}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

log = logging.getLogger("intent-api")


class ApiError(Exception):
    """Dilempar oleh service; diubah menjadi response JSON oleh handler di bawah."""

    def __init__(self, status: int, kode: str, pesan: str):
        super().__init__(pesan)
        self.status = status
        self.kode = kode
        self.pesan = pesan


def error_response(status: int, kode: str, pesan: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"kode": kode, "pesan": pesan}})


async def _api_error(request: Request, exc: ApiError) -> JSONResponse:
    return error_response(exc.status, exc.kode, exc.pesan)


async def _invalid_body(request: Request, exc: RequestValidationError) -> JSONResponse:
    if request.url.path.endswith("/predict"):
        return error_response(400, "FORMAT_TIDAK_VALID", 'Body harus JSON berisi kolom "pertanyaan" bertipe teks.')
    first = exc.errors()[0] if exc.errors() else {}
    lokasi = ".".join(str(p) for p in first.get("loc", ()) if p != "body") or "body"
    return error_response(400, "FORMAT_TIDAK_VALID", f"Kolom '{lokasi}' tidak valid: {first.get('msg', 'format salah')}.")


async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Kesalahan tak terduga")
    return error_response(500, "KESALAHAN_SERVER", "Terjadi kesalahan di server.")


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _api_error)
    app.add_exception_handler(RequestValidationError, _invalid_body)
    app.add_exception_handler(Exception, _unexpected)
