from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os
os.chdir('public')
class Files(SimpleHTTPRequestHandler):
    def end_headers(self):
        name=self.path.split('?')[0]
        if name in ['/videos/Pelagos-vertical.mp4','/videos/Pelagos-horizontal.mp4','/videos/Pelagos-videos.zip']:
            self.send_header('Content-Disposition','attachment; filename="'+os.path.basename(name)+'"')
        super().end_headers()
ThreadingHTTPServer(('0.0.0.0',3000),Files).serve_forever()
