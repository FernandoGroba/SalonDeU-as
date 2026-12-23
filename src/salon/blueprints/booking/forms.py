from flask_wtf import FlaskForm
from wtforms import EmailField, HiddenField, StringField, TelField
from wtforms.validators import DataRequired, Email, Length, Regexp


def _strip(value):
    return value.strip() if value else value


def _lower(value):
    return value.strip().lower() if value else value


class BookingForm(FlaskForm):
    """Datos de contacto, más la elección hecha en los pasos anteriores."""

    servicio = HiddenField()
    profesional = HiddenField()
    fecha = HiddenField()
    hora = HiddenField()

    nombre = StringField(
        "Nombre y apellido",
        filters=[_strip],
        validators=[
            DataRequired("Falta el nombre y apellido."),
            Length(max=80, message="El nombre admite hasta 80 caracteres."),
        ],
        render_kw={"autocomplete": "name"},
    )
    email = EmailField(
        "Email",
        filters=[_lower],
        validators=[
            DataRequired("Falta el email."),
            Email("El email parece incompleto. Ejemplo: nombre@example.com."),
            Length(max=120, message="El email admite hasta 120 caracteres."),
        ],
        render_kw={"autocomplete": "email"},
    )
    telefono = TelField(
        "Teléfono",
        filters=[_strip],
        validators=[
            DataRequired("Falta el teléfono."),
            Regexp(
                r"^\+?(?:[\s()-]*\d){8,15}[\s()-]*$",
                message="El teléfono lleva entre 8 y 15 números. Ejemplo: 11 5555 0100.",
            ),
        ],
        render_kw={"autocomplete": "tel", "inputmode": "tel"},
    )


class LookupForm(FlaskForm):
    codigo = StringField(
        "Código de reserva",
        filters=[_strip],
        validators=[DataRequired("Falta el código de reserva.")],
        render_kw={"autocomplete": "off", "spellcheck": "false"},
    )
    email = EmailField(
        "Email usado al reservar",
        filters=[_lower],
        validators=[DataRequired("Falta el email.")],
        render_kw={"autocomplete": "email"},
    )
