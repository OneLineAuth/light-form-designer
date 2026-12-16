# 极简轻量表单设计器 (Light Form Designer)

> **"把 Excel 当作你的表单设计器，让业务人员也能独立构建数据管理系统。"**

这是一个极致轻量级的后台表单系统。它摒弃了传统低代码平台笨重的拖拽引擎，采用 **Excel 标注协议** 作为核心配置。业务人员只需在 Excel 中定义字段、联动规则和服务，即可生成包含增删改查、高级筛选、图片上传、打印、数据导入导出、远程数据源与提交后 Webhook 的前后端能力。

当前版本：**v2.0.0**

## ✨ 核心特性

- 🚀 **Excel 驱动**：上传按规则填写的 `.xlsx`，系统自动解析并生成表单结构。
- 📦 **极低资源占用**：前端 Vue 3 + Vite，后端 FastAPI + SQLite，单文件数据库，零迁移成本。
- 🎨 **动态表单渲染**：支持文本、多行文本、数字、邮箱、手机号、日期、下拉、单选、多选、开关、图片上传；支持 1~24 自由栅格组合。
- 🔗 **声明式组件联动**：通过 `_rules` Sheet 配置显隐、必填联动，支持 `==`、`!=`、`in (...)`、`not in (...)`。
- 🌐 **远程数据源与 Webhook**：通过 `_services` Sheet 配置远程下拉数据源（后端代理、支持 `{字段}` 占位符）与保存后 Webhook 推送。
- 🔐 **轻量登录与操作人留痕**：HMAC 签名 Token、后端真实校验；记录创建人/修改人，Webhook 与远程请求自动携带当前操作人。
- 🔍 **高级组合筛选**：侧边抽屉多条件筛选，支持已生效筛选条件 Tag 展示与单条件移除。
- 🖨️ **原生无损打印**：无需重型 PDF 库，自动生成隐藏打印模板，等待图片加载后调用浏览器原生打印。
- 📥 **数据导入 / 导出**：按表单导出全量 Excel、从 Excel 批量导入，图片自动转为可点击的超链接。
- 🧾 **精简模板 + 属性字典**：`_schema` / `_rules` / `_services` 只保留最基础列，完整属性与枚举放在 `_dict` Sheet 中按需复制。
- ⚙️ **配置化交付**：通过 `config.json` 配置公司名称、系统名称和 Token 密钥；支持 PyInstaller 打包为单文件 EXE。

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

- **前端**：Vue 3, TypeScript, Vite, Element Plus, Pinia, Vue Router, Axios
- **后端**：Python 3.8+, FastAPI, Uvicorn, SQLite
- **Excel 处理**：SheetJS (`xlsx`) 用于前端解析、生成模板与数据导入导出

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

> 提示：可用 SQLite 可视化工具打开 `backend/form_data.db`，在 `users` 表中新增或修改用户。
> 登录后接口会自动携带 HMAC 签名 Token，401 时前端自动跳回登录页。

## 📝 Excel 配置指南

系统支持 4 个 Sheet：`_schema`、`_rules`、`_services`、`_dict`。前三个用于配置，`_dict` 仅作属性字典与枚举说明，解析器会忽略。

空白模板采用“最小必需列”，需要高级属性时，打开 `_dict` 把对应列名复制到目标 Sheet 即可，列顺序任意。

### 1. `_schema`：字段定义（基础 6 列）

| 字段名 | 标签名 | 类型 | 必填 | 选项 | 栅格宽度 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| name | 姓名 | text | true | | 8 |
| gender | 性别 | select | true | 男:1,女:2 | 8 |
| age | 年龄 | number | false | | 8 |

**常用可选列**（从 `_dict` 复制）：

| 列名 | 含义 |
| :--- | :--- |
| 数据源 | 引用 `_services` 的服务 ID，用于远程下拉 |
| 默认值 | 默认值，需在选项值域内 |
| 占位符 | 输入提示 |
| 最大长度 / 最小值 / 最大值 | 输入范围 |
| 正则 / 正则提示 | 自定义正则校验 |
| 排序 | 字段展示顺序，不填按行序 |
| 列表可见 / 详情可见 | 控制列表与详情展示，默认 true |
| 可筛选 | 是否进入高级筛选，默认 false |
| 列宽 | 列表列宽，默认 140 |
| 分组 | 预留分组字段 |

**支持的字段类型：**
`text`、`textarea`、`number`、`email`、`phone`、`date`、`select`、`radio`、`checkbox`、`switch`、`image`

**栅格宽度：**
支持 `1~24` 任意整数，按 `排序` 累加，每行凑满 `24` 自动换行。例如 `8+8+8` 三列、`12+12` 两列、`24` 单列。超过或最后不足 24 会给出 Warning。

### 2. `_rules`：声明式联动（基础 3 列）

| 目标字段 | 动作 | 条件 |
| :--- | :--- | :--- |
| phone | visible | 人员分类 in (1,2) |
| phone | required | 人员分类 in (1,2) |
| remark | hidden | 人员分类 == 3 |

- **动作**：`visible`、`hidden`、`required`、`optional`
- **条件**：支持 `字段 == 值`、`字段 != 值`、`字段 in (a,b,c)`、`字段 not in (a,b,c)`
- 目标字段和条件字段都支持写 `field` 或中文 `label`
- 可选列 `规则ID` 不填会自动生成 `r{行号}`
- 隐藏字段不会渲染，提交时也不会发送

### 3. `_services`：远程数据源与 Webhook（基础 3 列）

| 服务ID | 类型 | URL |
| :--- | :--- | :--- |
| s_city | datasource | `https://example.com/api/cities?province={province}` |
| s_webhook | webhook | `https://example.com/api/webhook` |

**常用可选列**：

| 列名 | 含义 |
| :--- | :--- |
| 名称 | 服务名称 |
| 方法 | `GET` / `POST`，datasource 默认 GET，webhook 默认 POST |
| 触发时机 | `load` / `submit` |
| 返回路径 | 如 `data.items`，不填默认兼容 `data.items` / `items` / 根数组 |
| 标签字段 | 返回项的显示字段，默认 `label` |
| 值字段 | 返回项的值字段，默认 `value` |
| 鉴权配置 | 可选，引用后端 `secrets.json` 中的系统级配置名 |

**行为说明：**

- `datasource`：后端代理请求，URL 中的 `{field}` 会替换为当前表单值；只监听 URL 占位符依赖字段，避免选择当前下拉框时重复请求。
- `webhook`：新增/编辑成功后，后端自动 POST：
  ```json
  {
    "formId": "qiu_test",
    "recordId": 1,
    "operator": "admin",
    "data": { ... }
  }
  ```
  超时 3 秒，失败只记录日志，不影响主保存。

### 4. `_dict`：属性字典与枚举

包含全部 Sheet 的列名、内部键、是否必填、枚举值、说明和示例。业务人员需要某个高级属性时，从这里复制列名到对应 Sheet 即可。

## 🔐 配置与系统级鉴权

### `config.json`

后端首次启动自动生成：

```json
{
  "companyName": "您的公司名称",
  "systemName": "轻量表单系统",
  "tokenSecret": "自动生成的随机密钥"
}
```

- `companyName` / `systemName` 用于登录页、侧边栏、打印抬头
- `tokenSecret` 用于 HMAC Token 签名与校验
- 修改后无需重新打包前端

### `secrets.json`（可选，不提交 Git）

用于外部接口的系统级鉴权，只保存配置名对应的 Header / Query：

```json
{
  "apifox_mock": {
    "headers": {
      "Authorization": "Bearer your-token"
    },
    "query": {}
  }
}
```

在 `_services` 的 `鉴权配置` 列填 `apifox_mock` 即可。密钥仅在后端读取，前端和 Excel 永远看不到。
当前边界：系统级服务密钥只解决“系统能调通第三方”，不承担用户级第三方鉴权；操作人区分通过登录用户与 `X-Form-User` / Webhook `operator` 留痕实现。

## 📦 打包与交付

1. 前端执行 `pnpm build`，生成 `dist` 文件夹。
2. 将 `dist` 复制到 `backend` 根目录。
3. 在 `backend` 新建 `run.py`：

```python
import uvicorn
import main
import multiprocessing

multiprocessing.freeze_support()

if __name__ == "__main__":
    uvicorn.run(main.app, host="0.0.0.0", port=8000)
```

4. 打包单文件 EXE：

```bash
cd backend
pip install pyinstaller
pyinstaller -F -n FormSystem run.py
```

5. 整理交付文件夹：

```text
交付文件夹/
├── FormSystem.exe
├── dist/
├── uploads/
├── config.json
├── secrets.json          # 可选
└── 启动系统.bat
```

客户双击 `启动系统.bat` 即可启动，局域网通过 `http://本机IP:8000` 访问。

## 🧭 适用边界

**适合：**
- 内部结构化数据录入、信息登记、资料采集
- 字段经常调整、表单数量多但逻辑不复杂
- 需要快速交付、客户环境不可控
- 希望业务人员用 Excel 维护表单定义

**暂不适合：**
- 复杂审批流、字段级权限、多人协同
- 主子表（子表单）嵌套、复杂计算、报表看板
- 用户级第三方 OAuth / SSO 鉴权
- 单表几十万行以上且需要复杂聚合查询

## 🗺️ Roadmap

- **v1.0**：Excel 驱动、动态表单、列表/详情、分页、筛选、图片、打印、导入导出、配置化交付
- **v2.0**：`_rules` 联动、`_services` 远程数据源与 Webhook、轻量登录与操作人留痕、精简模板与 `_dict` 字典
- **后续按需**：只读统计、极简单层子表单、更多服务触发时机（需控制边界）

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。