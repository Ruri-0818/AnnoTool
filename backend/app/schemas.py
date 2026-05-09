from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

# --- Request Schemas ---


class DatasetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = ""
    data_type: Literal["image", "text"]


class LabelCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    color: str = "#3B82F6"
    description: str = ""
    sort_order: int = 0


class LabelUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=50)
    color: Optional[str] = None
    description: Optional[str] = None
    sort_order: Optional[int] = None


class AnnotationCreate(BaseModel):
    label_id: int
    annotation_type: Literal["bbox", "polygon", "point", "line", "text_classification", "text_span"]
    shape_data: dict[str, Any] = {}


class AnnotationBatchCreate(BaseModel):
    annotations: list[AnnotationCreate]


# --- Response Schemas ---


class DatasetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    data_type: str
    status: str
    created_at: datetime
    updated_at: datetime

    @property
    def item_count(self):
        return len(self.items) if hasattr(self, "items") and self.items else 0


class DatasetListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    data_type: str
    status: str
    created_at: datetime
    updated_at: datetime


class DatasetDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    data_type: str
    status: str
    item_count: int = 0
    annotated_count: int = 0
    label_count: int = 0
    created_at: datetime
    updated_at: datetime


class ImportResultItem(BaseModel):
    id: int
    filename: str
    file_size: int
    mime_type: str
    status: str


class ImportResult(BaseModel):
    imported_count: int
    items: list[ImportResultItem]
    errors: list[dict[str, str]] = []


class ItemListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dataset_id: int
    filename: str
    file_size: int
    mime_type: str
    status: str
    annotation_count: int = 0
    created_at: datetime
    updated_at: datetime


class ItemDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dataset_id: int
    filename: str
    file_path: str
    file_size: int
    mime_type: str
    status: str
    metadata: dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime


class AnnotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    item_id: int
    label_id: int
    label_name: str = ""
    label_color: str = ""
    annotation_type: str
    shape_data: dict[str, Any] = {}
    created_at: datetime
    updated_at: datetime


class LabelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dataset_id: int
    name: str
    color: str
    description: str
    sort_order: int
    annotation_count: int = 0
    created_at: datetime
    updated_at: datetime


class ProgressData(BaseModel):
    dataset_id: int
    total_items: int
    annotated_items: int
    pending_items: int
    progress_percent: float
    total_annotations: int
    annotations_by_label: list[dict[str, Any]] = []


class SuccessResponse(BaseModel):
    success: bool = True
    data: Any = None


class PaginatedResponse(BaseModel):
    success: bool = True
    data: dict[str, Any] = {}


class ErrorResponse(BaseModel):
    success: bool = False
    error: dict[str, Any]
