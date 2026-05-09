import math
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import UPLOAD_DIR, get_db
from ..models import Annotation, Dataset, Item, Label
from ..services.export import export_coco, export_csv, export_jsonl
from ..services.import_service import save_uploaded_files

router = APIRouter(tags=["datasets"])

SUPPORTED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"}
SUPPORTED_TEXT_EXTS = {".txt", ".json", ".csv"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB


def _paginate(query, page: int, page_size: int):
    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return items, total, total_pages


def _get_dataset_or_404(dataset_id: int, db: Session) -> Dataset:
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return ds


def _update_dataset_counts(dataset_id: int, db: Session):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if ds:
        ds.item_count = db.query(func.count(Item.id)).filter(Item.dataset_id == dataset_id).scalar()
        ds.annotated_count = (
            db.query(func.count(Item.id))
            .filter(Item.dataset_id == dataset_id, Item.status == "annotated")
            .scalar()
        )
        ds.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()


# --- Dataset CRUD ---


@router.post("/datasets", status_code=201)
def create_dataset(body: dict, db: Session = Depends(get_db)):
    name = body.get("name", "").strip()
    if not name:
        raise HTTPException(status_code=422, detail="Name is required")
    data_type = body.get("data_type", "")
    if data_type not in ("image", "text"):
        raise HTTPException(status_code=422, detail="data_type must be 'image' or 'text'")

    ds = Dataset(name=name, description=body.get("description", ""), data_type=data_type)
    db.add(ds)
    db.commit()
    db.refresh(ds)
    # Create upload directory
    (UPLOAD_DIR / str(ds.id)).mkdir(parents=True, exist_ok=True)
    return {
        "success": True,
        "data": {
            "id": ds.id,
            "name": ds.name,
            "description": ds.description,
            "data_type": ds.data_type,
            "status": ds.status,
            "item_count": 0,
            "annotated_count": 0,
            "created_at": ds.created_at.isoformat(),
            "updated_at": ds.updated_at.isoformat(),
        },
    }


@router.get("/datasets")
def list_datasets(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    data_type: str | None = Query(None),
    status: str | None = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Dataset)
    if data_type:
        query = query.filter(Dataset.data_type == data_type)
    if status:
        query = query.filter(Dataset.status == status)
    query = query.order_by(Dataset.created_at.desc())

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    datasets = query.offset((page - 1) * page_size).limit(page_size).all()

    items_list = []
    for ds in datasets:
        item_count = db.query(func.count(Item.id)).filter(Item.dataset_id == ds.id).scalar()
        annotated_count = (
            db.query(func.count(Item.id))
            .filter(Item.dataset_id == ds.id, Item.status == "annotated")
            .scalar()
        )
        items_list.append(
            {
                "id": ds.id,
                "name": ds.name,
                "description": ds.description,
                "data_type": ds.data_type,
                "status": ds.status,
                "item_count": item_count,
                "annotated_count": annotated_count,
                "created_at": ds.created_at.isoformat(),
                "updated_at": ds.updated_at.isoformat(),
            }
        )

    return {
        "success": True,
        "data": {
            "items": items_list,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        },
    }


@router.get("/datasets/{dataset_id}")
def get_dataset(dataset_id: int, db: Session = Depends(get_db)):
    ds = _get_dataset_or_404(dataset_id, db)
    item_count = db.query(func.count(Item.id)).filter(Item.dataset_id == ds.id).scalar()
    annotated_count = (
        db.query(func.count(Item.id))
        .filter(Item.dataset_id == ds.id, Item.status == "annotated")
        .scalar()
    )
    label_count = db.query(func.count(Label.id)).filter(Label.dataset_id == ds.id).scalar()
    return {
        "success": True,
        "data": {
            "id": ds.id,
            "name": ds.name,
            "description": ds.description,
            "data_type": ds.data_type,
            "status": ds.status,
            "item_count": item_count,
            "annotated_count": annotated_count,
            "label_count": label_count,
            "created_at": ds.created_at.isoformat(),
            "updated_at": ds.updated_at.isoformat(),
        },
    }


# --- Import ---


@router.post("/datasets/{dataset_id}/import", status_code=201)
async def import_files(
    dataset_id: int,
    files: list[UploadFile],
    db: Session = Depends(get_db),
):
    ds = _get_dataset_or_404(dataset_id, db)
    result_items = []
    errors = []

    for upload_file in files:
        filename = upload_file.filename or "unknown"
        ext = Path(filename).suffix.lower()

        # Validate file type
        if ds.data_type == "image" and ext not in SUPPORTED_IMAGE_EXTS:
            errors.append({"filename": filename, "message": "Unsupported file format"})
            continue
        if ds.data_type == "text" and ext not in SUPPORTED_TEXT_EXTS:
            errors.append({"filename": filename, "message": "Unsupported file format"})
            continue

        # Read and check size
        content = await upload_file.read()
        if len(content) > MAX_FILE_SIZE:
            errors.append({"filename": filename, "message": "File too large (max 50MB)"})
            continue

        # Save file
        saved_path = save_uploaded_files(dataset_id, filename, content, db)

        # Determine mime type
        mime_map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".bmp": "image/bmp",
            ".webp": "image/webp",
            ".txt": "text/plain",
            ".json": "application/json",
            ".csv": "text/csv",
        }
        mime_type = mime_map.get(ext, "application/octet-stream")

        item = Item(
            dataset_id=dataset_id,
            filename=filename,
            file_path=saved_path,
            file_size=len(content),
            mime_type=mime_type,
            status="pending",
        )
        db.add(item)
        db.flush()

        result_items.append(
            {
                "id": item.id,
                "filename": filename,
                "file_size": len(content),
                "mime_type": mime_type,
                "status": "pending",
            }
        )

    db.commit()
    _update_dataset_counts(dataset_id, db)

    return {
        "success": True,
        "data": {
            "imported_count": len(result_items),
            "items": result_items,
            "errors": errors,
        },
    }


# --- Dataset Items ---


@router.get("/datasets/{dataset_id}/items")
def list_dataset_items(
    dataset_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = Query(None),
    db: Session = Depends(get_db),
):
    _get_dataset_or_404(dataset_id, db)

    query = db.query(Item).filter(Item.dataset_id == dataset_id)
    if status:
        query = query.filter(Item.status == status)
    query = query.order_by(Item.created_at.asc())

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    items_list = []
    for item in items:
        ann_count = (
            db.query(func.count(Annotation.id)).filter(Annotation.item_id == item.id).scalar()
        )
        items_list.append(
            {
                "id": item.id,
                "dataset_id": item.dataset_id,
                "filename": item.filename,
                "file_size": item.file_size,
                "mime_type": item.mime_type,
                "status": item.status,
                "annotation_count": ann_count,
                "created_at": item.created_at.isoformat(),
                "updated_at": item.updated_at.isoformat(),
            }
        )

    return {
        "success": True,
        "data": {
            "items": items_list,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        },
    }


# --- Dataset Labels ---


@router.get("/datasets/{dataset_id}/labels")
def list_dataset_labels(dataset_id: int, db: Session = Depends(get_db)):
    _get_dataset_or_404(dataset_id, db)
    labels = (
        db.query(Label).filter(Label.dataset_id == dataset_id).order_by(Label.sort_order).all()
    )
    result = []
    for label in labels:
        ann_count = (
            db.query(func.count(Annotation.id))
            .filter(Annotation.label_id == label.id)
            .scalar()
        )
        result.append(
            {
                "id": label.id,
                "dataset_id": label.dataset_id,
                "name": label.name,
                "color": label.color,
                "description": label.description,
                "sort_order": label.sort_order,
                "annotation_count": ann_count,
                "created_at": label.created_at.isoformat(),
                "updated_at": label.updated_at.isoformat(),
            }
        )
    return {"success": True, "data": result}


@router.post("/datasets/{dataset_id}/labels", status_code=201)
def create_label(dataset_id: int, body: dict, db: Session = Depends(get_db)):
    _get_dataset_or_404(dataset_id, db)

    name = body.get("name", "").strip()
    if not name:
        raise HTTPException(status_code=422, detail="Label name is required")

    # Check uniqueness
    existing = (
        db.query(Label)
        .filter(Label.dataset_id == dataset_id, Label.name == name)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Label name already exists")

    label = Label(
        dataset_id=dataset_id,
        name=name,
        color=body.get("color", "#3B82F6"),
        description=body.get("description", ""),
        sort_order=body.get("sort_order", 0),
    )
    db.add(label)
    db.commit()
    db.refresh(label)

    return {
        "success": True,
        "data": {
            "id": label.id,
            "dataset_id": label.dataset_id,
            "name": label.name,
            "color": label.color,
            "description": label.description,
            "sort_order": label.sort_order,
            "created_at": label.created_at.isoformat(),
            "updated_at": label.updated_at.isoformat(),
        },
    }


@router.put("/datasets/{dataset_id}/labels/{label_id}")
def update_label(dataset_id: int, label_id: int, body: dict, db: Session = Depends(get_db)):
    _get_dataset_or_404(dataset_id, db)
    label = (
        db.query(Label)
        .filter(Label.id == label_id, Label.dataset_id == dataset_id)
        .first()
    )
    if not label:
        raise HTTPException(status_code=404, detail="Label not found")

    if "name" in body and body["name"]:
        new_name = body["name"].strip()
        existing = (
            db.query(Label)
            .filter(
                Label.dataset_id == dataset_id,
                Label.name == new_name,
                Label.id != label_id,
            )
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="Label name already exists")
        label.name = new_name

    if "color" in body:
        label.color = body["color"]
    if "description" in body:
        label.description = body["description"]
    if "sort_order" in body:
        label.sort_order = body["sort_order"]

    label.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(label)

    ann_count = (
        db.query(func.count(Annotation.id)).filter(Annotation.label_id == label.id).scalar()
    )

    return {
        "success": True,
        "data": {
            "id": label.id,
            "dataset_id": label.dataset_id,
            "name": label.name,
            "color": label.color,
            "description": label.description,
            "sort_order": label.sort_order,
            "annotation_count": ann_count,
            "created_at": label.created_at.isoformat(),
            "updated_at": label.updated_at.isoformat(),
        },
    }


@router.delete("/datasets/{dataset_id}/labels/{label_id}")
def delete_label(dataset_id: int, label_id: int, db: Session = Depends(get_db)):
    _get_dataset_or_404(dataset_id, db)
    label = (
        db.query(Label)
        .filter(Label.id == label_id, Label.dataset_id == dataset_id)
        .first()
    )
    if not label:
        raise HTTPException(status_code=404, detail="Label not found")

    deleted_annotations_count = (
        db.query(func.count(Annotation.id)).filter(Annotation.label_id == label_id).scalar()
    )

    db.delete(label)
    db.commit()

    return {
        "success": True,
        "data": {
            "deleted": True,
            "id": label_id,
            "deleted_annotations_count": deleted_annotations_count,
        },
    }


# --- Progress ---


@router.get("/datasets/{dataset_id}/progress")
def get_progress(dataset_id: int, db: Session = Depends(get_db)):
    _get_dataset_or_404(dataset_id, db)
    total_items = db.query(func.count(Item.id)).filter(Item.dataset_id == dataset_id).scalar()
    annotated_items = (
        db.query(func.count(Item.id))
        .filter(Item.dataset_id == dataset_id, Item.status == "annotated")
        .scalar()
    )
    pending_items = total_items - annotated_items
    progress_percent = round((annotated_items / total_items * 100), 1) if total_items > 0 else 0.0

    total_annotations = (
        db.query(func.count(Annotation.id))
        .join(Item, Annotation.item_id == Item.id)
        .filter(Item.dataset_id == dataset_id)
        .scalar()
    )

    # Annotations by label
    labels = db.query(Label).filter(Label.dataset_id == dataset_id).all()
    annotations_by_label = []
    for label in labels:
        count = (
            db.query(func.count(Annotation.id)).filter(Annotation.label_id == label.id).scalar()
        )
        annotations_by_label.append(
            {"label_id": label.id, "label_name": label.name, "count": count}
        )

    return {
        "success": True,
        "data": {
            "dataset_id": dataset_id,
            "total_items": total_items,
            "annotated_items": annotated_items,
            "pending_items": pending_items,
            "progress_percent": progress_percent,
            "total_annotations": total_annotations,
            "annotations_by_label": annotations_by_label,
        },
    }


# --- Export ---


@router.get("/datasets/{dataset_id}/export")
def export_dataset(
    dataset_id: int,
    format: str = Query(...),
    db: Session = Depends(get_db),
):
    _get_dataset_or_404(dataset_id, db)

    if format not in ("jsonl", "csv", "coco"):
        raise HTTPException(status_code=422, detail="Unsupported format. Use jsonl, csv, or coco.")

    if format == "jsonl":
        return export_jsonl(dataset_id, db)
    elif format == "csv":
        return export_csv(dataset_id, db)
    elif format == "coco":
        return export_coco(dataset_id, db)
