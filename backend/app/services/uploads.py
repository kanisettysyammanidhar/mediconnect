from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status

from ..config import settings

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".doc", ".docx"}
ALLOWED_MIME_PREFIXES = (
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
)

_SAFE_NAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")


def sanitize_filename(name: str) -> str:
    base = Path(name or "document").name
    cleaned = _SAFE_NAME_RE.sub("_", base).strip("._")
    return cleaned[:120] or "document"


async def save_upload(file: UploadFile, subdir: str = "records") -> Tuple[str, str, str, int]:
    """
    Validates extension, MIME type, and file size before writing securely inside
    settings.upload_path / subdir with a UUID-prefixed filename (prevents path traversal).
    Returns: (original_safe_name, relative_stored_path, content_type, size_bytes)
    """
    safe_name = sanitize_filename(file.filename or "file")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, PNG, JPG, WEBP, TXT, DOC, DOCX.",
        )

    content_type = (file.content_type or "application/octet-stream").lower()
    if content_type != "application/octet-stream" and not any(
        content_type.startswith(p) for p in ALLOWED_MIME_PREFIXES
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{content_type}'.",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_MB} MB.",
        )
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

    target_dir = settings.upload_path / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{safe_name}"
    dest = (target_dir / stored_name).resolve()

    # Path traversal defense
    if not str(dest).startswith(str(settings.upload_path.resolve())):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid upload path.")

    dest.write_bytes(data)
    rel_path = f"{subdir}/{stored_name}"
    return safe_name, rel_path, content_type, len(data)


def resolve_stored_file(relative_path: str) -> Path:
    base = settings.upload_path.resolve()
    full = (base / relative_path).resolve()
    if not str(full).startswith(str(base)) or not full.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    return full
