from itertools import groupby

from flask import render_template
from sqlalchemy import select

from ...extensions import db
from ...models import Professional, Service
from ...services.availability import local_now, next_openings
from . import bp

FEATURED_SERVICE = "semipermanente"
SPOTLIGHT_SERVICE = "manicura-rusa"


@bp.get("/")
def index():
    services = db.session.scalars(select(Service).order_by(Service.position)).all()
    by_slug = {item.slug: item for item in services}
    featured = by_slug[FEATURED_SERVICE]
    return render_template(
        "main/index.html",
        menu=[(name, list(items)) for name, items in groupby(services, lambda s: s.category)],
        professionals=db.session.scalars(
            select(Professional).order_by(Professional.position)
        ).all(),
        featured=featured,
        spotlight=by_slug[SPOTLIGHT_SERVICE],
        openings=next_openings(featured, local_now(), per_day=2),
    )
