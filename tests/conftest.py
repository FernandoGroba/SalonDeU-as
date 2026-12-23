from datetime import datetime

import pytest

from salon import create_app
from salon.config import TestConfig
from salon.data.catalog import seed_catalog
from salon.extensions import db

NOW = datetime(2027, 3, 1, 9, 0)  # lunes, el local está cerrado


@pytest.fixture
def now():
    return NOW


@pytest.fixture
def app(monkeypatch):
    app = create_app(TestConfig)
    for module in ("booking", "main"):
        monkeypatch.setattr(f"salon.blueprints.{module}.routes.local_now", lambda: NOW)
    with app.app_context():
        db.create_all()
        seed_catalog()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()
