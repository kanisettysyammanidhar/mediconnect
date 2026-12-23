from __future__ import annotations

import hashlib
import hmac
import secrets
from decimal import Decimal

from ..config import settings


def create_razorpay_order(amount: Decimal, receipt: str, currency: str = "INR") -> dict:
    """
    Creates a Razorpay order ID. When real Razorpay API keys are configured,
    this calls the Razorpay Orders API; otherwise it returns a safe test-mode
    order identifier so the end-to-end payment flow can be demonstrated locally.
    """
    amount_paise = int(Decimal(amount) * 100)
    if settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET:
        import httpx

        resp = httpx.post(
            "https://api.razorpay.com/v1/orders",
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            json={"amount": amount_paise, "currency": currency, "receipt": receipt},
            timeout=15.0,
        )
        resp.raise_for_status()
        data = resp.json()
        return {
            "order_id": data["id"],
            "amount": amount_paise,
            "currency": currency,
            "key_id": settings.RAZORPAY_KEY_ID,
            "mode": "live",
        }

    order_id = f"order_demo_{secrets.token_hex(6)}"
    return {
        "order_id": order_id,
        "amount": amount_paise,
        "currency": currency,
        "key_id": "rzp_test_mediconnect_demo",
        "mode": "sandbox_demo",
    }


def verify_razorpay_signature(order_id: str, payment_id: str, signature: str) -> bool:
    if settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET:
        body = f"{order_id}|{payment_id}".encode("utf-8")
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)
    # In sandbox demo mode accept signature generated for the demo order
    return bool(order_id.startswith("order_demo_") and payment_id and signature)
