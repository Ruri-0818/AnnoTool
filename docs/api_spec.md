# AnnoTool — REST API 规格文档

## 1. API 概述

AnnoTool 提供 RESTful API，所有接口使用 JSON 格式（文件上传/下载除外），遵循标准 HTTP 语义。

### 1.1 基础信息

| 项目 | 值 |
|------|-----|
| 基础 URL | `http://localhost:8000/api/v1` |
| 数据格式 | JSON（Content-Type: application/json）|
| 字符编码 | UTF-8 |
| API 版本 | v1 |

### 1.2 通用请求头

```
Content-Type: application/json
Accept: application/json
```

### 1.3 通用响应格式

**成功响应：**
```json
{
    "success": true,
    "data": { ... }
}
```

**列表响应（带分页）：**
```json
{
    "success": true,
    "data": {
        "items": [ ... ],
        "total": 100,
        "page": 1,
        "page_size": 20,
        "total_pages": 5
    }
}
```

**错误响应：**
```json
{
    "success": false,
    "error": {
        "code": "NOT_FOUND",
        "message": "资源不存在",
        "details": null
    }
}
```

### 1.4 分页参数

所有列表接口支持以下查询参数：

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| page | integer | 1 | 页码（从 1 开始）|
| page_size | integer | 20 | 每页条数（最大 100）|

### 1.5 错误码

| HTTP 状态码 | 错误码 | 说明 |
|-------------|--------|------|
| 400 | BAD_REQUEST | 请求参数错误 |
| 404 | NOT_FOUND | 资源不存在 |
| 409 | CONFLICT | 资源冲突（如重复名称）|
| 413 | PAYLOAD_TOO_LARGE | 文件过大 |
| 422 | VALIDATION_ERROR | 数据验证失败 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

## 2. 健康检查

### GET /health

检查服务是否正常运行。

**响应：**
```json
{
    "status": "healthy",
    "version": "0.1.0",
    "timestamp": "2026-05-09T12:00:00Z"
}
```

---

## 3. 数据集接口

### 3.1 创建数据集

**POST /datasets**

创建一个新的数据集。

**请求体：**
```json
{
    "name": "我的图像数据集",
    "description": "用于目标检测的图像数据集",
    "data_type": "image"
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 是 | 数据集名称（1-100 字符）|
| description | string | 否 | 描述（默认空字符串）|
| data_type | string | 是 | 数据类型：'image' 或 'text' |

**成功响应（201 Created）：**
```json
{
    "success": true,
    "data": {
        "id": 1,
        "name": "我的图像数据集",
        "description": "用于目标检测的图像数据集",
        "data_type": "image",
        "status": "active",
        "item_count": 0,
        "annotated_count": 0,
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

**错误响应（422）：**
```json
{
    "success": false,
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "数据验证失败",
        "details": [
            {"field": "name", "message": "字段必填"},
            {"field": "data_type", "message": "必须是 'image' 或 'text'"}
        ]
    }
}
```

---

### 3.2 获取数据集列表

**GET /datasets**

获取所有数据集的列表。

**查询参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| page | integer | 页码（默认 1）|
| page_size | integer | 每页条数（默认 20）|
| data_type | string | 按类型筛选：'image' 或 'text'|
| status | string | 按状态筛选：'active' 或 'archived'|

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "items": [
            {
                "id": 1,
                "name": "我的图像数据集",
                "description": "用于目标检测",
                "data_type": "image",
                "status": "active",
                "item_count": 120,
                "annotated_count": 45,
                "created_at": "2026-05-09T12:00:00",
                "updated_at": "2026-05-09T12:00:00"
            }
        ],
        "total": 1,
        "page": 1,
        "page_size": 20,
        "total_pages": 1
    }
}
```

---

### 3.3 获取数据集详情

**GET /datasets/{dataset_id}**

获取指定数据集的详细信息。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "id": 1,
        "name": "我的图像数据集",
        "description": "用于目标检测的图像数据集",
        "data_type": "image",
        "status": "active",
        "item_count": 120,
        "annotated_count": 45,
        "label_count": 5,
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

**错误响应（404）：**
```json
{
    "success": false,
    "error": {
        "code": "NOT_FOUND",
        "message": "数据集不存在",
        "details": null
    }
}
```

---

## 4. 数据导入接口

### 4.1 上传文件到数据集

**POST /datasets/{dataset_id}/import**

上传一个或多个文件到指定数据集。

**请求格式：** `multipart/form-data`

**请求字段：**
| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| files | file[] | 是 | 一个或多个文件（支持多文件上传）|

**支持的文件类型：**
- 图像类型：`.jpg`, `.jpeg`, `.png`, `.gif`, `.bmp`, `.webp`
- 文本类型：`.txt`, `.json`, `.csv`

**请求示例（cURL）：**
```bash
curl -X POST http://localhost:8000/api/v1/datasets/1/import \
  -F "files=@image1.jpg" \
  -F "files=@image2.png"
```

**成功响应（201 Created）：**
```json
{
    "success": true,
    "data": {
        "imported_count": 2,
        "items": [
            {
                "id": 1,
                "filename": "image1.jpg",
                "file_size": 1024000,
                "mime_type": "image/jpeg",
                "status": "pending"
            },
            {
                "id": 2,
                "filename": "image2.png",
                "file_size": 2048000,
                "mime_type": "image/png",
                "status": "pending"
            }
        ],
        "errors": []
    }
}
```

**错误响应（413）：**
```json
{
    "success": false,
    "error": {
        "code": "PAYLOAD_TOO_LARGE",
        "message": "文件大小超过限制（最大 50MB）",
        "details": null
    }
}
```

**错误响应（422）：**
```json
{
    "success": false,
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "不支持的文件类型",
        "details": [
            {"filename": "document.pdf", "message": "不支持的文件格式"}
        ]
    }
}
```

---

## 5. 样本接口

### 5.1 获取数据集样本列表

**GET /datasets/{dataset_id}/items**

获取指定数据集中的所有样本。

**查询参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| page | integer | 页码（默认 1）|
| page_size | integer | 每页条数（默认 20）|
| status | string | 按状态筛选：'pending' 或 'annotated'|

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "items": [
            {
                "id": 1,
                "dataset_id": 1,
                "filename": "image1.jpg",
                "file_size": 1024000,
                "mime_type": "image/jpeg",
                "status": "annotated",
                "annotation_count": 3,
                "created_at": "2026-05-09T12:00:00",
                "updated_at": "2026-05-09T12:00:00"
            }
        ],
        "total": 120,
        "page": 1,
        "page_size": 20,
        "total_pages": 6
    }
}
```

---

### 5.2 获取单个样本详情

**GET /items/{item_id}**

获取指定样本的详细信息。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| item_id | integer | 样本 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "id": 1,
        "dataset_id": 1,
        "filename": "image1.jpg",
        "file_path": "uploads/1/image1.jpg",
        "file_size": 1024000,
        "mime_type": "image/jpeg",
        "status": "annotated",
        "metadata": {},
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

---

### 5.3 获取样本文件

**GET /items/{item_id}/file**

下载或预览样本的原始文件。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| item_id | integer | 样本 ID |

**成功响应（200 OK）：**
- Content-Type: 根据文件 MIME 类型自动设置
- Content-Disposition: inline（浏览器直接显示）
- 直接返回文件二进制数据

**错误响应（404）：**
```json
{
    "success": false,
    "error": {
        "code": "NOT_FOUND",
        "message": "文件不存在",
        "details": null
    }
}
```

---

## 6. 标注接口

### 6.1 获取样本标注列表

**GET /items/{item_id}/annotations**

获取指定样本的所有标注。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| item_id | integer | 样本 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "item_id": 1,
            "label_id": 1,
            "label_name": "car",
            "label_color": "#3B82F6",
            "annotation_type": "bbox",
            "shape_data": {
                "x": 100,
                "y": 50,
                "width": 200,
                "height": 150,
                "occluded": false,
                "truncated": false
            },
            "created_at": "2026-05-09T12:00:00",
            "updated_at": "2026-05-09T12:00:00"
        },
        {
            "id": 2,
            "item_id": 1,
            "label_id": 2,
            "label_name": "person",
            "label_color": "#EF4444",
            "annotation_type": "polygon",
            "shape_data": {
                "points": [[100, 50], [250, 50], [300, 150], [200, 200], [80, 180]],
                "occluded": false,
                "truncated": false
            },
            "created_at": "2026-05-09T12:00:00",
            "updated_at": "2026-05-09T12:00:00"
        }
    ]
}
```

---

### 6.2 创建标注

**POST /items/{item_id}/annotations**

为指定样本创建一个标注。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| item_id | integer | 样本 ID |

**请求体：**
```json
{
    "label_id": 1,
    "annotation_type": "bbox",
    "shape_data": {
        "x": 100,
        "y": 50,
        "width": 200,
        "height": 150,
        "occluded": false,
        "truncated": false
    }
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| label_id | integer | 是 | 标签 ID |
| annotation_type | string | 是 | 标注类型（见下表）|
| shape_data | object | 是 | 标注形状数据（JSON）|

**支持的 annotation_type 值：**
| 值 | 适用场景 | shape_data 格式 |
|-----|---------|-----------------|
| bbox | 图像边界框 | `{x, y, width, height, occluded, truncated}` |
| polygon | 图像多边形 | `{points: [[x,y], ...], occluded, truncated}` |
| text_classification | 文本分类 | `{text}` |
| text_span | 文本片段 | `{text, spans: [{start, end, text, label}]}` |

**成功响应（201 Created）：**
```json
{
    "success": true,
    "data": {
        "id": 3,
        "item_id": 1,
        "label_id": 1,
        "label_name": "car",
        "label_color": "#3B82F6",
        "annotation_type": "bbox",
        "shape_data": {
            "x": 100,
            "y": 50,
            "width": 200,
            "height": 150,
            "occluded": false,
            "truncated": false
        },
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

**错误响应（422）：**
```json
{
    "success": false,
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "标注数据验证失败",
        "details": [
            {"field": "shape_data.x", "message": "必须是数字"},
            {"field": "label_id", "message": "标签不存在"}
        ]
    }
}
```

---

### 6.3 批量创建标注

**POST /items/{item_id}/annotations/batch**

一次性为样本创建多个标注（用于自动保存优化）。

**请求体：**
```json
{
    "annotations": [
        {
            "label_id": 1,
            "annotation_type": "bbox",
            "shape_data": {"x": 10, "y": 20, "width": 100, "height": 50, "occluded": false, "truncated": false}
        },
        {
            "label_id": 2,
            "annotation_type": "polygon",
            "shape_data": {"points": [[100, 50], [250, 50], [300, 150]], "occluded": false, "truncated": false}
        }
    ]
}
```

**成功响应（201 Created）：**
```json
{
    "success": true,
    "data": {
        "created_count": 2,
        "annotations": [ ... ]
    }
}
```

---

### 6.4 删除标注

**DELETE /annotations/{annotation_id}**

删除指定的标注。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| annotation_id | integer | 标注 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "deleted": true,
        "id": 3
    }
}
```

**错误响应（404）：**
```json
{
    "success": false,
    "error": {
        "code": "NOT_FOUND",
        "message": "标注不存在",
        "details": null
    }
}
```

---

## 7. 标签接口

### 7.1 获取数据集标签列表

**GET /datasets/{dataset_id}/labels**

获取指定数据集的所有标签。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "dataset_id": 1,
            "name": "car",
            "color": "#3B82F6",
            "description": "车辆目标",
            "sort_order": 0,
            "annotation_count": 25,
            "created_at": "2026-05-09T12:00:00",
            "updated_at": "2026-05-09T12:00:00"
        },
        {
            "id": 2,
            "dataset_id": 1,
            "name": "person",
            "color": "#EF4444",
            "description": "人物目标",
            "sort_order": 1,
            "annotation_count": 18,
            "created_at": "2026-05-09T12:00:00",
            "updated_at": "2026-05-09T12:00:00"
        }
    ]
}
```

---

### 7.2 创建标签

**POST /datasets/{dataset_id}/labels**

为指定数据集创建一个标签。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |

**请求体：**
```json
{
    "name": "car",
    "color": "#3B82F6",
    "description": "车辆目标"
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 是 | 标签名称（1-50 字符，同一数据集内唯一）|
| color | string | 否 | 颜色（hex 格式，默认 #3B82F6）|
| description | string | 否 | 描述（默认空字符串）|
| sort_order | integer | 否 | 排序序号（默认 0）|

**成功响应（201 Created）：**
```json
{
    "success": true,
    "data": {
        "id": 3,
        "dataset_id": 1,
        "name": "car",
        "color": "#3B82F6",
        "description": "车辆目标",
        "sort_order": 0,
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

**错误响应（409）：**
```json
{
    "success": false,
    "error": {
        "code": "CONFLICT",
        "message": "标签名称已存在",
        "details": null
    }
}
```

---

### 7.3 更新标签

**PUT /datasets/{dataset_id}/labels/{label_id}**

更新指定标签的信息。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |
| label_id | integer | 标签 ID |

**请求体：**
```json
{
    "name": "车辆",
    "color": "#2563EB",
    "description": "所有类型的车辆",
    "sort_order": 2
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | 否 | 标签名称 |
| color | string | 否 | 颜色（hex 格式）|
| description | string | 否 | 描述 |
| sort_order | integer | 否 | 排序序号 |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "id": 3,
        "dataset_id": 1,
        "name": "车辆",
        "color": "#2563EB",
        "description": "所有类型的车辆",
        "sort_order": 2,
        "annotation_count": 25,
        "created_at": "2026-05-09T12:00:00",
        "updated_at": "2026-05-09T12:00:00"
    }
}
```

---

### 7.4 删除标签

**DELETE /datasets/{dataset_id}/labels/{label_id}**

删除指定标签（关联的标注也会被删除）。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |
| label_id | integer | 标签 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "deleted": true,
        "id": 3,
        "deleted_annotations_count": 25
    }
}
```

---

## 8. 进度与导出接口

### 8.1 获取数据集标注进度

**GET /datasets/{dataset_id}/progress**

获取数据集的标注进度统计。

**路径参数：**
| 参数 | 类型 | 说明 |
|------|------|------|
| dataset_id | integer | 数据集 ID |

**成功响应（200 OK）：**
```json
{
    "success": true,
    "data": {
        "dataset_id": 1,
        "total_items": 120,
        "annotated_items": 45,
        "pending_items": 75,
        "progress_percent": 37.5,
        "total_annotations": 156,
        "annotations_by_label": [
            {"label_id": 1, "label_name": "car", "count": 68},
            {"label_id": 2, "label_name": "person", "count": 52},
            {"label_id": 3, "label_name": "road", "count": 36}
        ]
    }
}
```

---

### 8.2 导出数据集

**GET /datasets/{dataset_id}/export**

导出数据集的标注数据。

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| format | string | 是 | 导出格式：'jsonl', 'csv', 'coco'|

**成功响应（200 OK）：**
- Content-Type: 根据格式不同
  - `application/jsonl`（JSONL 格式）
  - `text/csv`（CSV 格式）
  - `application/json`（COCO 格式）
- Content-Disposition: `attachment; filename="dataset_export.{ext}"`

**JSONL 格式示例：**
```jsonl
{"id": 1, "filename": "img1.jpg", "data_type": "image", "annotations": [{"label": "car", "type": "bbox", "shape": {"x": 10, "y": 20, "width": 100, "height": 50}}]}
{"id": 2, "filename": "text1.txt", "data_type": "text", "annotations": [{"label": "positive", "type": "text_classification", "shape": {"text": "这段文字表达正面情感"}}]}
```

**CSV 格式示例：**
```csv
item_id,filename,data_type,label_id,label_name,annotation_type,x,y,width,height
1,img1.jpg,image,1,car,bbox,10,20,100,50
2,text1.txt,text,3,positive,text_classification,,,,
```

**COCO 格式示例：**
```json
{
    "info": {"description": "AnnoTool Export", "version": "1.0"},
    "images": [{"id": 1, "file_name": "img1.jpg", "width": 1920, "height": 1080}],
    "annotations": [{"id": 1, "image_id": 1, "category_id": 1, "bbox": [10, 20, 100, 50], "area": 5000}],
    "categories": [{"id": 1, "name": "car", "supercategory": "object"}]
}
```

**错误响应（422）：**
```json
{
    "success": false,
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "不支持的导出格式",
        "details": [
            {"field": "format", "message": "必须是 'jsonl', 'csv', 或 'coco'"}
        ]
    }
}
```

---

## 9. 接口总览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 健康检查 |
| POST | `/datasets` | 创建数据集 |
| GET | `/datasets` | 获取数据集列表 |
| GET | `/datasets/{id}` | 获取数据集详情 |
| POST | `/datasets/{id}/import` | 上传文件到数据集 |
| GET | `/datasets/{id}/items` | 获取数据集样本列表 |
| GET | `/items/{id}` | 获取样本详情 |
| GET | `/items/{id}/file` | 获取样本文件 |
| GET | `/items/{id}/annotations` | 获取样本标注列表 |
| POST | `/items/{id}/annotations` | 创建标注 |
| POST | `/items/{id}/annotations/batch` | 批量创建标注 |
| DELETE | `/annotations/{id}` | 删除标注 |
| GET | `/datasets/{id}/labels` | 获取数据集标签列表 |
| POST | `/datasets/{id}/labels` | 创建标签 |
| PUT | `/datasets/{id}/labels/{label_id}` | 更新标签 |
| DELETE | `/datasets/{id}/labels/{label_id}` | 删除标签 |
| GET | `/datasets/{id}/progress` | 获取标注进度 |
| GET | `/datasets/{id}/export` | 导出标注数据 |

---

## 10. 实现建议

### 10.1 FastAPI 路由组织

```
app/
├── main.py              # FastAPI 应用入口
├── routers/
│   ├── health.py        # 健康检查
│   ├── datasets.py      # 数据集相关接口
│   ├── items.py         # 样本相关接口
│   ├── annotations.py   # 标注相关接口
│   ├── labels.py        # 标签相关接口
│   └── export.py        # 导出接口
├── models/
│   ├── dataset.py       # Dataset SQLAlchemy 模型
│   ├── item.py          # Item SQLAlchemy 模型
│   ├── label.py         # Label SQLAlchemy 模型
│   └── annotation.py    # Annotation SQLAlchemy 模型
├── schemas/
│   ├── dataset.py       # Dataset Pydantic 模型
│   ├── item.py          # Item Pydantic 模型
│   ├── label.py         # Label Pydantic 模型
│   ├── annotation.py    # Annotation Pydantic 模型
│   └── common.py        # 通用响应模型
├── services/
│   ├── dataset_service.py
│   ├── item_service.py
│   ├── annotation_service.py
│   └── export_service.py
└── utils/
    ├── file_utils.py    # 文件操作工具
    └── pagination.py    # 分页工具
```

### 10.2 自动保存实现

前端在标注操作后通过 `POST /items/{id}/annotations/batch` 接口批量同步标注数据：
- 使用防抖（500ms）避免频繁请求
- 保留本地状态和远程状态的同步
- 在 beforeunload 时强制保存

### 10.3 文件存储

使用本地文件系统存储上传文件，路径格式：
```
data/uploads/{dataset_id}/{uuid}_{original_filename}
```

使用 UUID 前缀避免文件名冲突。
