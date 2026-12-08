"""
server.py - Local development server for ISP Suite.

Why this file exists:
Some Windows machines map ".html" to "text/plain" in the registry. When that
happens, browsers show the raw HTML source instead of the rendered page.
This server forces the correct Content-Type for every file type the project
uses, so pages always render.

Run it from the project folder:
    python server.py
Then open http://localhost:8000/
"""
import http.server
import socketserver
import mimetypes
import os
import sys

PORT = int(os.environ.get("PORT", "8000"))

# Explicit MIME types. Browsers depend on these to render pages correctly.
MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".json": "application/json; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
}


class ISPRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Serves files with the correct Content-Type and no caching during development."""

    extensions_map = {}  # Disable the system registry lookup entirely

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in MIME_TYPES:
            return MIME_TYPES[ext]
        return mimetypes.guess_type(path)[0] or "application/octet-stream"

    def end_headers(self):
        # Development-friendly: always fetch fresh files after you edit them
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), ISPRequestHandler) as httpd:
        print(f"ISP Suite running at http://localhost:{PORT}/  (Ctrl+C to stop)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")