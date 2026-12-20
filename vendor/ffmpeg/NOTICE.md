# ffmpeg.wasm 引擎说明

本目录的音频转换引擎来自 [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm)，在浏览器本机完成解码与转码，音乐文件不上传服务器。

## 版本

| 组件 | 版本 | 许可证 |
| --- | --- | --- |
| @ffmpeg/ffmpeg（ffmpeg.js、814.ffmpeg.js） | 0.12.10 | MIT |
| @ffmpeg/core（ffmpeg-core.js、ffmpeg-core.wasm） | 0.12.10 | GPL-2.0-or-later |

## 许可证全文

- `@ffmpeg/ffmpeg` 的 MIT 许可见 [LICENSE-MIT](LICENSE-MIT)。
- `@ffmpeg/core` 的 GPL v2 许可见 [COPYING.GPLv2](COPYING.GPLv2)。

ffmpeg.wasm 项目：`https://github.com/ffmpegwasm/ffmpeg.wasm`

Core 包声明：`"license": "GPL-2.0-or-later"`；ffmpeg 包声明：`"license": "MIT"`。

## 说明

- `ffmpeg-core.wasm` 为 FFmpeg 编译产物，采用 LGPL/GPL 组件，按 GPL-2.0-or-later 分发。
- 本项目以静态文件方式原样分发上述未修改的构建产物，未对引擎源码做改动。
- 音频转换在浏览器内完成，不依赖后端服务；不支持 NCM / QMC / KGM 等会员加密格式。
