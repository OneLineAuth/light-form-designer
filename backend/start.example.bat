@echo off
:: 设置字符集为 UTF-8，防止中文乱码
chcp 65001 >nul
title 轻量表单系统服务端

:: 强制切换当前目录到 bat 文件所在的目录（这样就不会找不到 main.py 了）
cd /d %~dp0

echo =========================================
echo       轻量表单系统启动中...
echo       局域网访问地址: http://你的IP:8000
echo       请勿关闭此黑窗口
echo =========================================
echo.

:: 启动服务
python -m uvicorn main:app --host 0.0.0.0 --port 8000

:: 如果报错，暂停在此处看日志
pause