"""测试脚本：测试 resolve 解析函数
用法: python test_resolve.py <抖音分享链接>
"""
import sys
import os
import json
import asyncio
from datetime import datetime

# 确保可以导入 resolve 模块
sys.path.insert(0, os.path.dirname(__file__))

from resolve import resolve


async def test(url: str):
    print("=" * 60)
    print(f"测试时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"入参 URL: {url}")
    print("-" * 60)

    result = await resolve(url)

    success = bool(result.get("video_url"))
    print(f"解析结果: {'成功' if success else '失败'}")
    print(f"标题:     {result.get('title', '')}")
    print(f"作者:     {result.get('author', '')}")
    print(f"封面:     {result.get('cover_url', '')}")
    print(f"视频URL:  {result.get('video_url', '')}")
    print("=" * 60)

    return result


def main():
    if len(sys.argv) < 2:
        print("用法: python test_resolve.py <抖音分享链接>")
        print("示例: python test_resolve.py https://v.douyin.com/xxxxx/")
        sys.exit(1)

    url = sys.argv[1]
    try:
        asyncio.run(test(url))
    except Exception as e:
        print(f"\n解析异常: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
