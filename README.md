# Zotero Image Uploader

A Zotero 7/8 plugin that automatically uploads PDF image/area annotations to your image host via [PicList](https://piclist.cn/) (or [PicGo](https://picgo.github.io/PicGo-Doc/)), and writes the Markdown image link back into the annotation comment.

## Features

- **Auto Upload** — When you create an image/area annotation in a PDF, the plugin automatically uploads it and writes `![annotation](url)` to the comment
- **Right-click Upload** — Right-click any image annotation in the PDF reader → "Upload to Image Host" for manual upload
- **Zero Config** — No API keys or image host settings needed in the plugin. All upload configuration is handled by PicList
- **Works with Any Image Host** — Alibaba Cloud OSS, Tencent COS, Qiniu, S3, Imgur, GitHub, etc. — whatever PicList supports

## Requirements

- **Zotero 7 or 8**
- **[PicList](https://piclist.cn/)** (recommended) or [PicGo](https://picgo.github.io/PicGo-Doc/) running in the background
  - PicList's built-in server must be enabled (enabled by default, port `36677`)
  - An image host must be configured in PicList

## Installation

1. Download the latest `.xpi` file from [Releases](https://github.com/Invincible-Dhh/zotero-image-uploader/releases)
2. In Zotero: Tools → Add-ons → ⚙️ → Install Add-on From File → select the `.xpi`
3. Restart Zotero

## How It Works

```
Zotero (new annotation) → Plugin finds cached image → HTTP POST to PicList → PicList uploads to your image host → Plugin writes URL to annotation comment
```

The plugin communicates with PicList via its local HTTP server (`http://127.0.0.1:36677/upload`). This is the same mechanism used by Typora, Obsidian, and other editors.

## Usage

### Automatic Upload
1. Make sure PicList is running
2. Open a PDF in Zotero
3. Use the area selection tool to create an image annotation
4. The image is automatically uploaded and the link appears in the annotation comment

### Manual Upload
1. Right-click an existing image annotation in the PDF reader
2. Select "Upload to Image Host" (上传到图床)

## FAQ

**Q: Do I need to configure API keys in the plugin?**
A: No. All image host configuration (API keys, bucket, region, etc.) is done in PicList. The plugin just sends files to PicList's local server.

**Q: What if PicList is not running?**
A: The upload will fail with an error notification. Just start PicList and try again (right-click → Upload).

**Q: Can I use PicGo instead of PicList?**
A: Yes. PicGo uses the same server API on the same default port (36677).

**Q: What image hosts are supported?**
A: Any host supported by PicList/PicGo, including: Alibaba Cloud OSS, Tencent COS, Qiniu, Upyun, GitHub, Imgur, S3-compatible, SFTP, and more.

## License

MIT
