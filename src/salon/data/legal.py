"""Textos legales. Son un modelo: antes de publicar debe revisarlos un profesional."""

from dataclasses import dataclass


@dataclass(frozen=True)
class LegalPage:
    slug: str
    title: str
    sections: tuple[tuple[str, str], ...]


PAGES = {
    page.slug: page
    for page in (
        LegalPage(
            "terminos",
            "Términos y condiciones",
            (
                ("La reserva", "Al confirmar un turno quedan asignados un servicio, un profesional, un día y un horario. El código de reserva es el comprobante."),
                ("Precios y pago", "Los precios están expresados en pesos argentinos. El sitio no cobra ni pide datos de tarjetas: el servicio se paga en el local, al precio que figura en la reserva."),
                ("Datos correctos", "Quien reserva se compromete a dejar un nombre, un email y un teléfono válidos, para que el salón pueda avisar cualquier cambio."),
                ("Cambios del salón", "Si el salón no puede atender un turno, avisa por los datos de contacto y ofrece otro horario."),
            ),
        ),
        LegalPage(
            "privacidad",
            "Política de privacidad",
            (
                ("Qué datos se guardan", "Nombre, email y teléfono, junto con el servicio, el profesional, el horario y el tono elegidos."),
                ("Para qué se usan", "Solo para gestionar el turno: confirmarlo, consultarlo, cancelarlo o avisar un cambio. No se venden ni se usan para publicidad."),
                ("Cuánto tiempo", "Quedan asociados a la reserva, incluso si se cancela, hasta que la persona pida eliminarlos."),
                ("Derechos", "Toda persona puede pedir acceso a sus datos, corregirlos o eliminarlos, según la Ley 25.326, escribiendo al email de contacto del salón. La Agencia de Acceso a la Información Pública es el órgano de control y recibe las denuncias por incumplimiento."),
            ),
        ),
        LegalPage(
            "cookies",
            "Política de cookies",
            (
                ("Cookie propia", "El sitio usa una sola cookie, de sesión, que protege los formularios de reserva contra envíos falsos. Se borra al cerrar el navegador."),
                ("Sin seguimiento", "No hay cookies de publicidad ni de medición."),
                ("Tipografías", "Las letras se descargan de Google Fonts y Fontshare, que reciben la dirección IP del dispositivo para poder enviarlas."),
            ),
        ),
        LegalPage(
            "cancelaciones",
            "Cambios y cancelaciones",
            (
                ("Cancelar un turno", "Se puede cancelar sin cargo hasta la hora de inicio, desde Mi reserva, con el código y el email."),
                ("Cambiar de horario", "Para cambiar el día o la hora hay que cancelar el turno y reservar otro."),
                ("Arrepentimiento", "El botón de arrepentimiento, al pie de cada página, lleva a la misma cancelación. No hace falta registrarse ni explicar el motivo."),
            ),
        ),
        LegalPage(
            "higiene",
            "Higiene y cuidados",
            (
                ("Antes del turno", "Conviene avisar sobre alergias a esmaltes, geles, acrílicos o látex, y sobre cualquier tratamiento médico en curso."),
                ("Uñas y piel sanas", "Si hay signos de infección, heridas o inflamación, el servicio se posterga hasta contar con una consulta médica."),
                ("Después del turno", "Ante picazón, enrojecimiento o dolor hay que retirar el producto en el salón y consultar a un dermatólogo."),
            ),
        ),
    )
}  # fmt: skip
