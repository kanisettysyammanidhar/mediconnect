from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "MediConnect API"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Default uses SQLite for zero-config dev; set PostgreSQL URL in .env / Docker
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'mediconnect.db').as_posix()}"

    SECRET_KEY: str = "mediconnect-dev-secret-change-in-production-9f8e7d6c5b4a3210"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    UPLOAD_DIR: str = str(BASE_DIR / "uploads")
    MAX_UPLOAD_MB: int = 10

    HOSPITAL_NAME: str = "MediConnect Multispecialty Hospital"
    HOSPITAL_ADDRESS: str = "108 Healthcare Boulevard, Indiranagar, Bengaluru, Karnataka 560038"
    HOSPITAL_PHONE: str = "+91-80-4000-1234"
    HOSPITAL_EMAIL: str = "care@mediconnect-hospital.example"
    HOSPITAL_LAT: float = 12.9716
    HOSPITAL_LNG: float = 77.6412

    SMTP_ENABLED: bool = False
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "MediConnect <noreply@mediconnect-hospital.example>"

    SMS_ENABLED: bool = False
    SMS_PROVIDER: str = "twilio"
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
os.makedirs(settings.upload_path, exist_ok=True)
