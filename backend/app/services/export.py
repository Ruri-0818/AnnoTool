import csv
import io
import json
from datetime import datetime, timezone

from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.orm import Session

from ..models import Annotation, Item, Label


def _get_annotations_with_labels(dataset_id: int, db: Session):
    """Get all items and their annotations for a dataset."""
    items = db.query(Item).filter(Item.dataset_id == dataset_id).order_by(Item.id).all()
    result = []
    for item in items:
        annotations = db.query(Annotation).filter(Annotation.item_id == item.id).all()
        ann_list = []
        for ann in annotations:
            label = db.query(Label).filter(Label.id == ann.label_id).first()
            ann_list.append(
                {
                    "label_name": label.name if label else "",
                    "annotation_type": ann.annotation_type,
                    "shape_data": json.loads(ann.shape_data) if ann.shape_data else {},
                }
            )
        result.append(
            {
                "id": item.id,
                "filename": item.filename,
                "data_type": db.query(Label).first() is not None,  # placeholder
                "annotations": ann_list,
                "metadata": json.loads(item.metadata_json) if item.metadata_json else {},
            }
        )
    return result


def export_jsonl(dataset_id: int, db: Session) -> PlainTextResponse:
    """Export dataset in JSONL format."""
    from ..models import Dataset

    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    data_type = ds.data_type if ds else "image"

    items = db.query(Item).filter(Item.dataset_id == dataset_id).order_by(Item.id).all()
    lines = []
    for item in items:
        annotations = db.query(Annotation).filter(Annotation.item_id == item.id).all()
        ann_list = []
        for ann in annotations:
            label = db.query(Label).filter(Label.id == ann.label_id).first()
            ann_list.append(
                {
                    "label": label.name if label else "",
                    "type": ann.annotation_type,
                    "shape": json.loads(ann.shape_data) if ann.shape_data else {},
                }
            )
        record = {
            "id": item.id,
            "filename": item.filename,
            "data_type": data_type,
            "annotations": ann_list,
            "metadata": json.loads(item.metadata_json) if item.metadata_json else {},
        }
        lines.append(json.dumps(record, ensure_ascii=False))

    content = "\n".join(lines) + "\n" if lines else ""
    return PlainTextResponse(
        content=content,
        media_type="application/jsonl",
        headers={"Content-Disposition": 'attachment; filename="dataset_export.jsonl"'},
    )


def export_csv(dataset_id: int, db: Session) -> PlainTextResponse:
    """Export dataset in CSV format."""
    from ..models import Dataset

    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    data_type = ds.data_type if ds else "image"

    items = db.query(Item).filter(Item.dataset_id == dataset_id).order_by(Item.id).all()
    output = io.StringIO()
    writer = csv.writer(output)

    # Header
    writer.writerow(
        [
            "item_id",
            "filename",
            "data_type",
            "label_id",
            "label_name",
            "annotation_type",
            "x",
            "y",
            "width",
            "height",
            "points",
            "text",
            "start",
            "end",
        ]
    )

    for item in items:
        annotations = db.query(Annotation).filter(Annotation.item_id == item.id).all()
        if not annotations:
            # Write row with empty annotation fields
            empty_fields = [""] * 10
            writer.writerow([item.id, item.filename, data_type] + empty_fields)
        else:
            for ann in annotations:
                label = db.query(Label).filter(Label.id == ann.label_id).first()
                shape = json.loads(ann.shape_data) if ann.shape_data else {}

                row = [
                    item.id,
                    item.filename,
                    data_type,
                    ann.label_id,
                    label.name if label else "",
                    ann.annotation_type,
                    shape.get("x", ""),
                    shape.get("y", ""),
                    shape.get("width", ""),
                    shape.get("height", ""),
                    json.dumps(shape.get("points", [])) if shape.get("points") else "",
                    shape.get("text", ""),
                    shape.get("start", ""),
                    shape.get("end", ""),
                ]
                writer.writerow(row)

    return PlainTextResponse(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="dataset_export.csv"'},
    )


def export_coco(dataset_id: int, db: Session) -> Response:
    """Export dataset in COCO format (image-only)."""
    from ..models import Dataset

    ds = db.query(Dataset).filter(Dataset.id == dataset_id).first()

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    coco = {
        "info": {
            "description": f"AnnoTool Export - {ds.name if ds else ''}",
            "version": "1.0",
            "year": datetime.now().year,
            "date_created": now,
        },
        "licenses": [],
        "images": [],
        "annotations": [],
        "categories": [],
    }

    # Build categories from labels
    labels = db.query(Label).filter(Label.dataset_id == dataset_id).order_by(Label.id).all()
    for label in labels:
        coco["categories"].append(
            {
                "id": label.id,
                "name": label.name,
                "supercategory": "object",
            }
        )

    # Build images and annotations
    items = db.query(Item).filter(Item.dataset_id == dataset_id).order_by(Item.id).all()
    annotation_id = 1
    for item in items:
        coco["images"].append(
            {
                "id": item.id,
                "file_name": item.filename,
                "date_captured": item.created_at.isoformat() if item.created_at else now,
            }
        )

        annotations = db.query(Annotation).filter(Annotation.item_id == item.id).all()
        for ann in annotations:
            shape = json.loads(ann.shape_data) if ann.shape_data else {}
            coco_ann = {
                "id": annotation_id,
                "image_id": item.id,
                "category_id": ann.label_id,
                "iscrowd": 0,
            }

            if ann.annotation_type == "bbox":
                x = shape.get("x", 0)
                y = shape.get("y", 0)
                w = shape.get("width", 0)
                h = shape.get("height", 0)
                coco_ann["bbox"] = [x, y, w, h]
                coco_ann["area"] = w * h
                coco_ann["segmentation"] = []
            elif ann.annotation_type == "polygon":
                points = shape.get("points", [])
                if points:
                    seg = []
                    for p in points:
                        seg.extend(p)
                    coco_ann["segmentation"] = [seg]
                    xs = [p[0] for p in points]
                    ys = [p[1] for p in points]
                    x_min, x_max = min(xs), max(xs)
                    y_min, y_max = min(ys), max(ys)
                    coco_ann["bbox"] = [x_min, y_min, x_max - x_min, y_max - y_min]
                    coco_ann["area"] = (x_max - x_min) * (y_max - y_min)
                else:
                    coco_ann["segmentation"] = []
                    coco_ann["bbox"] = [0, 0, 0, 0]
                    coco_ann["area"] = 0
            else:
                coco_ann["bbox"] = [0, 0, 0, 0]
                coco_ann["area"] = 0
                coco_ann["segmentation"] = []

            coco["annotations"].append(coco_ann)
            annotation_id += 1

    content = json.dumps(coco, ensure_ascii=False, indent=2)
    return Response(
        content=content,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="dataset_export.json"'},
    )
