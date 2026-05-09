import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import UPLOAD_DIR, get_db
from ..models import Annotation, Item, Label
from ..schemas import AnnotationBatchCreate, AnnotationCreate

router = APIRouter(tags=["items"])


def _get_item_or_404(item_id: int, db: Session) -> Item:
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


def _update_item_status(item_id: int, db: Session):
    item = db.query(Item).filter(Item.id == item_id).first()
    if item:
        ann_count = (
            db.query(Annotation).filter(Annotation.item_id == item_id).count()
        )
        item.status = "annotated" if ann_count > 0 else "pending"
        item.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()


def _annotation_to_dict(ann: Annotation, db: Session) -> dict:
    label = db.query(Label).filter(Label.id == ann.label_id).first()
    return {
        "id": ann.id,
        "item_id": ann.item_id,
        "label_id": ann.label_id,
        "label_name": label.name if label else "",
        "label_color": label.color if label else "",
        "annotation_type": ann.annotation_type,
        "shape_data": json.loads(ann.shape_data) if ann.shape_data else {},
        "created_at": ann.created_at.isoformat(),
        "updated_at": ann.updated_at.isoformat(),
    }


@router.get("/items/{item_id}")
def get_item(item_id: int, db: Session = Depends(get_db)):
    item = _get_item_or_404(item_id, db)
    metadata = json.loads(item.metadata_json) if item.metadata_json else {}
    return {
        "success": True,
        "data": {
            "id": item.id,
            "dataset_id": item.dataset_id,
            "filename": item.filename,
            "file_path": item.file_path,
            "file_size": item.file_size,
            "mime_type": item.mime_type,
            "status": item.status,
            "metadata": metadata,
            "created_at": item.created_at.isoformat(),
            "updated_at": item.updated_at.isoformat(),
        },
    }


@router.get("/items/{item_id}/file")
def get_item_file(item_id: int, db: Session = Depends(get_db)):
    item = _get_item_or_404(item_id, db)

    # Resolve the full path
    file_full_path = UPLOAD_DIR / item.file_path
    if not file_full_path.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")

    return FileResponse(
        path=str(file_full_path),
        media_type=item.mime_type or "application/octet-stream",
        filename=item.filename,
    )


@router.get("/items/{item_id}/annotations")
def list_annotations(item_id: int, db: Session = Depends(get_db)):
    _get_item_or_404(item_id, db)
    annotations = db.query(Annotation).filter(Annotation.item_id == item_id).all()
    result = [_annotation_to_dict(ann, db) for ann in annotations]
    return {"success": True, "data": result}


@router.post("/items/{item_id}/annotations", status_code=201)
def create_annotation(item_id: int, body: AnnotationCreate, db: Session = Depends(get_db)):
    _get_item_or_404(item_id, db)

    # Validate label exists
    label = db.query(Label).filter(Label.id == body.label_id).first()
    if not label:
        raise HTTPException(status_code=422, detail="Label not found")

    ann = Annotation(
        item_id=item_id,
        label_id=body.label_id,
        annotation_type=body.annotation_type,
        shape_data=json.dumps(body.shape_data),
    )
    db.add(ann)
    db.commit()
    db.refresh(ann)

    _update_item_status(item_id, db)

    return {
        "success": True,
        "data": _annotation_to_dict(ann, db),
    }


@router.post("/items/{item_id}/annotations/batch", status_code=201)
def batch_create_annotations(
    item_id: int, body: AnnotationBatchCreate, db: Session = Depends(get_db)
):
    _get_item_or_404(item_id, db)

    # UPSERT: delete all existing annotations for this item, then create new ones
    db.query(Annotation).filter(Annotation.item_id == item_id).delete()
    db.commit()

    created = []
    for ann_data in body.annotations:
        label = db.query(Label).filter(Label.id == ann_data.label_id).first()
        if not label:
            raise HTTPException(
                status_code=422, detail=f"Label {ann_data.label_id} not found"
            )

        ann = Annotation(
            item_id=item_id,
            label_id=ann_data.label_id,
            annotation_type=ann_data.annotation_type,
            shape_data=json.dumps(ann_data.shape_data),
        )
        db.add(ann)
        db.flush()
        created.append(_annotation_to_dict(ann, db))

    db.commit()
    _update_item_status(item_id, db)

    return {
        "success": True,
        "data": {
            "created_count": len(created),
            "annotations": created,
        },
    }


@router.delete("/annotations/{annotation_id}")
def delete_annotation(annotation_id: int, db: Session = Depends(get_db)):
    ann = db.query(Annotation).filter(Annotation.id == annotation_id).first()
    if not ann:
        raise HTTPException(status_code=404, detail="Annotation not found")

    item_id = ann.item_id
    db.delete(ann)
    db.commit()

    _update_item_status(item_id, db)

    return {
        "success": True,
        "data": {
            "deleted": True,
            "id": annotation_id,
        },
    }
