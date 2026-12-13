"""Mencatat setiap request (method, path, status, durasi) dan menambah header X-Process-Time-Ms."""

import logging
import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

log = logging.getLogger("intent-api")


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        ms = (time.perf_counter() - start) * 1000
        response.headers["X-Process-Time-Ms"] = f"{ms:.1f}"
        log.info("%s %s -> %d (%.1f ms)", request.method, request.url.path, response.status_code, ms)
        return response
