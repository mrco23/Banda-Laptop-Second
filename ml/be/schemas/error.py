from pydantic import BaseModel


class ErrorDetail(BaseModel):
    kode: str
    pesan: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
