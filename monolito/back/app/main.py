from fastapi import FastAPI

from app.services import (
    animales_service,
    consultas_service,
    controles_service,
    fichas_service,
    usuarios_service,
)

app = FastAPI(title="CampoVet - monolito")

for servicio in (usuarios_service, animales_service, consultas_service, fichas_service, controles_service):
    app.include_router(servicio.router)


@app.get("/health")
def health():
    return {"estado": "ok"}
