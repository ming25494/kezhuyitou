"""抓取音视频链接并转成本机音频格式。

依赖系统命令 yt-dlp 与 ffmpeg（路径见下方常量）。所有中间文件都在临时目录，
请求结束后清理，不保留用户抓取的媒体。
"""
import os
import re
import subprocess
import tempfile
import uuid
from pathlib import Path

YTDLP = "/Users/a11/.local/bin/yt-dlp"
FFMPEG = "/Users/a11/b/bin/ffmpeg"

# 输出格式 -> (编码器, 额外参数, MIME)
FORMATS = {
    "mp3": ("libmp3lame", ["-b:a", "192k"], "audio/mpeg"),
    "wav": ("pcm_s16le", [], "audio/wav"),
    "m4a": ("aac", ["-b:a", "192k"], "audio/mp4"),
    "flac": ("flac", [], "audio/flac"),
}

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36")


class LinkError(Exception):
    pass


def _safe_name(title: str, fmt: str) -> str:
    name = re.sub(r'[\\/:*?"<>|\r\n\t]+', "_", title or "audio").strip(" ._")
    name = name[:80] or "audio"
    return f"{name}.{fmt}"


def fetch_audio(url: str, fmt: str = "mp3", quality: str = "192",
                job_dir: Path | None = None, log=None) -> dict:
    """下载 url 的音频流并转成 fmt。返回 {path, mime, name}。

    job_dir 按需传入；不传则自建临时目录，调用方负责清理。
    """
    if fmt not in FORMATS:
        raise LinkError("不支持的输出格式：" + str(fmt))
    if not re.match(r"^https?://", url or "", re.I):
        raise LinkError("请输入以 http:// 或 https:// 开头的链接")

    own = job_dir is None
    job_dir = job_dir or Path(tempfile.mkdtemp(prefix="linkaudio_"))
    try:
        base = job_dir / "src"
        # 优先纯音频流，退回最低画质视频流（再抽音频），避免下载大文件
        cmd = [YTDLP, "-f", "bestaudio/best[height<=480]/best",
               "--no-playlist", "--no-part", "--no-mtime",
               "--user-agent", UA, "--retries", "2",
               "--socket-timeout", "20",
               "-o", str(base) + ".%(ext)s", url]
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
        if p.returncode != 0:
            msg = (p.stderr or p.stdout or "").strip().splitlines()
            tail = msg[-1] if msg else "yt-dlp 抓取失败"
            raise LinkError("抓取失败：" + tail[:200])

        srcs = [x for x in job_dir.iterdir()
                if x.is_file() and x.name.startswith("src.")]
        if not srcs:
            raise LinkError("未获取到音频内容（可能是付费/登录/地区限制内容）")
        src = max(srcs, key=lambda x: x.stat().st_size)

        # 读取标题用于文件名
        title = ""
        tp = subprocess.run([YTDLP, "--print", "%(title)s", "--no-playlist",
                             "--user-agent", UA, url],
                            capture_output=True, text=True, timeout=60)
        if tp.returncode == 0:
            title = tp.stdout.strip().splitlines()[0] if tp.stdout.strip() else ""

        codec, extra, mime = FORMATS[fmt]
        if fmt in ("mp3", "m4a") and quality in ("128", "320"):
            extra = ["-b:a", quality + "k"]
        out = job_dir / ("out." + fmt)
        fc = [FFMPEG, "-y", "-i", str(src), "-map", "0:a:0", "-vn",
              "-ar", "44100", "-ac", "2", "-c:a", codec, *extra, str(out)]
        fp = subprocess.run(fc, capture_output=True, text=True, timeout=240)
        if fp.returncode != 0 or not out.exists() or out.stat().st_size == 0:
            raise LinkError("音频转码失败：" + (fp.stderr or "").strip().splitlines()[-1][:200])

        return {"path": str(out), "mime": mime,
                "name": _safe_name(title, fmt), "size": out.stat().st_size}
    except subprocess.TimeoutExpired:
        raise LinkError("抓取或转换超时（最长 4 分钟），请换更短或更稳定的链接")
    finally:
        if own:
            try:
                for f in job_dir.iterdir():
                    if f.is_file():
                        f.unlink()
                job_dir.rmdir()
            except OSError:
                pass


def cleanup(job_dir: Path):
    try:
        for f in Path(job_dir).iterdir():
            if f.is_file():
                f.unlink()
        Path(job_dir).rmdir()
    except OSError:
        pass
