"""Asprak Queue & Seat Gen — REST backend.

Run:  uvicorn app.main:app --reload --port 8000     (from the backend/ folder)
Docs: http://localhost:8000/docs
"""

from __future__ import annotations

import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .routers import auth, queue, sessions, students
from .store import ApiError, store

app = FastAPI(
    title="Asprak Queue & Seat Gen API",
    version="1.0.0",
    description="Antrian bantuan Asprak dan penempatan kursi otomatis untuk praktikum di Lab Informatika Telkom University. Data disimpan in-memory.",
)

# The Astro dev server (and preview) call this API from another origin.
origins = os.getenv("CORS_ORIGINS", "http://localhost:4321,http://127.0.0.1:4321").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip()],
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


# Every error leaves as {"message": "..."}: the frontend shows that text to the user.
@app.exception_handler(ApiError)
def api_error(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"message": exc.message})


@app.exception_handler(RequestValidationError)
def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(p) for p in first.get("loc", [])[1:]) or "data"
    return JSONResponse(status_code=422, content={"message": f"Data tidak valid: {field}"})


@app.exception_handler(StarletteHTTPException)
def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    message = "Route tidak ada" if exc.status_code == 404 else str(exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"message": message})


for r in (auth.router, sessions.router, students.router, queue.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/dev/reset", tags=["meta"], include_in_schema=os.getenv("ENABLE_RESET", "1") == "1")
def reset() -> dict[str, bool]:
    """Puts the demo data back (development only; disable with ENABLE_RESET=0)."""
    if os.getenv("ENABLE_RESET", "1") != "1":
        raise ApiError(404, "Route tidak ada")
    with store.lock:
        store.seed()
    return {"ok": True}
