from flask import abort, flash, redirect, render_template, request, url_for

from ...services import notifications
from ...services.availability import local_now
from ...services.bookings import (
    CancellationClosed,
    Customer,
    SlotUnavailable,
    cancel_booking,
    create_booking,
    find_booking,
)
from . import bp
from .forms import BookingForm, LookupForm
from .selection import read_selection

SLOT_TAKEN = "Ese horario ya no está disponible. Hay que elegir otro para continuar."


@bp.get("/")
def new():
    selection = read_selection(request.args, local_now())
    return render_template("booking/new.html", selection=selection, form=BookingForm(formdata=None))


@bp.post("/")
def create():
    now = local_now()
    form = BookingForm()
    selection = read_selection(request.form, now)
    if not selection.is_complete:
        return _show_again(selection, form, SLOT_TAKEN, 409)
    if not form.validate_on_submit():
        return _show_again(selection, form, None, 422)

    customer = Customer(form.nombre.data, form.email.data, form.telefono.data)
    try:
        booking = create_booking(
            selection.service,
            selection.professional,
            selection.starts_at,
            customer,
            now,
            tone=selection.tone,
        )
    except SlotUnavailable:
        return _show_again(read_selection(request.form, now), form, SLOT_TAKEN, 409)
    notifications.booking_confirmed(booking)
    return redirect(url_for(".detail", code=booking.code), code=303)


@bp.get("/<code>/")
def detail(code: str):
    booking = find_booking(code) or abort(404)
    return render_template(
        "booking/detail.html", booking=booking, can_cancel=booking.starts_at > local_now()
    )


@bp.post("/<code>/cancelar")
def cancel(code: str):
    booking = find_booking(code) or abort(404)
    try:
        cancel_booking(booking, local_now())
    except CancellationClosed:
        flash("El turno ya comenzó y no puede cancelarse desde acá.")
    return redirect(url_for(".detail", code=booking.code), code=303)


@bp.route("/consultar", methods=["GET", "POST"])
def lookup():
    form = LookupForm()
    error = None
    if form.validate_on_submit():
        booking = find_booking(form.codigo.data, form.email.data)
        if booking:
            return redirect(url_for(".detail", code=booking.code), code=303)
        error = "No hay una reserva con ese código y ese email. Conviene revisar ambos."
    status = 422 if request.method == "POST" else 200
    return render_template("booking/lookup.html", form=form, error=error), status


def _show_again(selection, form, notice, status):
    return (
        render_template("booking/new.html", selection=selection, form=form, notice=notice),
        status,
    )
