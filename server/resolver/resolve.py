"""抖音分享链接解析器——精简版
从 douyin-downloader 项目根目录运行，使用 CookieManager 加载 cookie
"""
import sys
import json
import asyncio
import os
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

# 强制 stdout 使用 UTF-8，解决 Windows 下 Node.js spawn 中文乱码
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

# 切换到 douyin-downloader 根目录
DOUYIN_DL_ROOT = Path(r"D:\project\douxue\douyin-downloader")
os.chdir(str(DOUYIN_DL_ROOT))
sys.path.insert(0, str(DOUYIN_DL_ROOT))

from core.api_client import DouyinAPIClient
from core.url_parser import URLParser
from auth.cookie_manager import CookieManager
from utils.cookie_utils import sanitize_cookies

LOG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "resolve.log")


def log_to_file(msg):
    """追加写入日志文件"""
    try:
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(msg + "\n")
    except Exception:
        pass


def extract_aweme_id(url: str) -> str | None:
    m = re.search(r"/video/(\d+)", url)
    if m:
        return m.group(1)
    m = re.search(r"modal_id=(\d+)", url)
    if m:
        return m.group(1)
    m = re.search(r"/(?:note|gallery|slides)/(\d+)", url)
    if m:
        return m.group(1)
    m = re.search(r"aweme_id=(\d+)", url)
    if m:
        return m.group(1)
    return None


def _is_watermarked(url: str) -> bool:
    hints = ("tplv-dy-water", "dy-water", "owner_watermark", "watermark_image", "watermark=1", "playwm")
    return any(h in url.lower() for h in hints)


def _extract_video_url(video: dict, client: DouyinAPIClient) -> str:
    """参照 downloader_base._build_no_watermark_url 逻辑提取可播放的视频URL"""
    # 优先从 bit_rate 多档率中选最高画质的 play_addr
    bit_rates = video.get("bit_rate")
    play_addr = {}
    if isinstance(bit_rates, list) and bit_rates:
        best = max(
            (e for e in bit_rates if isinstance(e, dict) and e.get("play_addr")),
            key=lambda e: int(e.get("bit_rate") or 0),
            default=None,
        )
        if best:
            play_addr = best.get("play_addr", {})

    if not play_addr:
        for key in ["play_addr_h264", "play_addr_265", "play_addr", "play_addr_256"]:
            addr = video.get(key)
            if isinstance(addr, dict) and addr.get("url_list"):
                play_addr = addr
                break

    if not play_addr:
        play_addr = video.get("download_addr", {})

    url_list = play_addr.get("url_list") or []
    if not url_list:
        return ""

    url_list = sorted(url_list, key=lambda u: 1 if _is_watermarked(u) else 0)

    watermarked = ""
    for candidate in url_list:
        if not isinstance(candidate, str) or not candidate:
            continue
        parsed = urlparse(candidate)

        if parsed.netloc.endswith("douyin.com"):
            if "X-Bogus=" not in candidate and "a_bogus=" not in candidate:
                try:
                    signed_url, _ = client.sign_url(candidate)
                    if not _is_watermarked(candidate):
                        return signed_url
                    if not watermarked:
                        watermarked = signed_url
                except Exception:
                    if not _is_watermarked(candidate):
                        watermarked = watermarked or candidate
                continue
            if _is_watermarked(candidate):
                watermarked = watermarked or candidate
                continue
            return candidate

        if _is_watermarked(candidate):
            watermarked = watermarked or candidate
            continue
        return candidate

    if watermarked:
        return watermarked

    uri = play_addr.get("uri") or video.get("vid") or video.get("download_addr", {}).get("uri")
    if uri:
        try:
            signed_url, _ = client.build_signed_path("/aweme/v1/play/", {
                "video_id": uri,
                "ratio": "1080p",
                "line": "0",
                "is_play_url": "1",
                "watermark": "0",
                "source": "PackSourceEnum_PUBLISH",
            })
            return signed_url
        except Exception:
            pass

    return ""


def load_cookies():
    """使用 CookieManager 加载 cookie，与下载器保持一致"""
    cm = CookieManager(str(DOUYIN_DL_ROOT / ".cookies.json"))
    cookies = cm.get_cookies()

    # 补上 msToken（如果为空，DouyinAPIClient 会自动生成）
    if not cookies.get("msToken"):
        cookies["msToken"] = ""

    # 验证必需 cookie
    required = ["ttwid", "odin_tt", "passport_csrf_token"]
    missing = [k for k in required if not cookies.get(k)]
    if missing:
        log_to_file(f"[WARN] Cookie 缺少: {missing}")

    return sanitize_cookies(cookies)


async def resolve(url: str) -> dict:
    result = {"title": "", "cover_url": "", "author": "", "video_url": ""}
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Step 1: Extract aweme_id
    aweme_id = extract_aweme_id(url)

    if not aweme_id:
        parsed = URLParser.parse(url)
        if parsed:
            aweme_id = parsed.get("aweme_id")

    if not aweme_id:
        import httpx
        try:
            resp = httpx.head(url, follow_redirects=True, timeout=10)
            final_url = str(resp.url)
            aweme_id = extract_aweme_id(final_url)
        except Exception:
            pass

    if not aweme_id:
        raise ValueError(f"无法从链接中提取视频ID: {url}")

    # Step 2: Load cookies
    cookies = load_cookies()

    # Step 3: Call API
    async with DouyinAPIClient(cookies=cookies) as client:
        detail = await client.get_video_detail(aweme_id, suppress_error=False)

        if not detail:
            raise ValueError(f"get_video_detail 返回空 (aweme_id={aweme_id})")

        result["title"] = detail.get("desc", "")
        result["author"] = (detail.get("author") or {}).get("nickname", "")

        cover = detail.get("video", {}).get("cover", {})
        cover_list = cover.get("url_list") or []
        if cover_list:
            result["cover_url"] = cover_list[0]
        if not result["cover_url"]:
            origin = detail.get("video", {}).get("origin_cover", {})
            origin_list = origin.get("url_list") or []
            if origin_list:
                result["cover_url"] = origin_list[0]

        result["video_url"] = _extract_video_url(detail.get("video", {}), client)

    log_to_file(f"[{ts}] 原始URL: {url}")
    log_to_file(f"[{ts}] 解析URL: {result['video_url'] or '(空)'}")

    return result


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "缺少分享链接参数"}, ensure_ascii=False))
        sys.exit(1)

    url = sys.argv[1]
    try:
        result = asyncio.run(resolve(url))
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_to_file(f"[{ts}] 原始URL: {url}")
        log_to_file(f"[{ts}] 解析失败: {e}")
        import traceback
        traceback.print_exc(file=sys.stderr)
        print(json.dumps({"error": str(e)}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
