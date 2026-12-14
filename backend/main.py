import sqlite3
import json
import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import shutil
import uuid
from fastapi import File, UploadFile
import os
import json

app = FastAPI()

# 允许跨域，方便前端 5173 端口访问 8000 端口
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_FILE = "form_data.db"

# 初始化数据库（如果没有表就建表）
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
    conn.commit()
    conn.close()

init_db()

def init_users_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)
    # 检查是否有用户，如果没有，就插入一个默认的 admin / 123456
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO users (username, password) VALUES (?, ?)", ("admin", "123456"))
    conn.commit()
    conn.close()

init_users_db() # 调用它

# 定义接收的数据结构
class RecordCreate(BaseModel):
    data: dict

# 1. 获取列表接口（带模糊搜索 + 真实分页 + 高级筛选）
@app.get("/api/forms/{form_id}/records")
def get_records(form_id: str, page: int = 1, size: int = 20, keyword: str = "", filters: str = ""):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    # 注意：这里去掉了 SQL 里的 LIMIT 和 OFFSET，改为先查出该表单的所有数据（或者符合 keyword 的数据）
    if keyword:
        cursor.execute("SELECT * FROM records WHERE form_id = ? AND data_json LIKE ? ORDER BY id DESC", (form_id, f"%{keyword}%"))
    else:
        cursor.execute("SELECT * FROM records WHERE form_id = ? ORDER BY id DESC", (form_id,))
        
    rows = cursor.fetchall()
    conn.close()
    
    result = []
    for row in rows:
        result.append({
            "id": row["id"],
            "data": json.loads(row["data_json"]),
            "createdAt": row["created_at"]
        })
        
    # 👇 这里开始是高级筛选的核心逻辑
    if filters:
        try:
            filter_dict = json.loads(filters)
            filtered_result = []
            for item in result:
                match = True
                for k, v in filter_dict.items():
                    if not v: continue # 如果筛选条件为空，跳过
                    # 如果数据里的字段值和筛选条件不匹配，就淘汰
                    if str(item["data"].get(k, "")) != str(v):
                        match = False
                        break
                if match:
                    filtered_result.append(item)
            result = filtered_result
        except Exception as e:
            print("Filters parse error:", e)

    # 👇 这里在内存中进行分页
    total = len(result)
    start_idx = (page - 1) * size
    end_idx = start_idx + size
    paginated_result = result[start_idx:end_idx]
        
    return {"code": 0, "data": {"items": paginated_result, "total": total}, "message": "ok"}

# 2. 新增数据接口
@app.post("/api/forms/{form_id}/records")
def create_record(form_id: str, body: RecordCreate):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()
    cursor.execute(
        "INSERT INTO records (form_id, data_json, created_at) VALUES (?, ?, ?)",
        (form_id, json.dumps(body.data, ensure_ascii=False), now)
    )
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return {"code": 0, "data": {"id": new_id}, "message": "ok"}

# 3. 更新数据接口
@app.put("/api/forms/{form_id}/records/{record_id}")
def update_record(form_id: str, record_id: int, body: RecordCreate):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE records SET data_json = ? WHERE id = ? AND form_id = ?",
        (json.dumps(body.data, ensure_ascii=False), record_id, form_id)
    )
    conn.commit()
    conn.close()
    return {"code": 0, "data": {}, "message": "ok"}

# 4. 删除数据接口
@app.delete("/api/forms/{form_id}/records/{record_id}")
def delete_record(form_id: str, record_id: int):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM records WHERE id = ? AND form_id = ?", (record_id, form_id))
    conn.commit()
    conn.close()
    return {"code": 0, "data": {}, "message": "ok"}
    
# --- 新增：表单管理相关接口 ---

# 初始化表单表
def init_forms_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS forms (
            form_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            schema_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()

init_forms_db()

class FormPublish(BaseModel):
    formId: str
    name: str
    schema_json: str

# 5. 发布/更新表单
@app.post("/api/forms")
def publish_form(body: FormPublish):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()
    # 使用 INSERT OR REPLACE 实现存在即覆盖，不存在即插入
    cursor.execute(
        "INSERT OR REPLACE INTO forms (form_id, name, schema_json, created_at) VALUES (?, ?, ?, ?)",
        (body.formId, body.name, body.schema_json, now)
    )
    conn.commit()
    conn.close()
    return {"code": 0, "data": {}, "message": "ok"}

# 6. 获取所有表单列表（用于渲染左侧菜单）
@app.get("/api/forms")
def get_forms_list():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT form_id, name FROM forms ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return {"code": 0, "data": [dict(r) for r in rows], "message": "ok"}

# 7. 获取单个表单的 Schema
@app.get("/api/forms/{form_id}")
def get_form_schema(form_id: str):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM forms WHERE form_id = ?", (form_id,))
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        raise HTTPException(status_code=404, detail="表单不存在")
        
    return {"code": 0, "data": json.loads(row["schema_json"]), "message": "ok"}
    
class LoginRequest(BaseModel):
    username: str
    password: str

# login 接口
@app.post("/api/login")
def login(body: LoginRequest):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    # 去数据库里比对账号密码
    cursor.execute("SELECT * FROM users WHERE username = ? AND password = ?", (body.username, body.password))
    user = cursor.fetchone()
    conn.close()
    
    if user:
        return {"code": 0, "data": {"token": "fake-token-12345", "username": body.username}, "message": "登录成功"}
    else:
        raise HTTPException(status_code=401, detail="用户名或密码错误")
        
# --- 配置相关 ---
CONFIG_FILE = "config.json"

# 如果不存在配置文件，自动生成一个默认的
def init_config():
    if not os.path.exists(CONFIG_FILE):
        default_config = {
            "companyName": "您的公司名称",
            "systemName": "轻量表单系统"
        }
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(default_config, f, ensure_ascii=False, indent=2)

init_config()

# 新增获取配置的接口（放在所有 API 接口的最下方）
@app.get("/api/config")
def get_config():
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            config = json.load(f)
        return {"code": 0, "data": config, "message": "ok"}
    except Exception as e:
        # 如果报错，返回兜底默认值
        return {"code": 0, "data": {"companyName": "您的公司名称", "systemName": "轻量表单系统"}, "message": "ok"}
               
        
# --- 托管静态文件 ---
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

# 1. 必须最先挂载 uploads 文件夹（必须在通配符路由之前）
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# 2. 检查 dist 文件夹是否存在，如果存在则挂载前端
if os.path.exists("dist"):
    # 挂载前端静态资源（CSS, JS 等）
    app.mount("/assets", StaticFiles(directory="dist/assets"), name="assets")

    # 3. 处理 Vue 的 History 路由（必须放在最后兜底）
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith("api") or full_path.startswith("docs") or full_path.startswith("uploads"):
            raise HTTPException(status_code=404, detail="Not Found")
        
        file_path = os.path.join("dist", full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
            
        return FileResponse("dist/index.html")

# 4. 图片上传接口
@app.post("/api/upload")
async def upload_image(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="只允许上传图片文件")
    
    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    return {"code": 0, "data": {"url": f"/uploads/{filename}"}, "message": "上传成功"}
    
# 9. 删除表单接口
@app.delete("/api/forms/{form_id}")
def delete_form(form_id: str):
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    # 删除表单定义
    cursor.execute("DELETE FROM forms WHERE form_id = ?", (form_id,))
    # 顺便把该表单下的所有数据也删掉，防止脏数据
    cursor.execute("DELETE FROM records WHERE form_id = ?", (form_id,))
    conn.commit()
    conn.close()
    return {"code": 0, "data": {}, "message": "ok"}
    
# 10. 批量导入数据接口
@app.post("/api/forms/{form_id}/batch")
def batch_create_records(form_id: str, body: dict):
    # body 应该包含一个 data_list 数组
    data_list = body.get("data_list", [])
    if not data_list:
        return {"code": 0, "data": {"count": 0}, "message": "没有数据"}
        
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    now = datetime.datetime.now().isoformat()
    
    count = 0
    for item in data_list:
        cursor.execute(
            "INSERT INTO records (form_id, data_json, created_at) VALUES (?, ?, ?)",
            (form_id, json.dumps(item, ensure_ascii=False), now)
        )
        count += 1
        
    conn.commit()
    conn.close()
    return {"code": 0, "data": {"count": count}, "message": f"成功导入 {count} 条数据"}