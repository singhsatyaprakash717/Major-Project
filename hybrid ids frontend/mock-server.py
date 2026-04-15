import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MOCK_DIR = os.path.join(BASE_DIR, "mock-data")

ROUTES = {
    "/api/stats":   "stats.json",
    "/api/alerts":  "alerts.json",
    "/api/traffic": "traffic.json",
    "/api/logs":    "logs.json",
}

class MockHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]

        if path in ROUTES:
            file_path = os.path.join(MOCK_DIR, ROUTES[path])
            with open(file_path, "r", encoding="utf-8") as f:
                body = f.read().encode("utf-8")

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def log_message(self, fmt, *args):
        print(f"[mock-server] {self.address_string()} - {fmt % args}")

if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 5000), MockHandler)
    print("[mock-server] Running on http://localhost:5000")
    print("[mock-server] Serving routes:", list(ROUTES.keys()))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[mock-server] Stopped.")
        server.server_close()

        
