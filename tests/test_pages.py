import pytest
from sqlalchemy import inspect, text

import pages.build as page_build
from salon.data.tones import DEFAULT_TONE, TONES, Tone
from salon.extensions import db

VALID = {
    "servicio": "semipermanente",
    "profesional": "ines-duarte",
    "fecha": "2027-03-02",
    "hora": "12:00",
    "nombre": "Ana Prueba",
    "email": "ana@example.com",
    "telefono": "+54 11 5555-0100",
}


def test_landing_shows_menu_team_and_free_times(client):
    page = client.get("/").text
    assert "Manicura rusa" in page and "Inés Duarte" in page
    assert "fecha=2027-03-02" in page


@pytest.mark.parametrize(
    "query",
    [
        "",
        "?servicio=nada",
        "?servicio=soft-gel&fecha=ayer&hora=99&mes=xx",
        "?profesional=vera-lucero",
        "?servicio=soft-gel&profesional=vera-lucero",
        "?servicio=soft-gel&mes=1900-01",
    ],
)
def test_booking_page_tolerates_any_query(client, query):
    assert client.get(f"/reservas/{query}").status_code == 200


def test_full_booking_flow(client):
    response = client.post("/reservas/", data=VALID)
    assert response.status_code == 303
    page = client.get(response.location).text
    assert "Turno confirmado" in page and "12:00 a 13:00" in page

    taken = client.post("/reservas/", data=VALID)
    assert taken.status_code == 409
    assert 'value="Ana Prueba"' in taken.text and "Confirmar reserva" not in taken.text

    code = response.location.strip("/").split("/")[-1]
    found = client.post("/reservas/consultar", data={"codigo": code, "email": "ana@example.com"})
    assert found.location == response.location

    client.post(f"/reservas/{code}/cancelar")
    assert "Turno cancelado" in client.get(response.location).text
    assert client.post("/reservas/", data=VALID).status_code == 303


@pytest.mark.parametrize(
    ("field", "value"), [("nombre", " "), ("email", "ana@"), ("telefono", "123")]
)
def test_invalid_contact_keeps_the_choice(client, field, value):
    response = client.post("/reservas/", data=VALID | {field: value})
    assert response.status_code == 422
    assert 'aria-invalid="true"' in response.text and 'value="12:00" checked' in response.text


def test_unknown_code_is_404(client):
    assert client.get("/reservas/NOEXISTE/").status_code == 404


def test_csrf_is_enforced(app):
    app.config["WTF_CSRF_ENABLED"] = True
    assert app.test_client().post("/reservas/", data=VALID).status_code == 400


@pytest.mark.parametrize("slug", ["terminos", "privacidad", "cookies", "cancelaciones", "higiene"])
def test_footer_links_to_every_legal_page(client, slug):
    assert f'href="/legales/{slug}/"' in client.get("/").text
    assert client.get(f"/legales/{slug}/").status_code == 200


def test_unknown_legal_page_is_404(client):
    assert client.get("/legales/nada/").status_code == 404


def test_admin_is_generated_for_the_static_demo(tmp_path, monkeypatch):
    output = tmp_path / "pages"
    monkeypatch.setattr(page_build, "OUTPUT", output)

    page_build.build()

    homepage = (output / "index.html").read_text(encoding="utf-8")
    admin = (output / "admin" / "index.html").read_text(encoding="utf-8")
    assert 'href="./admin/">Panel de demo</a>' in homepage
    assert "Demo · datos ficticios" in admin
    assert (output / "static" / "js" / "admin.js").exists()
    assert (output / "static" / "js" / "demo-store.js").exists()
    assert (output / "static" / "css" / "admin.css").exists()


def test_admin_is_not_exposed_by_the_flask_app(client):
    assert client.get("/admin/").status_code == 404


def test_chosen_tone_travels_from_landing_to_booking(client):
    assert 'href="/reservas/?tono=granate"' in client.get("/").text
    assert 'name="tono" value="fucsia"' in client.get("/reservas/?tono=fucsia").text

    response = client.post("/reservas/", data=VALID | {"tono": "fucsia"})
    detail = client.get(response.location).text
    assert "Tono guardado" in detail and "Fucsia</span>" in detail


@pytest.mark.parametrize("tone", ["", "inventado"])
def test_tone_is_optional_and_validated(client, tone):
    response = client.post("/reservas/", data=VALID | {"tono": tone})
    assert "<dd>Se elige en el salón</dd>" in client.get(response.location).text


def test_init_db_upgrades_an_older_database(app):
    db.session.execute(text("ALTER TABLE booking DROP COLUMN tone"))
    db.session.execute(text("DROP INDEX ix_booking_customer_email"))
    db.session.commit()
    app.test_cli_runner().invoke(args=["init-db"])
    assert "tone" in {column["name"] for column in inspect(db.engine).get_columns("booking")}
    indexes = {index["name"] for index in inspect(db.engine).get_indexes("booking")}
    assert "ix_booking_customer_email" in indexes


def test_few_tones_need_no_search(client):
    assert DEFAULT_TONE in TONES
    assert "data-tone-search" not in client.get("/").text


def test_catalog_grows_without_touching_templates(client, monkeypatch):
    for index in range(500):
        monkeypatch.setitem(TONES, f"extra-{index}", Tone(f"Extra {index}", "teal", "verde"))
    landing = client.get("/").text
    assert "Buscar entre 507 tonos" in landing and "Extra 499" in landing

    response = client.post("/reservas/", data=VALID | {"tono": "extra-499"})
    assert "Extra 499</span>" in client.get(response.location).text
