"""Pindai semua frame: blok hitam dan lompatan gambar mendadak."""
import subprocess, sys
W, H = 64, 36
d = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
n = len(d) // (W * H); F = [d[i * W * H:(i + 1) * W * H] for i in range(n)]
bad = [(i, sum(p <= 17 for p in f)) for i, f in enumerate(F) if 18 <= i < n - 20 and sum(p <= 17 for p in f) >= 3]
diff = [0] + [sum(abs(a - b) for a, b in zip(F[i], F[i - 1])) / (W * H) for i in range(1, n)]
jump = [(i, round(diff[i], 1)) for i in range(20, n - 20) if diff[i] > 4 and diff[i] > 2.2 * (diff[i - 2] + diff[i + 2]) / 2]
print("frame", n, "| blok hitam:", [(i, round(i / 30, 2), c) for i, c in bad][:40], "| lompatan:", jump)
