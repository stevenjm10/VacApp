"""VAC-27: lo que nota la persona se junta con las fotos y también sirve sin ellas."""
import uuid
from datetime import date, timedelta
from io import BytesIO

import pytest
from PIL import Image

from app.modulos.vision.adaptadores import modelos


@pytest.fixture
def finca(api, cuenta, subir, monkeypatch):
    # VAC-26 pide un animal entero en la foto; aquí no se prueba eso
    monkeypatch.setattr(modelos, "animales", lambda _: [(0.1, 0.1, 0.9, 0.9)], raising=False)
    cabeceras = cuenta()[0]
    animal = api.post("/animales", headers=cabeceras, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]
    foto = BytesIO()
    Image.new("RGB", (64, 48), (120, 90, 60)).save(foto, "JPEG")

    def analizar(fotos=1, **datos):
        ids = [subir(cabeceras, foto.getvalue()).json()["id"] for _ in range(fotos)]
        return api.post("/analisis", headers=cabeceras, json={"animal_id": animal, "fotos": ids} | datos)
    return cabeceras, animal, analizar


@pytest.mark.parametrize("vistos, senales, nivel", [
    ((0.1, 0.1), ["NO_COME"], "VETERINARIO"),  # grave: se sugiere aunque la foto no muestre nada
    ((0.1, 0.1), ["BULTOS"], "VETERINARIO"),
    ((0.1, 0.1), ["UBRE_HINCHADA"], "VETERINARIO"),
    ((0.1, 0.1), ["COJEA"], "REVISAR"),
    ((0.1, 0.1), ["HERIDAS"], "REVISAR"),
    ((0.1, 0.1), ["OJOS_LLOROSOS"], "REVISAR"),
    ((0.9, 0.1), ["COJEA", "NO_COME"], "VETERINARIO"),
    ((0.9, 0.8), ["COJEA"], "VETERINARIO"),  # lo que se nota nunca baja lo que dicen las fotos
])
def test_lo_que_se_nota_solo_puede_subir_el_nivel(finca, monkeypatch, vistos, senales, nivel):
    monkeypatch.setattr(modelos, "problemas", lambda _: vistos)
    hecho = finca[2](senales=senales).json()
    assert (hecho["nivel"], hecho["modelo"]) == (nivel, modelos.MODELO)


def test_funciona_sin_fotos_y_sin_los_modelos(api, finca, monkeypatch):
    def no_se_usa(_):
        raise AssertionError("Sin fotos no se corren los modelos")
    monkeypatch.setattr(modelos, "problemas", no_se_usa)
    cabeceras, animal, analizar = finca
    clave = str(uuid.uuid4())
    hecho = analizar(0, senales=["HERIDAS", "NO_COME", "COJEA", "COJEA"], clave_idempotencia=clave).json()
    assert (hecho["nivel"], hecho["modelo"], hecho["fotos"]) == ("VETERINARIO", None, [])
    assert hecho["senales"] == ["NO_COME", "COJEA", "HERIDAS"]
    assert hecho["motivo"] == "Se notó que no come, cojea y tiene heridas."
    assert analizar(0, senales=["COJEA"], clave_idempotencia=clave).json() == hecho  # reintentar no duplica
    assert api.get("/analisis", headers=cabeceras, params={"animal_id": animal}).json() == [hecho]


def test_si_fallan_los_modelos_se_guarda_lo_que_se_noto(finca, monkeypatch):
    def romper(_):
        raise RuntimeError("sin memoria")
    monkeypatch.setattr(modelos, "problemas", romper)
    hecho = finca[2](senales=["COJEA"]).json()
    assert (hecho["nivel"], hecho["modelo"], len(hecho["fotos"])) == ("REVISAR", None, 1)
    assert hecho["motivo"] == (
        "Se notó que cojea. Las fotos no se pudieron analizar. "
        "Míralo de cerca y, si sigue igual o empeora, llama al veterinario."
    )


def test_el_motivo_junta_lo_que_se_nota_con_las_fotos(finca, monkeypatch):
    monkeypatch.setattr(modelos, "problemas", lambda _: (0, 0))
    assert finca[2](senales=["BULTOS"]).json()["motivo"] == (
        "Se notó que tiene bultos. En las fotos no se ve nada fuera de lo normal."
    )
    monkeypatch.setattr(modelos, "problemas", lambda _: (0.9, 0))
    assert finca[2](senales=["BULTOS"]).json()["motivo"] == (
        "Se notó que tiene bultos. Uno de los dos modelos ve algo fuera de lo normal."
    )


def test_pide_una_foto_o_algo_que_se_note(finca):
    assert finca[2](0, senales=[]).status_code == 422
    assert finca[2](0, senales=["TRISTE"]).status_code == 422


def test_la_bitacora_trae_los_analisis_de_la_finca_por_fecha(api, finca, cuenta):
    cabeceras, _, analizar = finca
    hecho = analizar(0, senales=["COJEA"]).json()
    analizar(0, senales=["COJEA"], animal_id=None, nombre="Toro de Pérez")  # no es de la finca
    dia = date.fromisoformat(hecho["creado_en"][:10])

    def leer(quien, desde, hasta):
        fechas = {"desde": dia + timedelta(days=desde), "hasta": dia + timedelta(days=hasta)}
        return api.get("/analisis/bitacora", headers=quien, params=fechas)
    assert leer(cabeceras, -1, 1).json() == [hecho]
    assert leer(cabeceras, -9, -2).json() == []
    assert leer(cuenta()[0], -1, 1).json() == []
    assert leer(cabeceras, 1, -1).status_code == 400
