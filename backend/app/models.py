import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Index, Integer, Text
from sqlalchemy.orm import relationship

from .database import Base


def _utcnow():
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(Text, nullable=False)
    description = Column(Text, default="")
    data_type = Column(Text, nullable=False)  # 'image' or 'text'
    status = Column(Text, nullable=False, default="active")  # 'active' or 'archived'
    created_at = Column(DateTime, nullable=False, default=_utcnow)
    updated_at = Column(DateTime, nullable=False, default=_utcnow, onupdate=_utcnow)

    items = relationship("Item", back_populates="dataset", cascade="all, delete-orphan")
    labels = relationship("Label", back_populates="dataset", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_datasets_data_type", "data_type"),
        Index("idx_datasets_status", "status"),
        Index("idx_datasets_created_at", "created_at"),
    )


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    filename = Column(Text, nullable=False)
    file_path = Column(Text, nullable=False)
    file_size = Column(Integer, default=0)
    mime_type = Column(Text, default="")
    status = Column(Text, nullable=False, default="pending")  # 'pending' or 'annotated'
    metadata_json = Column("metadata", Text, default="{}")
    created_at = Column(DateTime, nullable=False, default=_utcnow)
    updated_at = Column(DateTime, nullable=False, default=_utcnow, onupdate=_utcnow)

    dataset = relationship("Dataset", back_populates="items")
    annotations = relationship("Annotation", back_populates="item", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_items_dataset_id", "dataset_id"),
        Index("idx_items_status", "dataset_id", "status"),
        Index("idx_items_created_at", "dataset_id", "created_at"),
    )


class Label(Base):
    __tablename__ = "labels"

    id = Column(Integer, primary_key=True, autoincrement=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    name = Column(Text, nullable=False)
    color = Column(Text, nullable=False, default="#3B82F6")
    description = Column(Text, default="")
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, nullable=False, default=_utcnow)
    updated_at = Column(DateTime, nullable=False, default=_utcnow, onupdate=_utcnow)

    dataset = relationship("Dataset", back_populates="labels")
    annotations = relationship("Annotation", back_populates="label", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_labels_dataset_id", "dataset_id"),
    )


class Annotation(Base):
    __tablename__ = "annotations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    label_id = Column(Integer, ForeignKey("labels.id", ondelete="CASCADE"), nullable=False)
    annotation_type = Column(Text, nullable=False)
    shape_data = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, nullable=False, default=_utcnow)
    updated_at = Column(DateTime, nullable=False, default=_utcnow, onupdate=_utcnow)

    item = relationship("Item", back_populates="annotations")
    label = relationship("Label", back_populates="annotations")

    __table_args__ = (
        Index("idx_annotations_item_id", "item_id"),
        Index("idx_annotations_label_id", "label_id"),
        Index("idx_annotations_item_label", "item_id", "label_id"),
    )
