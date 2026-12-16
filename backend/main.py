import sqlite3
import json
import datetime
import os
import shutil
import uuid
import time
import hmac
import hashlib
import base64
import urllib.request
import urllib.parse
import urllib.error

from fastapi import FastAPI, HTTPException, File, UploadFile, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_FILE = "form_data.db"
CONFIG_FILE = "config.json"
UPLOAD_DIR = "uploads"


# ---------------- 初始化 ----------------

def ensure_column(cursor, table: str, column: str, col_type: str):
    cursor.execute(f"PRAGMA table_info({table})")
    cols = [row[1] for row in cursor.fetchall()]
    if column not in cols:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type}")


def init_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            form_id TEXT NOT NULL,
            data_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    ensure_column(cursor, "records", "created_by", "TEXT")
    ensure_column(cursor, "records", "updated_by", "TEXT")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS forms (
            form_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            schema_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        cursor.execute(
            "INSERT INTO users (username, password) VALUES (?, ?)",
            ("admin", "123456"),
        )

    conn.commit()
    conn.close()


def init_config():
    config = {}
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                config = json.load(f)
        except Exception:
            config = {}

    changed = False

    if "companyName" not in config:
        config["companyName"] = "您的公司名称"
        changed = True

    if "systemName" not in config:
        config["systemName"] = "轻量表单系统"
        changed = True

    if "tokenSecret" not in config:
        config["tokenSecret"] = uuid.uuid4().hex + uuid.uuid4().hex
        changed = True

    if changed:
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config, f, ensure_ascii=False, indent=2)


init_db()
init_config()
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ---------------- Token ----------------

def get_token_secret() -> str:
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            config = json.load(f)
        return str(config.get("tokenSecret") or "light-form-designer-dev-secret")
    except Exception:
        return "light-form-designer-dev-secret"


def b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def b64decode(data: str) -> bytes:
    pad = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + pad)


def create_token(username: str) -> str:
    secret = get_token_secret()
    payload = {
        "username": username,
        "exp": int(time.time()) + 86400 * 7,
    }
    payload_b64 = b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    )
    sig = hmac.new(
        secret.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return f"{payload_b64}.{b64encode(sig)}"


def verify_token(token: str):
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None

        payload_b64, sig_b64 = parts
        secret = get_token_secret()

        expected = hmac.new(
            secret.encode("utf-8"),
            payload_b64.encode("utf-8"),
            hashlib.sha256,
        ).digest()

        if not hmac.compare_digest(b64encode(expected), sig_b64):
            return None

        payload = json.loads(b64decode(payload_b64).decode("utf-8"))
        if payload.get("exp", 0) < time.time():
            return None

        username = payload.get("username")
        return str(username) if username else None
    except Exception:
        return None


def get_current_user(authorization: str = Header(None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未登录或登录已过期")

    token = authorization[7:].strip()
    username = verify_token(token)

    if not username:
        raise HTTPException(status_code=401, detail="登录已过期，请重新登录")

    return username


# ---------------- 请求模型 ----------------

class RecordCreate(BaseModel):
    data: dict


class FormPublish(BaseModel):
    formId: str
    name: str
    schema_json: str


class LoginRequest(BaseModel):
    username: str
    password: str


class ServiceInvoke(BaseModel):
    params: dict = Field(default_factory=dict)


# ---------------- 工具函数 ----------------

def get_form_schema_from_db(form_id: str):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM forms WHERE form_id = ?", (form_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        return None

    return json.loads(row["schema_json"])


def extract_list(obj, path: str):
    if not path:
        if isinstance(obj, list):
            return obj

        if isinstance(obj, dict):
            if isinstance(obj.get("items"), list):
                return obj["items"]

            if isinstance(obj.get("list"), list):
                return obj["list"]

            data_obj = obj.get("data")
            if isinstance(data_obj, list):
                return data_obj

            if isinstance(data_obj, dict):
                if isinstance(data_obj.get("items"), list):
                    return data_obj["items"]
                if isinstance(data_obj.get("list"), list):
                    return data_obj["list"]

        return []

    current = obj
    for part in path.split("."):
        if isinstance(current, dict):
            current = current.get(part)
        else:
            return []

    return current if isinstance(current, list) else []


def trigger_webhooks(form_id: str, record_id: int, data: dict, operator: str):
    schema = get_form_schema_from_db(form_id)
    if not schema:
        return

    services = schema.get("services") or []

    for service in services:
        if service.get("type") != "webhook" or service.get("trigger") != "submit":
            continue

        try:
            payload = json.dumps(
                {
                    "formId": form_id,
                    "recordId": record_id,
                    "operator": operator,
                    "data": data,
                },
                ensure_ascii=False,
            ).encode("utf-8")

            req = urllib.request.Request(
                service["url"],
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "X-Form-User": operator,
                },
                method="POST",
            )

            with urllib.request.urlopen(req, timeout=3) as resp:
                resp.read()

        except Exception as e:
            print(f"Webhook failed [{service.get('id')}]: {e}")


# ---------------- 基础接口 ----------------

@app.get("/api/config")
def get_config():
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            config = json.load(f)

        return {
            "code": 0,
            "data": {
                "companyName": config.get("companyName", "您的公司名称"),
                "systemName": config.get("systemName", "轻量表单系统"),
            },
            "message": "ok",
        }
    except Exception:
        return {
            "code": 0,
            "data": {"companyName": "您的公司名称", "systemName": "轻量表单系统"},
            "message": "ok",
        }


@app.post("/api/login")
def login(body: LoginRequest):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM users WHERE username = ? AND password = ?",
        (body.username, body.password),
    )
    user = cursor.fetchone()
    conn.close()

    if user:
        return {
            "code": 0,
            "data": {
                "token": create_token(body.username),
                "username": body.username,
            },
            "message": "登录成功",
        }

    raise HTTPException(status_code=401, detail="用户名或密码错误")


# ---------------- 表单管理 ----------------

@app.get("/api/forms")
def get_forms_list(current_user: str = Depends(get_current_user)):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT form_id, name FROM forms ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()

    return {"code": 0, "data": [dict(r) for r in rows], "message": "ok"}


@app.post("/api/forms")
def publish_form(
    body: FormPublish,
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()

    cursor.execute(
        "INSERT OR REPLACE INTO forms (form_id, name, schema_json, created_at) VALUES (?, ?, ?, ?)",
        (body.formId, body.name, body.schema_json, now),
    )
    conn.commit()
    conn.close()

    return {"code": 0, "data": {}, "message": "ok"}


@app.get("/api/forms/{form_id}")
def get_form_schema(
    form_id: str,
    current_user: str = Depends(get_current_user),
):
    schema = get_form_schema_from_db(form_id)

    if not schema:
        raise HTTPException(status_code=404, detail="表单不存在")

    return {"code": 0, "data": schema, "message": "ok"}


@app.delete("/api/forms/{form_id}")
def delete_form(
    form_id: str,
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM forms WHERE form_id = ?", (form_id,))
    cursor.execute("DELETE FROM records WHERE form_id = ?", (form_id,))
    conn.commit()
    conn.close()

    return {"code": 0, "data": {}, "message": "ok"}


# ---------------- 记录 CRUD ----------------

@app.get("/api/forms/{form_id}/records")
def get_records(
    form_id: str,
    page: int = 1,
    size: int = 20,
    keyword: str = "",
    filters: str = "",
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    if keyword:
        cursor.execute(
            "SELECT * FROM records WHERE form_id = ? AND data_json LIKE ? ORDER BY id DESC",
            (form_id, f"%{keyword}%"),
        )
    else:
        cursor.execute(
            "SELECT * FROM records WHERE form_id = ? ORDER BY id DESC",
            (form_id,),
        )

    rows = cursor.fetchall()
    conn.close()

    result = []
    for row in rows:
        result.append(
            {
                "id": row["id"],
                "data": json.loads(row["data_json"]),
                "createdAt": row["created_at"],
                "createdBy": row["created_by"],
                "updatedBy": row["updated_by"],
            }
        )

    if filters:
        try:
            filter_dict = json.loads(filters)
            filtered_result = []

            for item in result:
                match = True
                for k, v in filter_dict.items():
                    if not v:
                        continue
                    if str(item["data"].get(k, "")) != str(v):
                        match = False
                        break

                if match:
                    filtered_result.append(item)

            result = filtered_result
        except Exception as e:
            print("Filters parse error:", e)

    total = len(result)
    start_idx = (page - 1) * size
    end_idx = start_idx + size
    paginated_result = result[start_idx:end_idx]

    return {
        "code": 0,
        "data": {"items": paginated_result, "total": total},
        "message": "ok",
    }


@app.post("/api/forms/{form_id}/records")
def create_record(
    form_id: str,
    body: RecordCreate,
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()

    cursor.execute(
        """
        INSERT INTO records (form_id, data_json, created_at, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            form_id,
            json.dumps(body.data, ensure_ascii=False),
            now,
            current_user,
            current_user,
        ),
    )
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()

    trigger_webhooks(form_id, new_id, body.data, current_user)
    return {"code": 0, "data": {"id": new_id}, "message": "ok"}


@app.put("/api/forms/{form_id}/records/{record_id}")
def update_record(
    form_id: str,
    record_id: int,
    body: RecordCreate,
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    cursor.execute(
        """
        UPDATE records
        SET data_json = ?, updated_by = ?
        WHERE id = ? AND form_id = ?
        """,
        (
            json.dumps(body.data, ensure_ascii=False),
            current_user,
            record_id,
            form_id,
        ),
    )
    conn.commit()
    conn.close()

    trigger_webhooks(form_id, record_id, body.data, current_user)
    return {"code": 0, "data": {}, "message": "ok"}


@app.delete("/api/forms/{form_id}/records/{record_id}")
def delete_record(
    form_id: str,
    record_id: int,
    current_user: str = Depends(get_current_user),
):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM records WHERE id = ? AND form_id = ?",
        (record_id, form_id),
    )
    conn.commit()
    conn.close()

    return {"code": 0, "data": {}, "message": "ok"}


@app.post("/api/forms/{form_id}/batch")
def batch_create_records(
    form_id: str,
    body: dict,
    current_user: str = Depends(get_current_user),
):
    data_list = body.get("data_list", [])

    if not data_list:
        return {"code": 0, "data": {"count": 0}, "message": "没有数据"}

    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()

    count = 0
    for item in data_list:
        cursor.execute(
            """
            INSERT INTO records (form_id, data_json, created_at, created_by, updated_by)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                form_id,
                json.dumps(item, ensure_ascii=False),
                now,
                current_user,
                current_user,
            ),
        )
        count += 1

    conn.commit()
    conn.close()
    return {"code": 0, "data": {"count": count}, "message": f"成功导入 {count} 条数据"}


# ---------------- 服务调用代理 ----------------

@app.post("/api/forms/{form_id}/services/{service_id}/invoke")
def invoke_service(
    form_id: str,
    service_id: str,
    body: ServiceInvoke,
    current_user: str = Depends(get_current_user),
):
    schema = get_form_schema_from_db(form_id)
    if not schema:
        raise HTTPException(status_code=404, detail="表单不存在")

    services = schema.get("services") or []
    service = next((s for s in services if s.get("id") == service_id), None)

    if not service:
        raise HTTPException(status_code=404, detail="服务不存在")

    if service.get("type") != "datasource":
        raise HTTPException(status_code=400, detail="仅 datasource 支持代理调用")

    url = str(service.get("url", ""))
    if not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="URL 必须为 http/https")

    params = body.params or {}
    used_keys = set()

    for k, v in params.items():
        placeholder = "{" + str(k) + "}"
        if placeholder in url:
            val = "" if v is None else str(v)
            url = url.replace(placeholder, urllib.parse.quote(val))
            used_keys.add(k)

    extra_params = {
        k: v
        for k, v in params.items()
        if k not in used_keys and v not in (None, "")
    }

    if extra_params:
        query = urllib.parse.urlencode(extra_params)
        separator = "&" if "?" in url else "?"
        url = f"{url}{separator}{query}"

    try:
        req = urllib.request.Request(
            url,
            method="GET",
            headers={"X-Form-User": current_user},
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            raw = resp.read().decode("utf-8")

        data = json.loads(raw)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"数据源请求失败：{e}")

    list_path = service.get("listPath") or ""
    label_field = service.get("labelField") or "label"
    value_field = service.get("valueField") or "value"

    items_raw = extract_list(data, list_path)
    items = []

    for item in items_raw:
        if isinstance(item, dict):
            label = item.get(label_field)
            value = item.get(value_field)

            if label is None:
                label = value
            if value is None:
                value = label
            if label is None and value is None:
                continue

            items.append({"label": str(label), "value": str(value)})

    return {"code": 0, "data": {"items": items}, "message": "ok"}


# ---------------- 图片上传 ----------------

@app.post("/api/upload")
async def upload_image(
    file: UploadFile = File(...),
    current_user: str = Depends(get_current_user),
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="只允许上传图片文件")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {
        "code": 0,
        "data": {"url": f"/uploads/{filename}"},
        "message": "上传成功",
    }


# ---------------- 静态资源 & 前端兜底 ----------------

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

if os.path.exists("dist"):
    app.mount("/assets", StaticFiles(directory="dist/assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if (
            full_path.startswith("api")
            or full_path.startswith("docs")
            or full_path.startswith("uploads")
        ):
            raise HTTPException(status_code=404, detail="Not Found")

        file_path = os.path.join("dist", full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)

        return FileResponse("dist/index.html")