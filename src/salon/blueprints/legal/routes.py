from flask import abort, render_template

from ...data.legal import PAGES
from . import bp


@bp.get("/legales/<slug>/")
def page(slug: str):
    current = PAGES.get(slug) or abort(404)
    return render_template("legal/page.html", page=current)
