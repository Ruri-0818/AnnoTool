export interface Dataset {
  id: number;
  name: string;
  description: string;
  data_type: 'image' | 'text';
  status: string;
  item_count: number;
  annotated_count: number;
  label_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Item {
  id: number;
  dataset_id: number;
  filename: string;
  file_size: number;
  mime_type: string;
  status: string;
  annotation_count: number;
  file_path?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Label {
  id: number;
  dataset_id: number;
  name: string;
  color: string;
  description: string;
  sort_order: number;
  annotation_count?: number;
  created_at: string;
  updated_at: string;
}

export interface BboxShapeData {
  x: number;
  y: number;
  width: number;
  height: number;
  occluded?: boolean;
  truncated?: boolean;
}

export interface PolygonShapeData {
  points: [number, number][];
  occluded?: boolean;
  truncated?: boolean;
}

export interface TextClassificationShapeData {
  text: string;
}

export interface TextSpanShapeData {
  text: string;
  spans: Array<{
    start: number;
    end: number;
    text: string;
    label_id: number;
  }>;
}

export type AnnotationType = 'bbox' | 'polygon' | 'text_classification' | 'text_span';

export interface Annotation {
  id: number;
  item_id: number;
  label_id: number;
  label_name: string;
  label_color: string;
  annotation_type: AnnotationType;
  shape_data: BboxShapeData | PolygonShapeData | TextClassificationShapeData | TextSpanShapeData;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: {
    items: T[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface ProgressData {
  dataset_id: number;
  total_items: number;
  annotated_items: number;
  pending_items: number;
  progress_percent: number;
  total_annotations: number;
  annotations_by_label: Array<{
    label_id: number;
    label_name: string;
    count: number;
  }>;
}

export interface ImportResult {
  imported_count: number;
  items: Item[];
  errors: Array<{ filename: string; message: string }>;
}

export interface BatchResult {
  created_count: number;
  annotations: Annotation[];
}
