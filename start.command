#!/bin/bash
# 可猪一头 · 本地处理服务一键启动
# 双击运行即可开启「链接转音频」和「音色克隆」所需的后端服务。
cd "$(dirname "$0")" || exit 1
echo "正在启动可猪一头本地处理服务…"
PORT="${PORT:-18765}"
echo "服务地址：http://127.0.0.1:$PORT"
echo "关闭服务：在本窗口按 Ctrl+C"
echo ""
PORT="$PORT" exec server/venv/bin/python server/app.py
