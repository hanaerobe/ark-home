#!/usr/bin/env python3
"""Tiny local preview server for 蔚蓝之家 (no third-party dependencies).

Usage:  py -3 serve.py 8766
The larger listen backlog avoids local browser "connection refused" noise when
the page loads many assets (theme sprites, cursor SVGs, click FX chunks) at once.
"""

from __future__ import annotations

import argparse
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class PreviewServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 256


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description="蔚蓝之家本地预览服务器")
    parser.add_argument("port", nargs="?", type=int, default=8766)
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()
    root = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(PreviewHandler, directory=root)
    server = PreviewServer((args.bind, args.port), handler)
    print(f"蔚蓝之家本地预览：http://{args.bind}:{args.port}/")
    print("按 Ctrl+C 停止服务器")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
