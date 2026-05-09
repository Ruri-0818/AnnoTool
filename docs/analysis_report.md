# 旧版标注平台项目分析报告

> 分析对象：/root/hermes_ws/my_work (robot-ap-demo-ui + robot-ap-demo-admin)
> 分析日期：2026-05-09

---

## 一、前端架构分析

### 1.1 技术栈
- **框架**: Vue 3 + TypeScript (Composition API, `<script setup>`)
- **构建工具**: Vite
- **UI 库**: Element Plus
- **画布引擎**: Konva.js (vue-konva) — 用于图像标注画布渲染
- **状态管理**: Pinia / Vuex (继承自 RuoYi Vue3 模板)
- **路由**: Vue Router 4
- **HTTP 请求**: Axios (通过封装的 request 工具)

### 1.2 前端目录结构
```
src/
├── api/                    # API 接口层
│   ├── dataset/datasets.js     # 数据集 CRUD
│   ├── label/label.js          # 标签管理
│   ├── tasks/tasks.js          # 标注任务（核心）
│   ├── subsets/subsets.js      # 子集管理
│   ├── dataitem/dataitem.js    # 数据项管理
│   ├── lable/lable.js          # 标签（旧版拼写）
│   ├── workhours/workhours.js  # 工时统计
│   ├── annoefficiency/         # 标注效率统计
│   ├── device/device.js        # 设备管理
│   ├── deviceType/             # 设备类型管理
│   └── system/                 # RuoYi 系统管理
├── components/
│   ├── PolygonAnnotator.vue    # 核心标注组件（1378行）
│   ├── ImageUpload/            # 图片上传
│   ├── Crontab/                # 定时任务
│   └── ...（RuoYi 通用组件）
├── views/
│   ├── data-mark/              # 图片标注页面（核心）
│   │   ├── data-mark.vue       # 标注主页面
│   │   ├── types.ts            # 标注数据类型定义
│   │   └── components/
│   │       ├── AnnotationInfo.vue      # 标注信息面板
│   │       └── QualityCheckDialog.vue  # 质检对话框
│   ├── dataset-video-mark/     # 视频标注页面
│   ├── ts-video-mark/          # 时间戳视频标注
│   ├── dataset/datasets/       # 数据集管理
│   ├── label/label/            # 标签管理
│   ├── subsets/subsets/        # 子集管理
│   ├── dataitem/dataitem/      # 数据项管理
│   ├── tasks/tasks/            # 任务列表管理
│   ├── orders/orders/          # 订单管理（公司业务）
│   ├── customers/              # 客户管理（公司业务）
│   ├── device/device/          # 设备管理（公司业务）
│   ├── workhours/              # 工时统计（公司业务）
│   ├── annoefficiency/         # 标注效率统计
│   └── system/                 # RuoYi 系统管理
├── router/index.js             # 路由配置
└── conf/ts_2d_task_conf/
    └── anno_type.json          # 2D标注类别配置（数百个类别）
```

### 1.3 核心组件分析

#### PolygonAnnotator.vue（核心标注组件，1378行）
这是整个前端最核心的组件，实现了基于 Konva.js 的 2D 标注画布：

**支持的标注模式**：
- `polygon` — 多边形标注（点击逐点绘制，首尾闭合）
- `rectangle` — 矩形标注（拖拽绘制，存储为4个顶点）
- `line` — 线段标注（两点连线）
- `polyline` — 折线标注（多点连线，回车完成）

**核心功能**：
- 图片自适应缩放（ResizeObserver 监听容器大小）
- Alt + 滚轮缩放画布
- Alt 按住拖拽画布
- 多边形顶点拖拽编辑
- 矩形顶点联动编辑（保持矩形特性）
- 在多边形边上添加新顶点（距离 < 5px 触发）
- 右键菜单选择标注类别
- Delete/Backspace 删除选中标注
- ESC 取消绘制/取消选中
- 10种预定义颜色循环分配

**数据流转**：
- Props 接收 `initialAnnotations: Shape[]`
- 内部维护 `polygons: AnnotationShape[]`（Konva 坐标格式）
- `saveAnnotations()` 将内部格式转换回 `Shape[]` 并通过 splice 更新父组件数据
- 标注结果格式：`{points: [number, number][], name, category, description, type, occluded, truncated}`

#### AnnotationInfo.vue（标注信息面板，701行）
右侧信息面板，负责：
- 显示标注统计（总数、顶点数、平均顶点）
- 标注列表（可选中、可删除）
- 每个标注的类别选择（下拉选择，支持分组）
- 遮挡(occluded)、截断(truncated)开关
- 点位坐标显示
- 保存、导出（JSON下载）、质检记录查看
- 任务完成提交
- 质检结果提交

#### data-mark.vue（标注主页面，247行）
标注工作台的主页面：
- 左侧：图片列表（缩略图 + 标注数显示）
- 中间：AnnotationInfo 组件（包含 PolygonAnnotator）
- 切换图片时检测未保存修改并提示
- 通过路由参数 `tableId` 获取任务样本数据

---

## 二、后端架构分析

### 2.1 技术栈
- **框架**: Spring Boot (基于 RuoYi-Vue3 框架)
- **ORM**: MyBatis (XML Mapper 配置)
- **数据库**: MySQL
- **安全**: Spring Security + JWT (RuoYi 内置)
- **构建**: Maven 多模块

### 2.2 后端模块结构
```
robot-ap-demo-admin/
├── ruoyi-admin/            # 主模块（业务代码）
│   └── src/main/java/com/ruoyi/
│       ├── demo/           # 数据采集相关
│       │   ├── ndataset/   # NDataset 数据集管理
│       │   ├── device/     # 设备管理
│       │   ├── devicetype/ # 设备类型管理
│       │   └── collecttask/ # 采集任务管理
│       ├── modules/        # 标注核心模块
│       │   ├── dataset/    # TDatasets, TDatasetScene
│       │   ├── subsets/    # TSubsets 子集管理
│       │   ├── dataitem/   # TDataItems 数据项
│       │   ├── label/      # Label 标签管理
│       │   ├── task/       # Tasks, TaskSample（核心）
│       │   ├── orders/     # Orders 订单管理
│       │   ├── customer/   # Customers 客户管理
│       │   ├── workhours/  # TWorkHours 工时
│       │   ├── annoefficiency/ # 标注效率统计
│       │   └── qcefficiency/   # QC 效率统计
│       ├── system/         # RuoYi 系统模块
│       └── web/            # Web 控制器（系统管理）
├── ruoyi-common/           # 公共模块
├── ruoyi-framework/        # 框架配置
├── ruoyi-system/           # 系统管理
└── ruoyi-generator/        # 代码生成器
```

### 2.3 API 端点梳理

#### 核心标注 API（/tasks/tasks）
| 方法 | 路径 | 功能 |
|------|------|------|
| GET | `/tasks/tasks/list/{routeName}` | 查询任务列表（按路由名过滤） |
| GET | `/tasks/tasks/{id}` | 获取任务详情 |
| POST | `/tasks/tasks` | 新增任务 |
| PUT | `/tasks/tasks` | 修改任务 |
| DELETE | `/tasks/tasks/{ids}` | 删除任务 |
| GET | `/tasks/tasks/sample/{id}` | 获取任务下所有样本 |
| POST | `/tasks/tasks/sample` | 保存样本标注结果 |
| GET | `/tasks/tasks/claim/{id}` | 认领任务 |
| GET | `/tasks/tasks/finish/{ids}` | 完成任务 |
| GET | `/tasks/tasks/qc-claim/{id}` | 认领质检任务 |
| POST | `/tasks/tasks/pqcSet` | 质检结果提交 |
| DELETE | `/tasks/tasks/revoke/{orderCode}` | 订单取消下发 |
| GET | `/tasks/tasks/recycle/{ids}` | 任务回收 |
| GET | `/tasks/tasks/downloadJsonResult/{id}` | 下载单个标注JSON |
| POST | `/tasks/tasks/batchDownloadJsonResult` | 批量下载标注JSON |
| POST | `/tasks/tasks/batchDownloadAllJsonResult` | 按条件批量下载 |
| POST | `/tasks/tasks/transfer` | 转派任务 |
| GET | `/tasks/tasks/getPqcRecord/{taskId}` | 获取质检记录 |

#### 样本 API（/tasks/sample）
| 方法 | 路径 | 功能 |
|------|------|------|
| GET | `/tasks/sample/{id}` | 获取单条样本数据 |

#### 数据集 API（/dataset/datasets）
标准 CRUD：list, get, add, update, delete

#### 标签 API（/label/label）
标准 CRUD：list, get, add, update, delete

#### 子集 API（/subsets/subsets）
标准 CRUD

#### 数据项 API（/dataitem/dataitem）
标准 CRUD

---

## 三、数据模型分析

### 3.1 核心业务表

#### t_tasks（标注任务表）
```
id              VARCHAR   任务唯一标识
task_code       VARCHAR   任务编号
order_id        VARCHAR   关联订单ID
remark          VARCHAR   备注
task_type       VARCHAR   任务类型（2d_mark/object_tracking等）
assigned_user   BIGINT    分配的标注员ID
total_samples   BIGINT    总样本数
completed_samples BIGINT  已完成样本数
status          VARCHAR   状态（pending/processing/finished/ok/reject/qc-processing）
pqc_status      VARCHAR   质检状态
estimated_hours DECIMAL   预估工时
qc_user         BIGINT    质检员ID
work_start_time DATETIME  作业开始时间
```

#### t_task_samples（任务样本表）
```
id                BIGINT   样本ID
task_id           BIGINT   关联任务ID
sample_index      INT      样本索引号
source_data_url   VARCHAR  原始数据URL
thumbnail_url     VARCHAR  缩略图URL
status            VARCHAR  样本状态
annotator_id      BIGINT   标注员ID
annotation_result TEXT     标注结果（JSON字符串）
meta_data         TEXT     元数据
data_item_id      VARCHAR  关联数据项ID
duration          DECIMAL  视频长度(秒)
```

#### t_orders（订单表）
```
id                  VARCHAR   订单ID
order_code          VARCHAR   订单编码
title               VARCHAR   订单标题
description         VARCHAR   描述
customer            VARCHAR   客户
robot_model_id      VARCHAR   模型ID
data_type           VARCHAR   数据类型
annotation_type     VARCHAR   标注类型
data_upload_path    VARCHAR   数据上传路径
status              VARCHAR   订单状态
priority_level      VARCHAR   优先级
deadline            DATE      截止日期
annotation_config   VARCHAR   标注配置参数
total_samples       BIGINT    总样本数
allocatable_samples BIGINT    可分配样本数
completed_samples   BIGINT    已完成样本数
dataset_id          VARCHAR   关联数据集ID
sub_dataset_id      VARCHAR   关联子集ID
```

#### t_customers（客户表）
```
id            VARCHAR   客户ID
username      VARCHAR   关联账号
email         VARCHAR   邮件地址
phone         VARCHAR   联系电话
company_name  VARCHAR   公司名称
```

#### n_dataset（数据集表 - 旧版）
```
id          BIGINT   ID
name_en     VARCHAR  英文名称
name_zh     VARCHAR  中文名称
source      VARCHAR  来源
type        VARCHAR  类型
num_size    BIGINT   数据数量
data_size   VARCHAR  数据大小(GB)
mark        VARCHAR  备注
creator     VARCHAR  创建者
status      VARCHAR  状态
```

#### t_datasets（数据集表 - 新版）
```
id          BIGINT   主键
name        VARCHAR  数据集名称
description VARCHAR  描述
customer    VARCHAR  客户标识
label_version VARCHAR 标签版本
```

#### t_subsets（子集表）
```
id          BIGINT   主键
dataset_id  BIGINT   所属数据集ID
name        VARCHAR  名称
description VARCHAR  描述
data_type   VARCHAR  数据类型
```

#### t_data_items（数据项表）
```
id            BIGINT   主键
subset_id     BIGINT   所属子集ID
mate_filepath VARCHAR  元文件地址
metadata      TEXT     元数据
type          VARCHAR  数据类型
annotations   TEXT     标注结果
duration      DECIMAL  总长度
```

#### t_label（标签表）
```
id          BIGINT   主键
name        VARCHAR  标签名称
description VARCHAR  描述
example     VARCHAR  示例
color       VARCHAR  颜色
dataset_id  VARCHAR  所属数据集ID
```

#### t_collect_task（采集任务表）
```
id                  BIGINT   ID
task_name           VARCHAR  任务名称
purpose             VARCHAR  任务用途
scene               VARCHAR  场景
core_ability        VARCHAR  核心能力
item                VARCHAR  目标物体
collection_progress VARCHAR  采集进度
review_progress     VARCHAR  审核进度
status              VARCHAR  任务状态
```

#### t_device（设备表）
```
id        BIGINT   ID
code      VARCHAR  设备编号
name      VARCHAR  设备名称
sn        VARCHAR  序列号
type      VARCHAR  设备类型
ip        VARCHAR  IP地址
last_time DATETIME 上次在线时间
```

### 3.2 标注数据结构（Shape 格式）

```typescript
interface Shape {
  points: [number, number][];  // 坐标点数组，格式 [[x1,y1], [x2,y2], ...]
  category: string;             // 标注类别（如 "furniture_and_home_goods.food.pocky_matcha_flavor"）
  occluded: 1 | 0;              // 是否被遮挡（0=否，1=是）
  truncated: 1 | 0;             // 是否被截断（0=否，1=是）
}

// 完整存储格式（AnnotationInfo 面板使用）
interface AnnotationShape {
  points: [number, number][];
  name: string;                 // 类别显示名称
  category: string;             // 类别编码
  description: string;          // 描述
  type: 'polygon' | 'rectangle' | 'line' | 'polyline';  // 形状类型
  color?: { stroke, fill, pointFill, pointStroke };       // 颜色
  occluded: 1 | 0;
  truncated: 1 | 0;
}
```

**标注结果存储**：`annotation_result` 字段以 JSON 字符串存储 `Shape[]` 数组。

---

## 四、标注流程分析

### 4.1 完整标注 UX 流程

```
1. 管理员创建订单(Orders)
   ↓ 关联客户、数据集、子集、标注类型、配置参数
   ↓
2. 系统自动拆分为任务(Tasks)
   ↓ 每个任务分配 samples
   ↓
3. 标注员浏览任务列表
   ↓ 可按不同维度筛选（全部任务/我的任务/待认领等）
   ↓ 点击"认领"获取任务
   ↓
4. 进入标注工作台(data-mark.vue)
   ↓ 左侧显示图片列表（按 task_id 查询 t_task_samples）
   ↓ 中间显示标注画布（PolygonAnnotator）
   ↓ 右侧显示标注信息面板（AnnotationInfo）
   ↓
5. 标注员选择图片 → 加载到画布
   ↓
6. 选择标注模式（多边形/矩形/线段/折线）
   ↓
7. 在画布上绘制标注
   ↓ 多边形：逐点点击，首尾闭合
   ↓ 矩形：拖拽绘制
   ↓ 线段：两点连线
   ↓ 折线：多点连线，回车完成
   ↓
8. 为每个标注选择类别
   ↓ 从预定义类别列表选择（anno_type.json，数百个类别）
   ↓ 类别按 supercategory 分组显示
   ↓
9. 设置遮挡/截断属性
   ↓
10. 保存标注结果
    ↓ 前端将 Shape[] 序列化为 JSON
    ↓ POST /tasks/tasks/sample
    ↓ 后端更新 t_task_samples.annotation_result
    ↓
11. 标注完成后点击"完成"
    ↓ 调用 /tasks/tasks/finish/{id}
    ↓ 任务状态变为 finished
    ↓
12. 质检员认领质检任务
    ↓ /tasks/tasks/qc-claim/{id}
    ↓
13. 质检员查看标注结果
    ↓ 进入 data-mark.vue（isPreview=true 模式）
    ↓ 只读查看标注
    ↓
14. 质检员提交质检结果
    ↓ /tasks/tasks/pqcSet
    ↓ 通过(pqc_status=ok) 或 驳回(pqc_status=reject)
    ↓
15. 驳回后任务回到待处理状态
    ↓ 标注员重新认领、修改、再次提交
```

### 4.2 标注类别管理
- 类别配置存储在前端静态文件 `conf/ts_2d_task_conf/anno_type.json`
- 格式：`[{id, name, supercategory, description}]`
- 前端按 `supercategory` 分组显示在下拉选择器中
- 后端有 Label 表管理标签（name, description, color, datasetId），但标注时使用的是前端配置文件

---

## 五、数据集管理流程

```
1. 创建数据集(TDatasets)
   ↓ 填写名称、描述、客户标识
   ↓
2. 为数据集创建子集(TSubsets)
   ↓ 每个子集关联 dataset_id，指定数据类型
   ↓
3. 为子集添加数据项(TDataItems)
   ↓ 每个数据项关联 subset_id
   ↓ 指定元文件路径、元数据、数据类型、标注结果、时长
   ↓
4. 基于数据集创建订单 → 拆分为任务 → 分配标注员
```

---

## 六、文件组织模式分析

- **前端**：基于 RuoYi Vue3 模板，业务页面放在 `src/views/` 下按功能模块分目录
- **后端**：基于 RuoYi 多模块结构，业务代码放在 `ruoyi-admin` 模块的 `com.ruoyi.modules.*` 包下
- **命名风格**：
  - 数据库表：`t_` 前缀（业务表）、`n_` 前缀（旧版数据集）、`sys_` 前缀（系统表）
  - Java 类：大驼峰（Tasks, TaskSample, TDatasets, Label）
  - 前端：Vue SFC + TypeScript

---

## 七、应保留的核心能力

### 7.1 必须保留
1. **PolygonAnnotator 标注引擎** — 多边形、矩形、线段、折线绘制能力，顶点编辑，缩放拖拽
2. **标注数据结构** — Shape 格式（points, category, occluded, truncated, type）
3. **图片标注工作台** — 左侧图片列表 + 中间画布 + 右侧信息面板的三栏布局
4. **标注类别管理** — 分组选择、类别配置
5. **任务样本数据模型** — TaskSample（sourceDataUrl, annotationResult, status）
6. **数据集 → 子集 → 数据项** 的层级数据管理
7. **标签管理** — name, description, color
8. **标注结果保存与导出** — JSON 格式导出
9. **批量下载标注结果** — ZIP打包下载
10. **图片自适应缩放 + Alt缩放/拖拽** — 画布交互体验

### 7.2 可考虑保留
11. **任务认领/完成** 的基本工作流
12. **遮挡/截断属性** — 2D标注常用的属性标记
13. **视频标注页面** — DatasetVideoMark、TsVideoMark 的基本框架
14. **右键菜单选择类别** — PolygonAnnotator 中的交互
15. **缩略图预览** — 图片列表中的缩略图显示

---

## 八、应移除的公司特定功能

### 8.1 必须移除
1. **订单管理(Orders)** — order_code, customer, robot_model_id, deadline, priority_level, annotation_config 等
2. **客户管理(Customers)** — username, email, phone, companyName
3. **客户-用户关联(CustomerVsUser)** — 客户与标注员的绑定关系
4. **质检流程(QC)** — pqc_status, qc_user, QualityCheckFormDialog, QualityCheckRecords, qc-claim, pqcSet
5. **工时管理(TWorkHours)** — 工时统计相关
6. **标注效率统计(TAnnoEfficiency)** — pass_num, reject_num, processing_num, work_date
7. **QC效率统计(TQcEfficiency)** — 质检效率统计
8. **设备管理(Device)** — device code, SN, IP
9. **设备类型管理(TDeviceType)** — 设备类型
10. **采集任务管理(TCollectTask)** — task_name, purpose, scene, core_ability
11. **订单仪表盘(OrderDashboard)** — 订单统计
12. **任务仪表盘(TaskDashboard)** — 基于订单的任务统计
13. **RuoYi 系统管理** — 用户/角色/部门/岗位/菜单/权限/日志/监控等
14. **RBAC 权限控制** — PreAuthorize 注解、v-hasPermi 指令
15. **多租户/数据权限** — data_scope, DataScope 注解
16. **Redis 缓存** — CacheConstants, RedisCache
17. **定时任务(SysJob)** — Quartz 调度
18. **操作日志/登录日志** — sys_oper_log, sys_logininfor
19. **任务回收(recycle)** — rollBackToPoul
20. **任务转派(transfer)** — TransferParam
21. **订单取消下发(revoke)** — revokeTasksByIds
22. **预估工时(estimatedHours)** — Tasks 中的工时字段
23. **视频作业时间(videoWorkMinute)** — Tasks 中的视频工时
24. **任务重做(remake)** — 标注完成后重新标注
25. **标注保存日志(TaskSamplesSaveLog)** — 记录每次保存的操作日志

### 8.2 可简化
26. **任务类型(task_type)** — 可简化为仅支持 2d_mark 和 video_mark
27. **订单-任务关联** — 简化为直接从数据集创建任务
28. **TDatasets vs NDataset** — 两个数据集表并存，应合并
29. **前端 anno_type.json** — 数百个公司特定类别，应改为用户可配置

---

## 九、过时设计与需现代化改进

### 9.1 前端问题

1. **PolygonAnnotator 单文件过大（1378行）**
   - 应拆分为多个 composable 和子组件
   - 绘制逻辑、事件处理、键盘快捷键、颜色管理等应分离

2. **AnnotationInfo.vue 过大（701行）**
   - 混合了标注信息展示、保存逻辑、质检逻辑、任务完成逻辑
   - 应拆分为独立组件

3. **标注类别硬编码在前端配置文件**
   - anno_type.json 包含数百个公司特定类别
   - 应改为从后端 API 动态加载，支持用户自定义

4. **Konva.js 直接操作**
   - 没有使用 Vue-Konva 的响应式能力，大量手动 DOM 操作
   - 状态管理不够清晰，polygons 和 initialAnnotations 之间通过 splice 同步

5. **缺少撤销/重做功能**
   - 标注操作不可撤销，只有 Delete 删除

6. **缺少快捷键提示**
   - 用户需要记住 Alt+滚轮缩放、Alt拖拽、Delete删除等

7. **保存策略粗糙**
   - 仅手动保存，无自动保存、无防抖保存
   - 切换图片时才提示未保存

8. **图片列表无懒加载**
   - 所有缩略图一次性加载

### 9.2 后端问题

1. **RuoYi 框架过重**
   - 引入了完整的 RBAC、Redis、Quartz、代码生成器等
   - 对于开源标注工具来说过于臃肿

2. **SQL Schema 不完整**
   - 业务表（t_tasks, t_task_samples, t_orders 等）没有在 SQL 文件中定义
   - 依赖代码生成或手动建表

3. **数据集表冗余**
   - n_dataset（旧版）和 t_datasets（新版）并存
   - 字段命名不一致（nameEn/nameZh vs name）

4. **annotation_result 字段**
   - 使用 TEXT 类型存储 JSON 字符串
   - 大量标注数据时查询性能差
   - 应考虑 JSON 类型或独立标注表

5. **tasks 表与 orders 表强耦合**
   - 查询任务时必须 JOIN orders 表
   - 应解耦为独立的任务管理

6. **TaskSampleMapper 中嵌套了 TasksMapper 的 SQL**
   - getSamplesByTaskCondition 直接引用 TasksMapper 的 SQL 片段
   - 耦合度过高

### 9.3 架构问题

1. **前后端不分离的开发模式**
   - 前端继承了 RuoYi 的完整布局和权限体系
   - 应该是独立的前端应用 + 独立的 API 服务

2. **缺少标注格式标准化**
   - 仅支持自定义 JSON 格式
   - 应支持 COCO、VOC、YOLO 等标准格式导入/导出

3. **缺少协作功能**
   - 无实时协作标注
   - 无标注冲突检测

4. **缺少数据增强/预处理**
   - 无图片增强、裁剪、旋转等辅助功能

---

## 十、新架构建议

### 10.1 技术选型建议

**前端**：
- Vue 3 + TypeScript + Vite（保持）
- **画布引擎升级考虑**：Fabric.js 或 OpenSeadragon（更适合大规模标注）
- 保留 Element Plus 或迁移到 Naive UI / Arco Design
- 状态管理：Pinia（清晰的状态管理）
- 组件拆分：将 PolygonAnnotator 拆分为 AnnotationCanvas、AnnotationToolbar、AnnotationList 等

**后端**：
- 轻量级框架：FastAPI (Python) 或 Go + Gin
- 数据库：PostgreSQL（原生 JSON 支持更好）
- 文件存储：MinIO / 本地文件系统
- 去掉 RuoYi 框架，自建轻量认证（JWT + 简单 RBAC）

### 10.2 数据模型简化

```
Project（项目）
  └── Dataset（数据集）
       └── Image（图片/数据项）
            └── Annotation（标注）
                 └── Shape（形状）

Label（标签定义）
Task（任务）
  └── TaskItem（任务项，关联 Image）
```

### 10.3 核心功能优先级

| 优先级 | 功能 | 来源 |
|--------|------|------|
| P0 | 图片标注（多边形/矩形/线段） | PolygonAnnotator |
| P0 | 标注类别管理 | anno_type.json + Label |
| P0 | 项目/数据集管理 | TDatasets + TSubsets |
| P0 | 标注结果保存与导出 | saveSampleData |
| P1 | 任务管理与分配 | Tasks 基本流程 |
| P1 | 标注结果标准格式导出（COCO/VOC） | 新增 |
| P1 | 图片上传与管理 | ImageUpload + TDataItems |
| P2 | 视频标注 | DatasetVideoMark |
| P2 | 撤销/重做 | 新增 |
| P2 | 自动保存 | 新增 |
| P2 | 键盘快捷键系统 | 新增 |
| P3 | 多人协作标注 | 新增 |
| P3 | 标注质量统计 | 简化自 TAnnoEfficiency |

---

## 十一、总结

旧版标注平台是一个基于 RuoYi 框架快速搭建的企业内部标注工具，核心价值在于：

1. **PolygonAnnotator 组件** — 功能完整的 2D 标注画布，支持多边形/矩形/线段/折线
2. **Shape 数据结构** — 简洁的标注格式（points + category + occluded + truncated）
3. **三栏标注工作台** — 图片列表 + 画布 + 信息面板的经典布局
4. **任务-样本数据模型** — 基本的任务分配和标注结果存储

但同时存在大量公司特定功能（订单、客户、质检、工时、设备管理等）和 RuoYi 框架的冗余代码，需要大幅精简。建议以 PolygonAnnotator 为核心，重新设计轻量级的前后端架构，保留标注核心能力，去除企业业务逻辑。
