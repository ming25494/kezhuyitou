"""可猪一头 · 本地处理服务。

- 托管 ../ 下的静态页面（index.html、audio/、vendor/）
- /api/link-audio  抓取音视频链接并转成音频
- /api/clone       用上传的参考音频克隆音色并合成文本
- /api/health      健康检查（供前端探测后端是否可用）

启动：venv/bin/python app.py  （默认 http://127.0.0.1:18765，可用 PORT 环境变量覆盖）
"""
import os
import sys
import tempfile
import threading
from pathlib import Path

from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

import link_audio

ROOT = Path(__file__).resolve().parent.parent  # 项目根
app = FastAPI(title="可猪一头本地处理服务")

# 允许静态站点（GitHub Pages / 本地 file）跨域调用本地服务
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 音色克隆引擎按需加载（首次可能下载约 1.8GB 模型）
_clone = None
_clone_lock = threading.Lock()
_clone_error = None


def _get_clone():
    global _clone, _clone_error
    if _clone is not None:
        return _clone
    if _clone_error is not None:
        raise RuntimeError(_clone_error)
    with _clone_lock:
        if _clone is not None:
            return _clone
        try:
            from voice_clone import VoiceCloner
            _clone = VoiceCloner()
            return _clone
        except Exception as e:  # noqa
            _clone_error = f"音色克隆引擎加载失败：{e}"
            raise RuntimeError(_clone_error)


@app.get("/api/health")
def health():
    clone_state = "ready" if _clone is not None else ("error" if _clone_error else "lazy")
    return {"ok": True, "linkAudio": True, "clone": clone_state,
            "cloneError": _clone_error}


@app.post("/api/link-audio")
async def link_audio_api(url: str = Form(...), format: str = Form("mp3"),
                         quality: str = Form("192")):
    job = Path(tempfile.mkdtemp(prefix="linkaudio_req_"))
    try:
        r = link_audio.fetch_audio(url, format, quality, job_dir=job)
        return FileResponse(r["path"], media_type=r["mime"], filename=r["name"])
    except link_audio.LinkError as e:
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        # FileResponse 会在响应发送后读取文件，因此延迟清理
        threading.Timer(30, lambda: link_audio.cleanup(job)).start()


@app.post("/api/clone")
async def clone_api(
    text: str = Form(...),
    reference: UploadFile = File(...),
    language: str = Form("zh"),
):
    data = await reference.read()
    if not data:
        raise HTTPException(status_code=400, detail="参考音频为空")
    if len(data) > 30 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="参考音频超过 30 MB，请裁剪到 6–30 秒")
    job = Path(tempfile.mkdtemp(prefix="clone_req_"))
    try:
        ref = job / ("ref" + _ext(reference.filename))
        ref.write_bytes(data)
        engine = _get_clone()
        out = engine.synthesize(text=text, reference_wav=str(ref),
                                language=language, out_dir=job)
        return FileResponse(out, media_type="audio/wav", filename="克隆音色.wav")
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:  # noqa
        raise HTTPException(status_code=400, detail=f"合成失败：{e}")
    finally:
        threading.Timer(30, lambda: link_audio.cleanup(job)).start()


def _ext(name: str) -> str:
    name = (name or "").lower()
    for e in (".wav", ".mp3", ".m4a", ".flac", ".ogg", ".opus", ".aac"):
        if name.endswith(e):
            return e
    return ".wav"


@app.get("/api/clone/status")
def clone_status():
    return {"ready": _clone is not None, "error": _clone_error}


# 静态资源挂载放在 API 之后，避免抢占 /api 路由
app.mount("/", StaticFiles(directory=str(ROOT), html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", "18765"))
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
