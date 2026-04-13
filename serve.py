import http.server
import socketserver
import socket

PORT = 5000

class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

Handler = MyHTTPRequestHandler

def start_server(port):
    try:
        with socketserver.TCPServer(("", port), Handler) as httpd:
            print(f"Serving elghorghor at http://localhost:{port}")
            httpd.serve_forever()
    except OSError as e:
        if e.errno == 48: # Address already in use
            print(f"Port {port} is busy. Trying {port + 1}...")
            start_server(port + 1)
        else:
            raise e

if __name__ == "__main__":
    try:
        start_server(PORT)
    except KeyboardInterrupt:
        print("\nStopping server...")
