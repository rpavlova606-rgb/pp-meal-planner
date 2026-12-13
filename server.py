#!/usr/bin/env python3
"""Local Wi-Fi static server for opening PP Meal Planner on a mobile phone."""

import http.server
import json
import os
import socket
import socketserver
import sys


APP_DIR = os.path.dirname(os.path.abspath(__file__))

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


def _ip_priority(ip: str) -> tuple:
    """Rank IPv4 addresses so real home Wi-Fi LAN IPs come before VPN/virtual adapters."""
    parts = ip.split(".")
    if len(parts) == 4:
        try:
            a, b = int(parts[0]), int(parts[1])
        except ValueError:
            return (99, ip)
        if a == 192 and b == 168:
            return (0, ip)
        if a == 10:
            return (1, ip)
        if a == 172 and 16 <= b <= 31:
            return (2, ip)
    return (3, ip)


def get_lan_ips() -> list:
    """Collect and rank all non-loopback, non-link-local IPv4 addresses on this machine."""
    found = set()

    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and not ip.startswith("169.254."):
                found.add(ip)
    except OSError:
        pass

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        ip = sock.getsockname()[0]
        if ip and not ip.startswith("127.") and not ip.startswith("169.254."):
            found.add(ip)
    except OSError:
        pass
    finally:
        sock.close()

    if not found:
        return ["127.0.0.1"]

    return sorted(found, key=_ip_priority)


def get_lan_ip() -> str:
    """Return the highest-priority LAN IPv4 address for Wi-Fi access from a phone."""
    return get_lan_ips()[0]


class PPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=APP_DIR, **kwargs)

    def guess_type(self, path: str) -> str:
        base = os.path.basename(path).lower()
        if base == "manifest.json":
            return "application/manifest+json; charset=utf-8"
        _, ext = os.path.splitext(base)
        if ext in MIME_TYPES:
            return MIME_TYPES[ext]
        return super().guess_type(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/network-info":
            all_ips = get_lan_ips()
            primary_ip = all_ips[0]
            port = self.server.server_address[1]
            payload = {
                "ip": primary_ip,
                "port": port,
                "url": f"http://{primary_ip}:{port}",
                "all_urls": [f"http://{ip}:{port}" for ip in all_ips],
            }
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        super().do_GET()

    def log_message(self, format, *args):
        sys.stdout.write("[HTTP] " + (format % args) + "\n")


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8080"))
    all_ips = get_lan_ips()
    primary_ip = all_ips[0]

    with ReusableTCPServer(("0.0.0.0", port), PPRequestHandler) as httpd:
        url = f"http://{primary_ip}:{port}"
        print("=" * 60)
        print("  ПП Меню — сервер для телефона запущен!")
        print("=" * 60)
        print(f"  Откройте на телефоне (домашний Wi-Fi): {url}")
        print(f"  Локально на этом ПК:                   http://127.0.0.1:{port}")
        if len(all_ips) > 1:
            print("-" * 60)
            print("  Дополнительные сетевые адреса (VPN / другие адаптеры):")
            for extra_ip in all_ips[1:]:
                print(f"    http://{extra_ip}:{port}")
            print("  Подсказка: если на ПК включен VPN (например, happ-xray),")
            print("  для телефона в домашнем Wi-Fi используйте адрес 192.168.x.x.")
        print("-" * 60)
        print("  Нажмите Ctrl+C, чтобы остановить сервер.")
        print("=" * 60)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nСервер остановлен.")


if __name__ == "__main__":
    main()
