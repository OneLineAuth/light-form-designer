# 极简轻量表单设计器 (Light Form Designer)

> **"把 Excel 当作你的表单设计器，让业务人员也能独立构建数据管理系统。"**

这是一个极致轻量级的后台表单系统。它摒弃了传统低代码平台笨重的拖拽引擎，采用 **Excel 标注协议** 作为核心配置。业务人员只需在 Excel 中定义字段，即可瞬间生成包含增删改查、筛选、打印、图片上传等功能的前端页面与后端 API。

## ✨ 核心特性

- 🚀 **Excel 驱动**：只需上传按规则填写的 `.xlsx` 文件，系统自动解析并生成表单结构。
- 📦 **极低资源占用**：前端基于 Vue 3 + Vite，后端基于 FastAPI + SQLite，单文件数据库，零迁移成本。
- 🎨 **动态表单渲染**：自动支持文本、数字、下拉、单选、多选、日期、开关、图片等控件，并内置正则与必填校验。
- 🔍 **高级组合筛选**：侧边抽屉式多条件筛选，所见即所得的筛选标签展示。
- 🖨️ **原生无损打印**：无需重型 PDF 库，利用浏览器原生能力实现排版纯净的打印预览。
- 📥 **数据导入/导出**：一键将全量数据导出为 Excel，或从 Excel 批量导入数据，图片自动转为可点击的超链接。
- ⚙️ **配置化交付**：支持通过 `config.json` 动态配置系统名称与公司抬头，方便直接打包交付客户。
- 📱 **响应式布局**：适配各种屏幕尺寸的后台布局。

## 🛠️ 技术栈

- **前端**：Vue 3, TypeScript, Vite, Element Plus, Pinia, Vue Router
- **后端**：Python 3.8+, FastAPI, Uvicorn, SQLite
- **核心库**：SheetJS (`xlsx`) 用于前端 Excel 解析与生成

## 🚀 快速开始

### 1. 启动后端 (Backend)

请确保你已安装 Python 3.8+。

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```
*后端默认运行在 http://localhost:8000*

### 2. 启动前端 (Frontend)

请确保你已安装 Node.js 和 pnpm。

```bash
cd frontend
pnpm install
pnpm dev
```
*前端默认运行在 http://localhost:5173*

### 🔑 默认登录账号

- 账号：`admin`
- 密码：`123456`

*(提示：你可以直接通过 SQLite 可视化工具打开 `backend/form_data.db`，在 `users` 表中添加或修改用户。)*

## 📝 Excel 配置指南 (`_schema` Sheet)

在 Excel 中新建一个文件，将第一个 Sheet 命名为 `_schema`，并在第一行填入以下表头：

| 字段名 (field) | 标签名 (label) | 类型 (type) | 必填 (required) | 选项 (options) |
| :--- | :--- | :--- | :--- | :--- |
| name | 姓名 | text | true | |
| age | 年龄 | number | false | |
| gender | 性别 | radio | true | 男:1,女:2 |

**支持的类型 (type) 包括：**
`text` (文本), `textarea` (多行文本), `number` (数字), `email` (邮箱), `phone` (手机号), `date` (日期), `select` (下拉框), `radio` (单选框), `checkbox` (多选框), `switch` (开关), `image` (图片)。

*(注：进入系统后，点击“表单管理” -> “下载空白模板”可获取带有示例数据的完整中文模板。)*

## 📦 打包与交付

如果是交付给客户独立运行，无需安装复杂的环境：

1. 前端在 `frontend` 目录下执行 `pnpm build`，生成 `dist` 文件夹。
2. 将 `dist` 文件夹复制到 `backend` 根目录下。
3. 在 `backend` 目录下，使用 PyInstaller 将后端打包为单文件 `.exe`：
   ```bash
   pip install pyinstaller
   pyinstaller -F -n FormSystem main.py
   ```
4. 交付时，只需将 `FormSystem.exe`、`dist` 文件夹、`config.json` 放在同一个目录下发给客户。客户电脑双击 `.exe` 即可运行，局域网内可通过 IP 访问。

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。