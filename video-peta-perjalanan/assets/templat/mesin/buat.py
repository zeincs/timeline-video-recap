"""Baca timeline.txt, susun jadwal, lalu buat pratinjau atau video.
  python mesin/buat.py cek      periksa ketikan + pratinjau.jpg
  python mesin/buat.py video    musik + video penuh
  python mesin/buat.py judul VIDEO.mp4   ganti judul saja: hanya penutup yang dirender ulang (rute dan durasi harus sama)
  python mesin/buat.py baca     periksa ketikan saja
  python mesin/buat.py saran    rekomendasi durasi menurut jumlah tempat
  python mesin/buat.py maps FILE.json               daftar perjalanan di ekspor Google Maps
  python mesin/buat.py maps FILE.json 3             pakai perjalanan nomor 3
  python mesin/buat.py maps FILE.json 2026-09-16 2026-11-05   pakai rentang tanggal
  python mesin/buat.py ikon nama1,nama2     gambar bangunan dari dekat ke ikon-1.jpg (tanpa nama = semua)
"""
import difflib, json, math, os, pathlib, re, shutil, subprocess, sys, tempfile
from datetime import date

D = pathlib.Path(__file__).resolve().parent
ROOT = D.parent
MODE = {"mobil": "mobil", "bus": "bis", "bis": "bis", "motor": "mobil", "kereta": "kereta", "darat": "mobil",
        "pesawat": "pesawat", "terbang": "pesawat", "kapal": "kapal", "feri": "kapal", "ferry": "kapal", "laut": "kapal"}
IKON = {"piramida", "mercusuar", "kastil", "maroko", "gedung", "masjid", "kampung", "pantai", "gunung", "candi", "menara"}
BANGUNAN = set(re.findall(r"^  (\w+)\(k\)", "\n".join((D / f).read_text(encoding="utf-8") for f in ("models.js", "ikon.js")), re.M))


# nama negara yang sama walau ditulis berbeda; Inggris dan Skotlandia = satu negara, Britania Raya
SAMA = {"uk": "inggris skotlandia scotlandia scotland england wales irlandiautara britaniaraya unitedkingdom greatbritain", "uea": "uae unitedarabemirates uniemiratarab", "mesir": "egypt",
        "turki": "turkey turkiye", "maroko": "morocco", "arabsaudi": "saudi saudiarabia ksa", "singapura": "singapore", "jepang": "japan", "korea": "koreaselatan southkorea", "belanda": "netherlands",
        "prancis": "perancis france", "jerman": "germany", "swiss": "switzerland", "italia": "italy", "spanyol": "spain", "yordania": "jordan", "amerika": "amerikaserikat as usa us", "filipina": "philippines", "cina": "china tiongkok"}


def norm(s): return re.sub(r"[^a-z0-9]", "", s.lower())


def negara_kota():
    N = {}
    for b in (D / "negara.txt").read_text(encoding="utf-8").splitlines():
        if b.strip() and not b.startswith("#"):
            n, _, k = b.partition(":"); N.update({norm(x): n.strip() for x in k.split(",")})
    return N


def daftar():
    K = {}
    for b in (D / "kota.txt").read_text(encoding="utf-8").splitlines():
        if not b.strip() or b.startswith("#"): continue
        nama, lat, lon, ikon, *khusus = [x.strip() for x in b.split(";")]
        names = nama.split("/")
        q = {"n": names[0], "p": [float(lon), float(lat)], "ikon": ikon.partition(":")[0]}
        if q["ikon"] not in BANGUNAN: sys.exit(f"kota.txt: bangunan '{q['ikon']}' untuk {names[0]} tidak ada di models.js atau ikon.js.")
        if ":" in ikon: q["jenis"] = ikon.partition(":")[2]
        if khusus: q["l"] = [float(khusus[1]), float(khusus[0])]; q["s"] = float(khusus[2])
        for n in names: K[norm(n)] = (norm(names[0]), q)
    return K


def baca():
    K, judul, durasi, stops, kota, salah = daftar(), "Perjalanan Saya", None, [], {}, []; ringkas, rasio, N = "otomatis", "16:9", negara_kota()
    for no, b in enumerate((ROOT / "timeline.txt").read_text(encoding="utf-8-sig", errors="replace").splitlines(), 1):
        b = b.strip()
        if not b or b.startswith("#"): continue
        m = re.match(r"(judul|durasi|ringkasan|rasio)\s*:\s*(.*)$", b, re.I)
        if m:
            if m[1].lower() == "judul": judul = m[2].strip() or judul
            elif m[1].lower() == "ringkasan": ringkas = m[2].strip().lower()
            elif m[1].lower() == "rasio":
                a = re.sub(r"[^\da-z]+", ":", m[2].strip().lower())
                rasio = "tanya" if a.startswith("tanya") else "9:16" if a.startswith(("9:16", "9:6", "tegak", "portrait", "vertikal")) else "16:9" if a.startswith(("16:9", "mendatar", "landscape", "horizontal")) else None
                if not rasio: salah.append(f"Baris {no}: rasio '{m[2]}' tidak dikenali. Pilihan: 16:9 atau 9:16."); rasio = "16:9"
            else:
                a = re.search(r"\d+", m[2]); durasi = int(a[0]) if a else "tanya" if m[2].strip().lower() == "tanya" else None
            continue
        kolom = [x.strip() for x in b.split("|")]
        nama, _, koor = kolom[0].partition("@"); nama, _, negara = (x.strip() for x in nama.partition(","))
        tgl, mode, ikon = "", None, None
        for x in kolom[1:]:
            w = norm(x)
            if w in MODE: mode = MODE[w]
            elif w.startswith("ikon"):
                ikon = w[4:]
                if ikon not in BANGUNAN: salah.append(f"Baris {no}: ikon '{ikon}' tidak ada. Pilihan umum: {', '.join(sorted(IKON))}. Nama bangunan khas lain ada di kota.txt."); ikon = None
            elif x and tgl: salah.append(f"Baris {no}: '{x}' tidak dikenali. Kendaraan yang bisa: mobil, bis, kereta, pesawat, kapal.")
            elif x: tgl = x
        if koor:
            a = re.findall(r"-?\d+(?:\.\d+)?", koor)
            if len(a) != 2 or abs(float(a[0])) > 75 or abs(float(a[1])) > 180:
                salah.append(f"Baris {no}: koordinat '{koor.strip()}' harus berbentuk lintang, bujur. Contoh: @ -7.98, 112.63"); continue
            k, q = norm(nama) or f"titik{no}", {"n": nama, "p": [float(a[1]), float(a[0])], "ikon": "kampung"}
            k = "x" + k
        elif norm(nama) in K: k, q = K[norm(nama)]; q = dict(q)
        else:
            mirip = [K[x][1]["n"] for x in difflib.get_close_matches(norm(nama), K, 3, .68)]
            salah.append(f"Baris {no}: kota '{nama}' belum ada di daftar." + (f" Maksudnya {' / '.join(dict.fromkeys(mirip))}?" if mirip else "")
                         + f" Atau tulis koordinatnya: {nama} @ lintang, bujur"); continue
        if stops and stops[-1]["k"] == k: salah.append(f"Baris {no}: '{nama}' sama dengan baris sebelumnya. Gabungkan tanggalnya jadi satu baris."); continue
        if k not in kota: kota[k] = q
        if ikon: kota[k]["ikon"] = ikon; kota[k].pop("jenis", None); kota[k].pop("l", None); kota[k].pop("s", None)
        stops.append({"k": k, "n": nama, "d": tgl or negara, "m": mode, "g": norm(negara) or ("" if koor else norm(N.get(k, "Indonesia")))})
    if len(stops) < 2 and not salah: salah.append("Minimal tulis dua tempat.")
    if salah:
        print("\nADA YANG PERLU DIPERBAIKI di timeline.txt:\n"); [print(" -", s) for s in salah]; sys.exit(2)
    if ringkas in ("tidak", "kosong", "-", "tanpa"): R = []
    elif re.search(r"\d", ringkas): R = [[int(a), b.strip().title()] for a, b in re.findall(r"(\d+)\s*([^\d,]+)", ringkas)]
    else:
        negara = {next((k for k, v in SAMA.items() if s["g"] == k or s["g"] in v.split()), s["g"]) for s in stops}
        R = [[len(kota), "Kota"]]
        if "" in negara: print("CATATAN: jumlah negara tidak ditampilkan karena ada kota tanpa nama negara. Tulis misalnya: Cairo, Mesir")
        else: R.insert(0, [len(negara), "Negara"])
    return judul, durasi, stops, kota, R, rasio


AWAL, SINGGAH, AKHIR = 1.5, 1.35, 8.0  # detik pada tempo normal


def hitung(stops, kota):
    kaki = []
    for a, b in zip(stops, stops[1:]):
        p, q = kota[a["k"]]["p"], kota[b["k"]]["p"]
        der = math.hypot(p[0] - q[0], p[1] - q[1])
        km = 111 * math.hypot((p[0] - q[0]) * math.cos(math.radians((p[1] + q[1]) / 2)), p[1] - q[1])
        m = b["m"] or ("pesawat" if km > 700 else "mobil")
        kaki.append((m, min(5.5, 2.8 + der * .035) if m == "pesawat" else min(3.4, 1.2 + der * .3)))
    return kaki, AWAL + sum(x[1] for x in kaki) + SINGGAH * len(kaki)


def saran(stops, kota):
    """(cepat, pas, santai) dalam detik, kelipatan 5. Tergantung jumlah tempat dan jauhnya perjalanan."""
    jalan = hitung(stops, kota)[1]
    c, p, s = (math.ceil(max((jalan * k + AKHIR) / 5 - .2, (jalan * .62 + AKHIR) / 5)) * 5 for k in (.68, .85, 1.1))
    p = max(p, c + 5); return c, p, max(s, p + 5)


def teks_saran(stops, kota):
    c, p, s = saran(stops, kota)
    return f"Saran durasi untuk {len(stops)} tempat: {p} detik (pas), {c} detik (cepat), {s} detik (santai)"


def jadwal(judul, durasi, stops, kota, ringkas, rasio):
    kaki, jalan = hitung(stops, kota)
    T = round((durasi or saran(stops, kota)[1]) / 2.5) * 2.5
    k = (T - AKHIR) / jalan
    if k < .6:
        print(f"\nDurasi {durasi} detik terlalu pendek untuk {len(stops)} tempat. Minimal {math.ceil((jalan * .6 + AKHIR) / 2.5) * 2.5:.0f} detik."); sys.exit(2)
    t, legs, S = AWAL * k, [], [[stops[0]["k"], .3, AWAL * k + .35]]
    for i, (m, d) in enumerate(kaki):
        a, b = t, t + d * k; t = b + SINGGAH * k
        legs.append({"a": a, "b": b, "dari": stops[i]["k"], "ke": stops[i + 1]["k"], "mode": m}); S.append([stops[i + 1]["k"], b - .2, t + .2])
    for s, q in zip(S, stops): s += [q["d"], q["n"]]
    R = {"judul": judul, "rasio": rasio, "ringkas": ringkas, "T": T, "te": T - AKHIR, "kota": kota, "legs": legs, "stops": S}
    (D / "rute.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    h = (D / "index.html").read_text(encoding="utf-8")
    h = re.sub(r'data-duration="[\d.]+"', f'data-duration="{T:g}"', h); h = re.sub(r"\{ t: [\d.]+, duration: [\d.]+,", f"{{ t: {T:g}, duration: {T:g},", h)
    (D / "index.html").write_text(h, encoding="utf-8")
    print(f"\n{judul}  ({T:g} detik, layar {rasio})\n")
    print(f"  {'mulai':9}{stops[0]['n']}  {stops[0]['d']}")
    for l, q in zip(legs, stops[1:]): print(f"  {l['mode']:9}{q['n']}  {q['d']}")
    if ringkas: print("\n  Ringkasan: " + ", ".join(f"{a} {b}" for a, b in ringkas))
    print("  " + teks_saran(stops, kota))
    print(flush=True)
    return R


def mesin(*a):
    r = subprocess.run([sys.executable, str(D / "render.py"), *map(str, a)]).returncode
    if r: print("\nGAGAL. Pesan kesalahannya ada di atas."); sys.exit(1)


def tulis(**isi):
    """Ganti baris pengaturan di timeline.txt; baris lain tidak disentuh."""
    f = ROOT / "timeline.txt"; s = f.read_text(encoding="utf-8-sig")
    for k, v in isi.items():
        k = k.capitalize(); baru, n = re.subn(rf"(?im)^{k}\s*:.*$", lambda m: f"{k}: {v}", s, count=1)
        s = baru if n else re.sub(r"(?im)^(Judul\s*:.*)$", lambda m: f"{m[1]}\n{k}: {v}", s, count=1) if re.search(r"(?im)^Judul\s*:", s) else f"{k}: {v}\n{s}"
    f.write_text(s, encoding="utf-8")


def pilih(tanya, isi, baku):
    while True:
        try: a = input(tanya).strip() or baku
        except EOFError: return None
        if a in isi: return isi[a]
        print("  Ketik salah satu:", ", ".join(isi))


def lengkapi(data):
    """Rasio atau durasi yang masih 'tanya' harus dipilih dulu oleh pengguna."""
    _, durasi, stops, kota, _, rasio = data; baru = {}
    if rasio != "tanya" and durasi != "tanya": return data
    c, p, s = saran(stops, kota)
    if rasio == "tanya":
        print("\nRasio layar?\n  1. 16:9 mendatar (YouTube, TV, laptop)\n  2. 9:16 tegak (Reels, TikTok, Shorts, Status WA)")
        baru["rasio"] = pilih("Pilih 1 atau 2 [1]: ", {"1": "16:9", "2": "9:16"}, "1")
    if durasi == "tanya":
        print(f"\nDurasi? Ada {len(stops)} tempat.\n  1. {p} detik, pas (disarankan)\n  2. {c} detik, cepat\n  3. {s} detik, santai")
        baru["durasi"] = pilih("Pilih 1, 2, atau 3 [1]: ", {"1": f"{p} detik", "2": f"{c} detik", "3": f"{s} detik"}, "1")
    if None in baru.values(): print("\n\nBELUM DIPILIH: " + " dan ".join(baru) + ". Tanyakan ke pengguna, lalu tulis di timeline.txt."); sys.exit(3)
    tulis(**baru); return baca()


def dari_maps(berkas, *mau):
    import maps
    K = {k: q for k, q in daftar().values()}; N = negara_kota()
    try: jenis, V, G = maps.baca(berkas)
    except (ValueError, AttributeError, KeyError, TypeError) as e: sys.exit(f"File ini tidak bisa dibaca sebagai ekspor Google Maps: {e}")
    if not V: sys.exit("Tidak ada kunjungan tempat di file ini.")
    S, sebentar = maps.singgah(V, G, [(k, (q["p"][1], q["p"][0])) for k, q in K.items()], maps.JAM if jenis == "timeline" else 0)
    if not S: sys.exit("Tidak ada tempat yang disinggahi cukup lama.")
    nama = lambda s: K[s["n"]]["n"] if isinstance(s["n"], str) else (re.sub(r"[|@#\n]", " ", s["asing"][1]).split(",")[0].strip() or "TEMPAT BELUM BERNAMA")
    tgl = lambda s: f"{s['a']:%Y-%m-%d} s/d {s['b']:%Y-%m-%d}"
    if jenis == "tersimpan": print("CATATAN: ini daftar tempat tersimpan, bukan riwayat perjalanan. Urutannya menurut waktu disimpan, jadi periksa lagi."); A, B = 0, len(S) - 1
    else:
        rumah, T = maps.perjalanan(S); print(f"\nIsi file: {S[0]['a']:%Y-%m-%d} s/d {S[-1]['b']:%Y-%m-%d}. Kota yang paling lama ditinggali: {K[rumah]['n'] if rumah in K else 'belum bernama'}\n")
        if not mau:
            for i, (a, b) in enumerate(T, 1): print(f"  {i}. {S[a]['b']:%Y-%m-%d} s/d {S[b]['a']:%Y-%m-%d}  ({b - a + 1} tempat)  " + " > ".join(nama(s) for s in S[a:b + 1]))
            if not T: print("  Tidak ada perjalanan menginap yang ditemukan. Pakai rentang tanggal.")
            n = pilih("\nPakai nomor berapa? ", {str(i): str(i) for i in range(1, len(T) + 1)}, "") if T else None
            if not n: print("\nPilih dengan menambahkan nomor, atau dua tanggal, di akhir perintah."); sys.exit(3)
            mau = (n,)
        if len(mau) == 1:
            if not mau[0].isdigit() or not 1 <= int(mau[0]) <= len(T): sys.exit(f"Nomor perjalanan harus 1 sampai {len(T)}.")
            A, B = T[int(mau[0]) - 1]
        else:
            try: d1, d2 = sorted(date.fromisoformat(x) for x in mau[:2])
            except ValueError: sys.exit("Tanggal harus berbentuk 2026-09-16.")
            ix = [i for i, s in enumerate(S) if s["a"].date() <= d2 and s["b"].date() >= d1]
            if not ix: sys.exit("Tidak ada tempat singgah di rentang tanggal itu.")
            A, B = ix[0], ix[-1]
    baris = []; batas = (S[A]["b"], S[B]["a"])
    for i, s in enumerate(S[A:B + 1]):
        if isinstance(s["n"], str): b = f"{K[s['n']]['n']}, {N.get(s['n'], 'Indonesia')}"
        else: p = s["asing"][0]; b = f"{nama(s)} @ {p[0]:.3f}, {p[1]:.3f}"
        baris.append(b + (f" | {s['m']}" if i and s.get("m") else "")); print(f"  {tgl(s)}  {baris[-1]}")
    lewat = [s for s in sebentar if batas[0] <= s["a"] <= batas[1]]
    if lewat: print(f"\nTidak dimasukkan karena singgah di bawah {maps.JAM} jam: " + ", ".join(dict.fromkeys(nama(s) for s in lewat)))
    if any("BELUM BERNAMA" in b for b in baris): print("\nADA TEMPAT BELUM BERNAMA: ganti dengan namanya di timeline.txt, atau hapus barisnya.")
    if len(baris) < 2: sys.exit("Hanya ada satu tempat di rentang itu.")
    f = ROOT / "timeline.txt"; lama = f.read_text(encoding="utf-8-sig"); c = ROOT / "timeline-sebelum-impor.txt"; i = 2
    while c.exists(): c = ROOT / f"timeline-sebelum-impor-{i}.txt"; i += 1
    c.write_text(lama, encoding="utf-8")
    tetap = [b for b in lama.splitlines() if b.startswith("#") and "---" not in b or re.match(r"(?i)(judul|ringkasan)\s*:", b) or not b.strip()]
    f.write_text("\n".join(tetap).strip() + "\n\n# --- Rute dari Google Maps ---\n" + "\n".join(baris) + "\n", encoding="utf-8")
    tulis(durasi="tanya", rasio="tanya"); print(f"\n{len(baris)} tempat ditulis ke timeline.txt. Isi sebelumnya disimpan di {c.name}.")


def ganti_penutup(R, lama, hasil):
    q = lambda *a: subprocess.run(["ffprobe", "-v", "error", "-of", "csv=p=0", *a, str(lama)], capture_output=True, text=True, check=True).stdout.split()
    if abs(float(q("-show_entries", "format=duration")[0]) - R["T"]) > .1: sys.exit("Durasi video lama berbeda dengan timeline. Jalankan: buat.py video")
    if q("-select_streams", "v", "-show_entries", "stream=width,height")[0].strip(",") != ("1080,1920" if R["rasio"] == "9:16" else "1920,1080"): sys.exit("Rasio video lama berbeda dengan timeline. Jalankan: buat.py video")
    kunci = [float(x.split(",")[0]) for x in q("-select_streams", "v", "-skip_frame", "nokey", "-show_entries", "frame=pts_time")]
    K = round(max(x for x in kunci if x <= R["te"] + 2) * 30)  # potong tepat di keyframe sebelum judul muncul
    with tempfile.TemporaryDirectory() as f:
        f = pathlib.Path(f); mesin("render", f / "b.mp4", K)
        ff = lambda *a: subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True)
        ff("-i", lama, "-map", "0:v", "-c", "copy", "-frames:v", K, f / "a.mp4"); ff("-i", f / "b.mp4", "-map", "0:v", "-c", "copy", f / "c.mp4")
        (f / "d.txt").write_text("file 'a.mp4'\nfile 'c.mp4'\n"); ff("-f", "concat", "-i", f / "d.txt", "-i", lama, "-map", "0:v", "-map", "1:a", "-c", "copy", "-movflags", "+faststart", hasil)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "cek"
    if mode == "maps": return dari_maps(*sys.argv[2:])
    if mode == "ikon":
        mau = sys.argv[2].split(",") if len(sys.argv) > 2 else sorted(BANGUNAN)
        if set(mau) - BANGUNAN: sys.exit("Bangunan tidak ada: " + ", ".join(sorted(set(mau) - BANGUNAN)))
        with tempfile.TemporaryDirectory() as f:
            mesin("ikon", ",".join(mau), f)
            for i, p in enumerate(sorted(pathlib.Path(f).glob("s*.jpg")), 1): shutil.copy(p, ROOT / f"ikon-{i}.jpg"); print(f"ikon-{i}.jpg")
        return
    if mode == "saran": _, _, stops, kota, _, _ = baca(); print(teks_saran(stops, kota)); return
    if mode != "baca" and not (shutil.which("ffmpeg") and shutil.which("ffprobe")): sys.exit("ffmpeg belum terpasang. Pasang dengan perintah: winget install Gyan.FFmpeg  lalu buka ulang jendelanya.")
    R = jadwal(*lengkapi(baca()))
    if mode == "cek":
        w = [min(s[1] + .9, R["te"]) for s in R["stops"]] + [(l["a"] + l["b"]) / 2 for l in R["legs"]] + [R["T"] - 1]
        w = sorted({round(x, 2) for x in w})
        with tempfile.TemporaryDirectory() as f:
            mesin("still", ",".join(map(str, w)), f)
            for i, p in enumerate(sorted(pathlib.Path(f).glob("s*.jpg"))): p.rename(pathlib.Path(f) / f"n{i:03}.jpg")
            tegak = R["rasio"] == "9:16"; kol = (5 if tegak else 3) if len(w) > 4 else 2
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(pathlib.Path(f) / "n%03d.jpg"), "-vf", f"scale={400 if tegak else 640}:-1,tile={kol}x{math.ceil(len(w) / kol)}:padding=6", "-frames:v", "1", "-update", "1", str(ROOT / "pratinjau.jpg")], check=True)
        print("\nPratinjau tersimpan: pratinjau.jpg")
    elif mode in ("video", "judul"):
        nama = re.sub(r'[<>:"/\\|?*]', "", re.sub(r"\s+/\s+", " - ", R["judul"])).strip(" .") or "video"; f = ROOT / f"{nama}.mp4"; i = 2
        while f.exists(): f = ROOT / f"{nama} ({i}).mp4"; i += 1
        sem = f.with_name("sedang-dibuat.mp4")
        if mode == "judul": ganti_penutup(R, pathlib.Path(sys.argv[2]), sem)
        else: mesin("musik"); mesin("render", sem)
        os.replace(sem, f)
        print(f"\nVideo jadi: {f.name}")


main()
