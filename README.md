# AnnoTool

一个轻量、现代、开源的数据标注平台。

## 功能特性

- 数据集管理（创建、浏览、详情）
- 数据导入（拖拽上传图片/文本）
- 图片标注（Bounding Box、多边形）
- 文本标注（分类标注、文本片段标注）
- 标签管理（自定义标签、颜色标记）
- 自动保存（防丢失）
- 多格式导出（JSONL、CSV、COCO）
- 进度追踪

## 技术栈

### 后端

- FastAPI
- SQLAlchemy + SQLite
- Pydantic v2
- Python 3.12

### 前端

- React 18 + TypeScript
- Vite
- TailwindCSS
- Zustand + React Query

## 快速开始

### Docker 部署（推荐）

```bash
git clone https://github.com/Ruri-0818/AnnoTool.git
cd AnnoTool
docker compose up --build
```

访问：

- 前端：http://localhost:3000
- 后端 API 文档：http://localhost:8000/docs

### 本地开发

**后端：**

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**前端：**

```bash
cd frontend
npm install
npm run dev
```

## 项目结构

```
AnnoTool/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI 应用入口
│   │   ├── models.py        # SQLAlchemy 数据模型
│   │   ├── schemas.py       # Pydantic 请求/响应模型
│   │   ├── database.py      # 数据库连接配置
│   │   ├── routers/         # API 路由模块
│   │   └── services/        # 业务逻辑层
│   ├── tests/               # 后端测试
│   ├── requirements.txt     # Python 依赖
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/             # API 调用封装
│   │   ├── components/      # React 组件
│   │   ├── pages/           # 页面组件
│   │   ├── stores/          # Zustand 状态管理
│   │   └── types/           # TypeScript 类型定义
│   ├── package.json
│   ├── vite.config.ts
│   └── Dockerfile
├── docs/                    # 项目文档
├── data/                    # 运行时数据（git 忽略）
│   ├── uploads/             # 上传的文件
│   └── exports/             # 导出的文件
├── docker-compose.yml
├── .github/workflows/       # CI/CD 配置
├── LICENSE                  # MIT 许可证
└── README.md
```

## API 文档

启动后端后访问 http://localhost:8000/docs 查看完整的 OpenAPI 文档。

## 导出格式

### JSONL

每行一个 JSON 对象，包含样本信息和标注数据。

### CSV

扁平化表格格式，适合 Excel 打开。

### COCO

标准 COCO 格式，可直接用于模型训练。

## 开发

### 运行测试

```bash
cd backend && pytest tests/ -v
```

### 代码检查

```bash
cd backend && ruff check app/
```

## License

MIT
