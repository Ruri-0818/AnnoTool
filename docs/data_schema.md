# AnnoTool — 数据库架构与数据规范

## 1. 数据库概述

AnnoTool 使用 SQLite 作为主数据库，存储所有元数据和标注结果。上传的原始文件存储在本地文件系统中，数据库中仅保存文件路径引用。

### 1.1 存储路径结构

```
data/
├── uploads/                  # 上传的原始文件
│   ├── {dataset_id}/
│   │   ├── file1.jpg
│   │   ├── file2.png
│   │   └── ...
├── annodb.sqlite             # SQLite 数据库文件
└── exports/                  # 导出文件临时存储
    └── {dataset_id}/
```

---

## 2. 表结构定义

### 2.1 datasets — 数据集表

```sql
CREATE TABLE datasets (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    description   TEXT DEFAULT '',
    data_type     TEXT NOT NULL CHECK (data_type IN ('image', 'text')),
    status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_datasets_data_type ON datasets(data_type);
CREATE INDEX idx_datasets_status ON datasets(status);
CREATE INDEX idx_datasets_created_at ON datasets(created_at DESC);
```

**字段说明：**
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTOINCREMENT | 主键 |
| name | TEXT | NOT NULL | 数据集名称 |
| description | TEXT | DEFAULT '' | 数据集描述 |
| data_type | TEXT | NOT NULL, CHECK | 数据类型：'image' 或 'text' |
| status | TEXT | NOT NULL, DEFAULT 'active' | 状态：'active' 或 'archived' |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

---

### 2.2 items — 数据样本表

```sql
CREATE TABLE items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id    INTEGER NOT NULL,
    filename      TEXT NOT NULL,
    file_path     TEXT NOT NULL,
    file_size     INTEGER DEFAULT 0,
    mime_type     TEXT DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'annotated')),
    metadata      TEXT DEFAULT '{}',  -- JSON 存储额外元数据
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
);

CREATE INDEX idx_items_dataset_id ON items(dataset_id);
CREATE INDEX idx_items_status ON items(dataset_id, status);
CREATE INDEX idx_items_created_at ON items(dataset_id, created_at);
```

**字段说明：**
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTOINCREMENT | 主键 |
| dataset_id | INTEGER | NOT NULL, FK → datasets.id | 所属数据集 |
| filename | TEXT | NOT NULL | 原始文件名 |
| file_path | TEXT | NOT NULL | 存储文件路径（相对路径） |
| file_size | INTEGER | DEFAULT 0 | 文件大小（字节） |
| mime_type | TEXT | DEFAULT '' | MIME 类型 |
| status | TEXT | NOT NULL, DEFAULT 'pending' | 标注状态 |
| metadata | TEXT | DEFAULT '{}' | JSON 格式额外信息 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

---

### 2.3 labels — 标签表

```sql
CREATE TABLE labels (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id    INTEGER NOT NULL,
    name          TEXT NOT NULL,
    color         TEXT NOT NULL DEFAULT '#3B82F6',  -- 十六进制颜色
    description   TEXT DEFAULT '',
    sort_order    INTEGER DEFAULT 0,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE,
    UNIQUE(dataset_id, name)
);

CREATE INDEX idx_labels_dataset_id ON labels(dataset_id);
```

**字段说明：**
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTOINCREMENT | 主键 |
| dataset_id | INTEGER | NOT NULL, FK → datasets.id | 所属数据集 |
| name | TEXT | NOT NULL | 标签名称 |
| color | TEXT | NOT NULL, DEFAULT '#3B82F6' | 标签颜色（hex） |
| description | TEXT | DEFAULT '' | 标签描述 |
| sort_order | INTEGER | DEFAULT 0 | 排序序号 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

**约束：** 同一数据集内标签名称唯一

---

### 2.4 annotations — 标注表

```sql
CREATE TABLE annotations (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id       INTEGER NOT NULL,
    label_id      INTEGER NOT NULL,
    annotation_type TEXT NOT NULL CHECK (annotation_type IN (
        'bbox', 'polygon', 'point', 'line',
        'text_classification', 'text_span'
    )),
    shape_data    TEXT NOT NULL DEFAULT '{}',  -- JSON 格式的标注形状数据
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
    FOREIGN KEY (label_id) REFERENCES labels(id) ON DELETE CASCADE
);

CREATE INDEX idx_annotations_item_id ON annotations(item_id);
CREATE INDEX idx_annotations_label_id ON annotations(label_id);
CREATE INDEX idx_annotations_item_label ON annotations(item_id, label_id);
```

**字段说明：**
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PK, AUTOINCREMENT | 主键 |
| item_id | INTEGER | NOT NULL, FK → items.id | 所属样本 |
| label_id | INTEGER | NOT NULL, FK → labels.id | 关联标签 |
| annotation_type | TEXT | NOT NULL, CHECK | 标注类型 |
| shape_data | TEXT | NOT NULL, DEFAULT '{}' | JSON 格式标注数据 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

---

## 3. 实体关系图

```
┌──────────────┐       ┌──────────────┐
│   datasets   │       │    labels    │
├──────────────┤       ├──────────────┤
│ id (PK)      │──┐    │ id (PK)      │
│ name         │  │    │ dataset_id   │◄──┐
│ description  │  │    │ name         │   │
│ data_type    │  │    │ color        │   │
│ status       │  │    │ description  │   │
│ created_at   │  │    │ sort_order   │   │
│ updated_at   │  │    │ created_at   │   │
└──────────────┘  │    │ updated_at   │   │
                  │    └──────────────┘   │
                  │                       │
                  │    ┌──────────────┐   │
                  │    │  annotations │   │
                  │    ├──────────────┤   │
                  │    │ id (PK)      │   │
                  │    │ item_id      │◄──┤
                  │    │ label_id     │────┘
                  │    │ annotation_type│
                  │    │ shape_data   │
                  │    │ created_at   │
                  │    │ updated_at   │
                  │    └──────────────┘
                  │
                  │    ┌──────────────┐
                  │    │    items     │
                  │    ├──────────────┤
                  └───►│ id (PK)      │
                       │ dataset_id   │──── datasets.id
                       │ filename     │
                       │ file_path    │
                       │ file_size    │
                       │ mime_type    │
                       │ status       │
                       │ metadata     │
                       │ created_at   │
                       │ updated_at   │
                       └──────────────┘
```

**关系说明：**
- datasets 1:N items（一个数据集包含多个样本）
- datasets 1:N labels（一个数据集有多个标签）
- items 1:N annotations（一个样本有多个标注）
- labels 1:N annotations（一个标签可用于多个标注）

---

## 4. Annotation JSON 格式规范

### 4.1 图像标注 — BBox（边界框）

```json
{
    "x": 100,
    "y": 50,
    "width": 200,
    "height": 150,
    "occluded": false,
    "truncated": false
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| x | number | 左上角 X 坐标（像素） |
| y | number | 左上角 Y 坐标（像素） |
| width | number | 宽度（像素） |
| height | number | 高度（像素） |
| occluded | boolean | 是否被遮挡 |
| truncated | boolean | 是否被截断 |

### 4.2 图像标注 — Polygon（多边形）

```json
{
    "points": [
        [100, 50],
        [250, 50],
        [300, 150],
        [200, 200],
        [80, 180]
    ],
    "occluded": false,
    "truncated": false
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| points | array of [x, y] | 多边形顶点坐标列表 |
| occluded | boolean | 是否被遮挡 |
| truncated | boolean | 是否被截断 |

### 4.3 文本标注 — 分类

```json
{
    "text": "整段文本内容",
    "label": "类别名称"
}
```

### 4.4 文本标注 — 文本片段

```json
{
    "text": "完整的文本内容",
    "spans": [
        {
            "start": 10,
            "end": 25,
            "text": "选中的文本片段",
            "label": "实体名称"
        }
    ]
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| text | string | 完整文本 |
| spans | array | 标注片段列表 |
| spans[].start | number | 起始字符位置（含） |
| spans[].end | number | 结束字符位置（不含） |
| spans[].text | string | 选中的文本内容 |
| spans[].label | string | 片段标签名称 |

---

## 5. 数据完整性规则

### 5.1 级联删除
- 删除数据集时，级联删除关联的所有 items、labels、annotations
- 删除样本时，级联删除关联的所有 annotations
- 删除标签时，关联的 annotations 也被删除

### 5.2 状态更新规则
- 当样本的 annotation 数量 > 0 时，status 自动更新为 'annotated'
- 当样本的所有 annotations 被删除时，status 自动更新为 'pending'

### 5.3 时间戳更新
- 更新记录时，updated_at 自动更新为当前时间

---

## 6. 导出格式规范

### 6.1 JSONL 格式

每行一个 JSON 对象，包含完整标注信息：

```jsonl
{"id": 1, "filename": "img1.jpg", "data_type": "image", "annotations": [{"label": "car", "type": "bbox", "shape": {"x": 10, "y": 20, "width": 100, "height": 50}}]}
{"id": 2, "filename": "img2.txt", "data_type": "text", "annotations": [{"label": "positive", "type": "text_classification", "shape": {"text": "这段文字表达正面情感"}}]}
```

**JSONL Schema：**
```json
{
    "id": "integer — 样本 ID",
    "filename": "string — 文件名",
    "data_type": "string — 'image' 或 'text'",
    "annotations": [
        {
            "label": "string — 标签名称",
            "type": "string — 标注类型",
            "shape": "object — 标注形状数据（见第4节）"
        }
    ],
    "metadata": "object — 样本元数据"
}
```

### 6.2 CSV 格式

适用于表格分析工具，扁平化结构：

```csv
item_id,filename,data_type,label_id,label_name,annotation_type,x,y,width,height,points,polygon_occluded,polygon_truncated,text,start,end
1,img1.jpg,image,1,car,bbox,10,20,100,50,,false,false,,,,
1,img1.jpg,image,2,person,polygon,,,,"[[100,50],[200,50],[200,200]]",true,false,,,,
2,text1.txt,text,3,positive,text_classification,,,,,,,,,这段文字表达正面情感,,
2,text1.txt,text,4,entity,text_span,,,,,,,,,重要产品,10,25
```

**CSV 列说明：**
| 列名 | 类型 | 说明 |
|------|------|------|
| item_id | integer | 样本 ID |
| filename | string | 文件名 |
| data_type | string | 数据类型 |
| label_id | integer | 标签 ID |
| label_name | string | 标签名称 |
| annotation_type | string | 标注类型 |
| x, y, width, height | number | BBox 坐标（仅 bbox 类型） |
| points | string | Polygon 点列表（JSON 字符串） |
| polygon_occluded | boolean | Polygon 遮挡标记 |
| polygon_truncated | boolean | Polygon 截断标记 |
| text | string | 文本内容（仅文本类型） |
| start, end | integer | 文本片段位置（仅 text_span） |

### 6.3 COCO 格式（图像专用）

兼容 COCO 2017 标注格式：

```json
{
    "info": {
        "description": "AnnoTool Export",
        "version": "1.0",
        "year": 2026,
        "date_created": "2026-05-09T12:00:00"
    },
    "licenses": [],
    "images": [
        {
            "id": 1,
            "file_name": "img1.jpg",
            "width": 1920,
            "height": 1080,
            "date_captured": "2026-05-09T12:00:00"
        }
    ],
    "annotations": [
        {
            "id": 1,
            "image_id": 1,
            "category_id": 1,
            "bbox": [10, 20, 100, 50],
            "area": 5000,
            "iscrowd": 0,
            "segmentation": []
        },
        {
            "id": 2,
            "image_id": 1,
            "category_id": 2,
            "bbox": [100, 50, 200, 200],
            "area": 40000,
            "iscrowd": 0,
            "segmentation": [[100, 50, 250, 50, 300, 150, 200, 200, 80, 180]]
        }
    ],
    "categories": [
        {
            "id": 1,
            "name": "car",
            "supercategory": "vehicle"
        },
        {
            "id": 2,
            "name": "person",
            "supercategory": "human"
        }
    ]
}
```

**COCO 字段说明：**
| 字段 | 说明 |
|------|------|
| images[].id | 图像 ID |
| images[].file_name | 文件名 |
| images[].width | 图像宽度（需从文件读取） |
| images[].height | 图像高度（需从文件读取） |
| annotations[].id | 标注 ID |
| annotations[].image_id | 关联图像 ID |
| annotations[].category_id | 类别 ID（映射自 label） |
| annotations[].bbox | [x, y, width, height] |
| annotations[].area | 面积（width * height） |
| annotations[].iscrowd | 是否为 crowd 标注（固定为 0） |
| annotations[].segmentation | 多边形分割坐标（polygon 格式） |
| categories[].id | 类别 ID |
| categories[].name | 类别名称 |
| categories[].supercategory | 超类别（默认为 'object'） |

---

## 7. 索引策略总结

| 索引名称 | 表 | 列 | 用途 |
|----------|-----|-----|------|
| idx_datasets_data_type | datasets | data_type | 按类型筛选数据集 |
| idx_datasets_status | datasets | status | 按状态筛选 |
| idx_datasets_created_at | datasets | created_at DESC | 按创建时间排序 |
| idx_items_dataset_id | items | dataset_id | 获取数据集样本 |
| idx_items_status | items | dataset_id, status | 按状态筛选样本 |
| idx_items_created_at | items | dataset_id, created_at | 按时间排序样本 |
| idx_labels_dataset_id | labels | dataset_id | 获取数据集标签 |
| idx_annotations_item_id | annotations | item_id | 获取样本标注 |
| idx_annotations_label_id | annotations | label_id | 按标签查询 |
| idx_annotations_item_label | annotations | item_id, label_id | 复合查询 |
