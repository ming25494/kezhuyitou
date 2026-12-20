"""零样本音色克隆：用一段参考音频克隆说话人音色，合成指定文本。

引擎：coqui-tts 的 XTTS-v2（xtts_v2）。支持中文等多语言，参考音频约 6–30 秒即可。
首次加载会自动下载模型（约 1.8GB）到 ~/.local/share/tts/，之后离线可用。
推理设备优先 MPS（Apple Silicon），退回 CPU。
"""
import os
from pathlib import Path

# coqui-tts 0.29 首次加载会交互询问 CPML 非商业许可，提前同意避免服务内卡住
os.environ.setdefault("COQUI_TOS_AGREED", "1")

import torch

MODEL = "tts_models/multilingual/multi-dataset/xtts_v2"


class VoiceCloner:
    def __init__(self):
        from TTS.api import TTS
        device = "mps" if torch.backends.mps.is_available() else "cpu"
        self.device = device
        # XTTS-v2 支持通过 speaker_wav 做零样本克隆
        self.tts = TTS(model_name=MODEL, progress_bar=False, gpu=(device == "cuda"))
        # coqui-tts 在 MPS 上需手动切换；CPU 保持默认
        if device == "mps":
            try:
                self.tts.to("mps")
            except Exception:  # noqa - MPS 不支持时退回 CPU
                self.device = "cpu"

    def synthesize(self, text: str, reference_wav: str,
                   language: str = "zh", out_dir: str | Path = ".") -> str:
        text = (text or "").strip()
        if not text:
            raise ValueError("合成文本不能为空")
        if not Path(reference_wav).exists():
            raise ValueError("参考音频不存在")
        # coqui-tts 0.29 中文语言代码是 zh-cn
        lang = "zh-cn" if language in ("zh", "cn", "chi", "chinese", "zh-cn") else language
        out = Path(out_dir) / "clone.wav"
        self.tts.tts_to_file(
            text=text,
            speaker_wav=reference_wav,
            language=lang,
            file_path=str(out),
        )
        if not out.exists() or out.stat().st_size == 0:
            raise RuntimeError("合成结果为空")
        return str(out)
