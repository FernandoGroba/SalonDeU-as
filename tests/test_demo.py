"""La demo de GitHub Pages ofrece los mismos horarios que el sitio."""

import json
import shutil
import subprocess
from datetime import date, datetime, time, timedelta
from pathlib import Path

import pytest
from sqlalchemy import select

from pages.build import adapt, demo_data
from salon.extensions import db
from salon.models import Service
from salon.services.availability import find_openings
from salon.services.bookings import Customer, create_booking

SCRIPT = """
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const { clock, findOpenings } = await import(pathToFileURL(process.argv[1]));
const { data, bookings, now } = JSON.parse(readFileSync(0, "utf8"));
const people = new Map(data.professionals.map((item) => [item.slug, item]));
const result = {};
for (const service of data.services) {
  const team = service.professionals.map((slug) => people.get(slug));
  const openings = findOpenings(data, bookings, service, team, now);
  result[service.slug] = Object.fromEntries([...openings].map(([day, times]) =>
    [day, Object.fromEntries([...times].map(([at, free]) =>
      [clock(at), free.map((p) => p.slug)]))]));
}
console.log(JSON.stringify(result));
"""


@pytest.mark.skipif(not shutil.which("node"), reason="requiere Node")
@pytest.mark.parametrize("now", [datetime(2027, 3, 2, 11, 10), datetime(2027, 11, 20, 23, 30)])
def test_demo_matches_the_site(app, now):
    services = db.session.scalars(select(Service)).all()
    day = now.date() + timedelta(days=(8 - now.weekday()) % 7 or 7)  # el martes siguiente
    booking = create_booking(
        services[0], None, datetime.combine(day, time(14)), Customer("Ana", "a@b.co", "1"), now
    )
    payload = {
        "data": demo_data(app),
        "bookings": [
            {
                "professional": booking.professional.slug,
                "day": day.isoformat(),
                "start": 14 * 60,
                "minutes": services[0].duration_minutes,
            }
        ],
        "now": {"day": now.date().isoformat(), "minutes": now.hour * 60 + now.minute},
    }
    script = Path(__file__).parents[1] / "pages" / "availability.js"
    output = subprocess.run(
        ["node", "--input-type=module", "-e", SCRIPT, str(script)],
        input=json.dumps(payload), capture_output=True, text=True, check=True, encoding="utf-8",
    )  # fmt: skip
    window = (now.date(), now.date() + timedelta(days=app.config["BOOKING_WINDOW_DAYS"]))
    expected = {
        service.slug: {
            found.isoformat(): {
                at.strftime("%H:%M"): [person.slug for person in free] for at, free in times.items()
            }
            for found, times in find_openings(service, service.professionals, *window, now).items()
        }
        for service in services
    }
    assert json.loads(output.stdout) == expected
    assert date.fromisoformat(max(expected["semipermanente"])) <= window[1]


def test_links_work_inside_a_subfolder():
    html = (
        '<a href="/reservas/?tono=oro"></a><img srcset="/static/a.webp 1000w, /static/b.webp 2w">'
    )
    assert adapt(html, "legales/cookies") == (
        '<a href="../../reservas/?tono=oro"></a>'
        '<img srcset="../../static/a.webp 1000w, ../../static/b.webp 2w">'
    )


def test_demo_catalog_has_fields_for_browser_management(app):
    data = demo_data(app)
    service = next(item for item in data["services"] if item["slug"] == "semipermanente")
    professional = next(item for item in data["professionals"] if item["slug"] == "ines-duarte")

    assert service["category"] == "Manos"
    assert service["description"]
    assert service["priceAmount"] == 54_000
    assert service["position"] == 1
    assert service["active"] is True
    assert professional["position"] == 0
    assert professional["active"] is True
    assert data["tones"]["granate"]["active"] is True
