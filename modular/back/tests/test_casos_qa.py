"""Casos del plan de pruebas (Confluence 07) que no tenían su prueba en la API (VAC-48)."""
import pytest


@pytest.fixture
def finca(api, cuenta):
    cabeceras, _ = cuenta()
    vaca = api.post("/animales", headers=cabeceras, json={"especie": "bovino", "arete": "EC-001"}).json()["id"]
    return cabeceras, vaca


@pytest.mark.parametrize(("dosis", "estado"), [({}, 422), ({"dosis": ""}, 400), ({"dosis": "  "}, 400)])
def test_cp09_una_aplicacion_sin_dosis_no_se_guarda(api, finca, dosis, estado):
    cabeceras, vaca = finca
    vacuna = {"animal_id": vaca, "tipo": "vacuna", "producto": "Aftosa", "fecha_inicio": "2026-12-10", "motivo_sin_foto": "Sin cámara"}
    r = api.post("/tratamientos", headers=cabeceras, json=vacuna | dosis)
    assert r.status_code == estado
    assert "dosis" in f"{r.json()['mensaje']} {r.json()['campo']}"
    assert api.get(f"/tratamientos/ficha/{vaca}", headers=cabeceras).json()["tratamientos"] == []


def test_cp17_el_reporte_solo_trae_lo_de_sus_fechas(api, finca):
    cabeceras, vaca = finca
    comun = {"animal_id": vaca, "motivo_sin_foto": "Sin cámara"}
    for dia in ("2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13"):
        novedad = comun | {"nota": dia, "fecha": dia}
        vacuna = comun | {"tipo": "vacuna", "producto": dia, "dosis": "2 ml", "fecha_inicio": dia}
        assert api.post("/bitacoras", headers=cabeceras, json=novedad).status_code == 200
        assert api.post("/tratamientos", headers=cabeceras, json=vacuna).status_code == 200

    rango = {"desde": "2026-12-10", "hasta": "2026-12-12"}
    reporte = api.get("/reportes", headers=cabeceras, params=rango).json()
    assert [n["nota"] for n in reporte["bitacoras"]] == ["2026-12-10", "2026-12-12"]  # incluye el primer y el último día
    assert [t["producto"] for t in reporte["tratamientos"]] == ["2026-12-10", "2026-12-12"]

    al_reves = {"desde": "2026-12-12", "hasta": "2026-12-10"}
    assert api.get("/reportes", headers=cabeceras, params=al_reves).status_code == 400
