# 极简轻量表单设计器 (Light Form Designer)

> **"把 Excel 当作你的表单设计器，让业务人员也能独立构建数据管理系统。"**

这是一个极致轻量级的后台表单管理系统。它摒弃了传统低代码平台笨重的拖拽引擎，采用 **Excel 标注协议** 作为核心配置。业务人员只需在 Excel 中定义字段，即可瞬间生成包含增删改查、高级筛选、图片上传、打印、数据导入导出等功能的前端页面与后端 API。

## ✨ 核心特性

- 🚀 **Excel 驱动**：上传按规则填写的 `.xlsx` 文件，系统自动解析并生成表单结构。
- 📦 **极低资源占用**：前端 Vue 3 + Vite，后端 FastAPI + SQLite，单文件数据库，零迁移成本。
- 🎨 **动态表单渲染**：支持文本、数字、下拉、单选、多选、日期、开关、图片等控件，支持 1~24 自由栅格组合。
- 🔍 **高级组合筛选**：侧边抽屉多条件筛选，支持已生效筛选条件 Tag 展示与单条件移除。
- 🖨️ **原生无损打印**：利用浏览器原生打印能力，自动适配排版，无需重型 PDF 库。
- 📥 **数据导入 / 导出**：支持按表单导出全量 Excel、从 Excel 批量导入，图片自动转为可点击超链接。
- ⚙️ **配置化交付**：通过 `config.json` 动态配置公司名称、系统名称，方便打包交付客户。
- 🖼️ **图片上传预览**：支持图片上传、列表缩略图、详情/打印大图预览。

## 📸 界面预览

### 工作台首页
![工作台首页](docs/images/home.png)

### 表单列表与高级筛选
![表单列表](docs/images/form-list.png)

![高级筛选](docs/images/filter-drawer.png)

### 新增 / 编辑数据
![新增数据](docs/images/form-edit.png)

### 数据详情
![数据详情](docs/images/detail-drawer.png)

### 原生打印预览
![打印预览](docs/images/print-preview.png)

### 表单管理
![表单管理](docs/images/form-admin.png)

### 数据导入 / 导出
![数据管理](docs/images/data-admin.png)

## 🛠️ 技术栈

- **前端**：Vue 3, TypeScript, Vite, Element Plus, Pinia, Vue Router
- **后端**：Python 3.8+, FastAPI, Uvicorn, SQLite
- **核心库**：SheetJS (`xlsx`) 用于前端 Excel 解析与生成

## 🚀 快速开始

### 1. 启动后端 (Backend)

确保已安装 Python 3.8+。

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```
后端默认运行在 `http://localhost:8000`

### 2. 启动前端 (Frontend)

确保已安装 Node.js 和 pnpm。

```bash
cd frontend
pnpm install
pnpm dev
```
前端默认运行在 `http://localhost:5173`

### 🔑 默认登录账号

- 账号：`admin`
- 密码：`123456`

> 提示：可直接用 SQLite 可视化工具打开 `backend/form_data.db`，在 `users` 表中新增或修改用户。

## 📝 Excel 配置指南 (`_schema` Sheet)

在 Excel 中将第一个 Sheet 命名为 `_schema`，第一行为中文表头：

| 字段名 | 标签名 | 类型 | 必填 | 选项 | 栅格宽度 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| name | 姓名 | text | true | | 8 |
| gender | 性别 | select | true | 男:1,女:2 | 8 |
| age | 年龄 | number | false | | 8 |

**支持的字段类型：**
`text`、`textarea`、`number`、`email`、`phone`、`date`、`select`、`radio`、`checkbox`、`switch`、`image`

**栅格宽度：**
支持 `1~24` 任意整数，按 `order` 顺序累加，每行凑满 `24` 自动换行。例如 `8+8+8` 三列、`12+12` 两列、`24` 单列。

> 进入系统后，点击「表单管理」→「下载空白模板」可获取完整中文示例模板。

## 📦 打包与交付

1. 前端执行 `pnpm build`，生成 `dist` 文件夹。
2. 将 `dist` 文件夹复制到 `backend` 根目录。
3. 使用 PyInstaller 将后端打包为单文件 `.exe`：

```bash
cd backend
pip install pyinstaller
pyinstaller -F -n FormSystem run.py
```

4. 交付目录保持以下结构：

```text
交付文件夹/
├── FormSystem.exe
├── dist/
├── uploads/
├── config.json
└── 启动系统.bat
```

客户双击 `启动系统.bat` 即可运行，局域网通过 `http://本机IP:8000` 访问。

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。