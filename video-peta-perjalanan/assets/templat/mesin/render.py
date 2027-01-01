"""Render komposisi lewat Chrome headless + ffmpeg, tanpa Node.
  python render.py still 1,4,8 FOLDER     gambar contoh pada detik tertentu
  python render.py ikon a,b FOLDER         bangunan dari dekat, 12 per gambar
  python render.py musik                  buat musik.wav
  python render.py render HASIL.mp4 [FRAME]       video penuh 30 fps, 1920x1080 atau 1080x1920
"""
import functools, http.server, json, pathlib, subprocess, sys, tempfile, threading, time
from urllib.parse import parse_qs, urlparse

D = pathlib.Path(__file__).resolve().parent
CHROME = next((p for p in (r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe") if pathlib.Path(p).exists()), None)
if not CHROME: sys.exit("Google Chrome tidak ditemukan.")
mode, arg = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "")
if sys.platform == "win32":  # komputer jangan tidur selama program ini berjalan
    import ctypes; ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
done, ff, t0, gagal, detak = threading.Event(), None, time.time(), [], [time.time()]

DARI = int(sys.argv[3]) if mode == "render" and len(sys.argv) > 3 else 0  # mulai dari frame ini
kunci, berikut = threading.Lock(), [DARI]
RUTE = json.loads((D / "rute.json").read_text(encoding="utf-8")) if mode != "ikon" else {"T": 0}; T = RUTE["T"]; UKURAN = "1080,1920" if RUTE.get("rasio") == "9:16" else "1920,1080"; N = round(T * 30)


class S(http.server.ThreadingHTTPServer):
    request_queue_size = 128

    def handle_error(self, *a): pass  # Chrome menutup koneksi saat selesai


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    protocol_version = "HTTP/1.1"  # koneksi dipakai ulang

    def log_message(self, *a): pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        u = urlparse(self.path); q = parse_qs(u.query); detak[0] = time.time()
        if u.path == "/log":
            m = body.decode("utf-8", "replace"); print(m, flush=True)
            if m.startswith(("ERROR", "REJECT", "MUSIK")): gagal.append(m); done.set()
        elif u.path == "/still": (pathlib.Path(sys.argv[3]) / f"s{float(q['t'][0]):07.3f}.jpg").write_bytes(body)
        elif u.path == "/wav": (D / "musik.wav").write_bytes(body)
        elif u.path == "/frame":
            i = int(q["i"][0])
            with kunci:  # kiriman ulang tidak boleh menggandakan frame
                if i == berikut[0]: ff.stdin.write(body); berikut[0] += 1
            if i % 150 == 0: print(f"  {i * 100 // N}% ({time.time() - t0:.0f} detik)", flush=True)
        elif u.path == "/done": done.set()
        self.send_response(204); self.end_headers()


srv = S(("127.0.0.1", 0), functools.partial(H, directory=str(D)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
page = {"still": f"index.html?still={arg}", "render": f"index.html?render=1&fps=30&dari={DARI}", "musik": "musik.html", "ikon": f"ikon.html?n={arg}"}[mode]
if mode == "render":
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "30", "-i", "-",
        "-i", str(D / "musik.wav"), "-map", "0:v", "-map", "1:a", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:a", "aac", "-b:a", "256k", "-t", str(T - DARI / 30), "-movflags", "+faststart", arg], stdin=subprocess.PIPE)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
    ch = subprocess.Popen([CHROME, "--headless=new", f"--user-data-dir={prof}", "--no-first-run", "--use-angle=d3d11", "--ignore-gpu-blocklist",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding", f"--window-size={UKURAN}",
        f"http://127.0.0.1:{srv.server_port}/{page}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    while not done.wait(1) and time.time() - detak[0] < 45 and (mode != "musik" or time.time() - t0 < 400): pass  # berhenti bila 45 detik tanpa kabar
    ok = done.is_set() and not gagal and (mode != "render" or berikut[0] == N)
    ch.terminate(); ch.wait()
if ff: ff.stdin.close(); ff.wait()
print("selesai" if ok else "GAGAL", f"{time.time() - t0:.0f} dtk")
sys.exit(0 if ok else 1)
