from fastapi import FastAPI

from app.services import (
    animales_service,
    bitacoras_service,
    dictados_service,
    tratamientos_service,
    usuarios_service,
)

app = FastAPI(title="CampoVet - monolito")

for servicio in (usuarios_service, animales_service, dictados_service, tratamientos_service, bitacoras_service):
    app.include_router(servicio.router)


@app.get("/health")
def health():
    return {"estado": "ok"}
