from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Iterable, Optional

from sqlalchemy.orm import Session

from ..config import settings
from ..models import Notification, User

logger = logging.getLogger("mediconnect.notifications")


def send_email_best_effort(to_email: str, subject: str, body: str) -> bool:
    if not settings.SMTP_ENABLED or not settings.SMTP_HOST or not settings.SMTP_USER:
        logger.info("[EMAIL-DEV] To=%s | Subject=%s | %s", to_email, subject, body[:120])
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:  # pragma: no cover
        logger.warning("Email send failed: %s", exc)
        return False


def send_sms_best_effort(to_mobile: str, message: str) -> bool:
    if not settings.SMS_ENABLED or not settings.TWILIO_ACCOUNT_SID:
        logger.info("[SMS-DEV] To=%s | %s", to_mobile, message[:120])
        return False
    return True


def notify_user(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "info",
    related_entity: Optional[str] = None,
    related_entity_id: Optional[int] = None,
    send_email: bool = True,
    send_sms: bool = False,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        channel="in_app",
        related_entity=related_entity,
        related_entity_id=related_entity_id,
    )
    db.add(notif)

    user = db.get(User, user_id)
    if user:
        if send_email:
            send_email_best_effort(user.email, f"MediConnect: {title}", message)
        if send_sms:
            send_sms_best_effort(user.mobile, f"MediConnect: {title} - {message}")

    return notif


def notify_admins(
    db: Session,
    title: str,
    message: str,
    notification_type: str = "admin",
    related_entity: Optional[str] = None,
    related_entity_id: Optional[int] = None,
) -> None:
    admins: Iterable[User] = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).all()
    for admin in admins:
        notify_user(
            db,
            admin.id,
            title=title,
            message=message,
            notification_type=notification_type,
            related_entity=related_entity,
            related_entity_id=related_entity_id,
            send_email=False,
        )
