"""La app como se publica en QA y producción: la web en / y la API en /api."""
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from app.main import app as api


class Web(StaticFiles):
    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            if error.status_code != 404 or "." in path:
                raise
            return await super().get_response("index.html", scope)  # las pantallas las resuelve React


app = FastAPI(openapi_url=None)
app.mount("/api", api)
app.mount("/", Web(directory="web", html=True, check_dir=False))
