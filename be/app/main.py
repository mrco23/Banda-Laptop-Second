from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, chat, products, settings as settings_router

app = FastAPI(
    title="Banda Laptop Second API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(settings_router.router)
app.include_router(chat.router)


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Banda Laptop Second API"}
