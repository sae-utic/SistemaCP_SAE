import smtplib
from email.message import EmailMessage

from app.core.config import settings


def mask_email(email: str) -> str:
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "***"
    else:
        masked_local = local[:2] + "***"
    return f"{masked_local}@{domain}"


def send_otp_email(to_email: str, nombre: str, otp_code: str, duracion_segundos: int) -> bool:
    """
    Envía el código OTP de 6 dígitos al correo del usuario usando SMTP.
    Retorna True si se envió por SMTP real, o False si está en modo desarrollo (sin SMTP configurado).
    """
    if not settings.SMTP_HOST.strip():
        print(
            "\n"
            "============================================================\n"
            f"[OTP MODO DESARROLLO] Correo destino: {to_email}\n"
            f"Usuario: {nombre}\n"
            f"Código OTP (6 dígitos): {otp_code}\n"
            f"Válido por: {duracion_segundos} segundos\n"
            "============================================================\n",
            flush=True,
        )
        return False

    msg = EmailMessage()
    msg["Subject"] = f"Código de verificación ({otp_code}) - Sistema de Compras Públicas"
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg["To"] = to_email

    msg.set_content(
        f"Hola {nombre},\n\n"
        f"Tu código de verificación (OTP) para ingresar al Sistema de Compras Públicas es:\n\n"
        f"    {otp_code}\n\n"
        f"Este código expirará en {duracion_segundos} segundos.\n"
        f"Si no solicitaste este acceso, ignora este correo.\n"
    )

    msg.add_alternative(
        f"""\
        <html>
          <body style="font-family: Arial, sans-serif; color: #1e293b; background: #f8fafc; padding: 24px;">
            <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e2e8f0;">
              <h2 style="margin-top: 0; color: #1e40af;">Sistema de Compras Públicas</h2>
              <p>Hola <strong>{nombre}</strong>,</p>
              <p>Usa el siguiente código de verificación para completar tu inicio de sesión:</p>
              <div style="margin: 24px 0; text-align: center;">
                <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1e3a8a; background: #eff6ff; padding: 14px 24px; border-radius: 10px; border: 1px solid #bfdbfe;">
                  {otp_code}
                </span>
              </div>
              <p style="font-size: 13px; color: #64748b;">
                Este código es válido durante <strong>{duracion_segundos} segundos</strong>.
              </p>
            </div>
          </body>
        </html>
        """,
        subtype="html",
    )

    if settings.SMTP_PORT == 465:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    else:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)

    return True
