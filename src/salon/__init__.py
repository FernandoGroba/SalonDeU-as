"""Fábrica de la aplicación."""

from datetime import datetime
from pathlib import Path

from flask import Flask, render_template

from .config import Config
from .extensions import csrf, db

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def create_app(config: type[Config] = Config) -> Flask:
    app = Flask(__name__, instance_path=str(PROJECT_ROOT / "instance"))
    app.config.from_object(config)
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("Falta SECRET_KEY. Copiar .env.example como .env y completarla.")

    db.init_app(app)
    csrf.init_app(app)

    from .blueprints.booking import bp as booking_bp
    from .blueprints.legal import bp as legal_bp
    from .blueprints.main import bp as main_bp
    from .cli import register_commands
    from .data.legal import PAGES
    from .data.tones import DEFAULT_TONE, TONES
    from .filters import register_filters

    app.register_blueprint(main_bp)
    app.register_blueprint(booking_bp)
    app.register_blueprint(legal_bp)
    register_filters(app)
    app.jinja_env.globals.update(TONES=TONES, DEFAULT_TONE=DEFAULT_TONE)
    register_commands(app)

    @app.context_processor
    def inject_studio():
        return {
            "studio": app.config["STUDIO"],
            "legal_pages": PAGES.values(),
            "current_year": datetime.now(app.config["TIMEZONE"]).year,
        }

    @app.errorhandler(404)
    def not_found(_error):
        return render_template("errors/404.html"), 404

    return app
