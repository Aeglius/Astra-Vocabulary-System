@echo off
chcp 65001 >nul
title Astra Vocabulary System - Local Web Server
cd /d "%~dp0"

echo ============================================================
echo   Astra Vocabulary System (星穹智能英语词库系统)
echo   正在启动本地 Web 服务...
echo ============================================================

if not exist ".venv\Scripts\python.exe" (
    echo [首次运行] 正在创建 Python 虚拟环境并安装依赖...
    python -m venv .venv
    ".venv\Scripts\pip.exe" install -r requirements.txt
)

if not exist "frontend\dist\index.html" (
    echo [首次运行] 正在构建前端界面...
    pushd frontend
    call npm install
    call npm run build
    popd
)

echo.
echo [就绪] 服务地址: http://127.0.0.1:8765
echo [提示] 外挂词本目录: %~dp0wordbooks
echo [提示] 演示账号: astra  /  密码: astra123  (也可随时注册新学生账号)
echo [提示] 关闭本窗口即可停止服务。
echo.

start "" "http://127.0.0.1:8765"
".venv\Scripts\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
pause
