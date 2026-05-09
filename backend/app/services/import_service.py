import uuid

from ..database import UPLOAD_DIR


def save_uploaded_files(dataset_id: int, filename: str, content: bytes, db=None) -> str:
    """Save uploaded file to disk and return relative path."""
    dataset_dir = UPLOAD_DIR / str(dataset_id)
    dataset_dir.mkdir(parents=True, exist_ok=True)

    # Use UUID prefix to avoid filename conflicts
    safe_name = f"{uuid.uuid4().hex}_{filename}"
    file_path = dataset_dir / safe_name

    with open(file_path, "wb") as f:
        f.write(content)

    # Return relative path from UPLOAD_DIR
    return f"{dataset_id}/{safe_name}"
