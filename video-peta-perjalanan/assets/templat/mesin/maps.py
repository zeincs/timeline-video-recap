"""Baca hasil ekspor Google Maps (.json) menjadi daftar kota yang disinggahi. Semua diproses di komputer ini.
Bentuk yang dikenali: Timeline Android, Timeline iPhone, Takeout lama (Semantic Location History),
Records.json, dan tempat tersimpan (GeoJSON)."""
import json, math, re
from datetime import datetime, timedelta, timezone

GERAK = {"pesawat": "FLYING", "kereta": "TRAIN SUBWAY TRAM", "bis": "BUS", "kapal": "FERRY BOAT SAILING"}
DEKAT, JAM = 60, 4  # km ke kota terdekat; lama singgah minimal


def km(a, b): return 111.2 * math.hypot((a[1] - b[1]) * math.cos(math.radians((a[0] + b[0]) / 2)), a[0] - b[0])


def titik(x):
    """'25.0°, 55.4°' | 'geo:25.0,55.4' | {latLng} | {latitudeE7, longitudeE7} -> (lintang, bujur)"""
    if isinstance(x, dict):
        for a, b in (("latitudeE7", "longitudeE7"), ("latE7", "lngE7")):
            if a in x and b in x: return x[a] / 1e7, x[b] / 1e7
        return next((t for t in (titik(x.get(k)) for k in ("latLng", "LatLng", "placeLocation", "location")) if t), None)
    a = re.findall(r"-?\d+(?:\.\d+)?", x) if isinstance(x, str) else []
    return (float(a[0]), float(a[1])) if len(a) >= 2 else None


def waktu(s):
    if not s: return None
    if re.fullmatch(r"\d{12,}", str(s)): return datetime.fromtimestamp(int(s) / 1000, timezone.utc)
    s = re.sub(r"(\.\d{1,6})\d*", lambda m: m[1].ljust(7, "0"), str(s)).replace("Z", "+00:00")
    t = datetime.fromisoformat(s)
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def moda(s):
    s = (s or "").upper().replace(" ", "_")
    return next((m for m, k in GERAK.items() if any(x in s for x in k.split())), "mobil")


def baca(berkas):
    """-> (jenis, kunjungan[(mulai, selesai, titik, nama)], gerak[(mulai, selesai, moda, meter)])"""
    with open(berkas, encoding="utf-8-sig") as f: d = json.load(f)
    V, G = [], []
    seg = d.get("semanticSegments") if isinstance(d, dict) else d if isinstance(d, list) else None
    if seg is not None:
        for s in seg:
            if not isinstance(s, dict): continue
            a, b = waktu(s.get("startTime")), waktu(s.get("endTime"))
            if "visit" in s:
                v = s["visit"]; p = titik((v.get("topCandidate") or {}).get("placeLocation"))
                if p and a and b and not int(v.get("hierarchyLevel") or 0): V.append((a, b, p, ""))
            elif "activity" in s and a and b:
                v = s["activity"]; G.append((a, b, moda((v.get("topCandidate") or {}).get("type")), float(v.get("distanceMeters") or 0)))
        return "timeline", V, G
    if "timelineObjects" in d:
        for o in d["timelineObjects"]:
            v = o.get("placeVisit") or o.get("activitySegment") or {}; w = v.get("duration") or {}
            a, b = (waktu(w.get(k) or w.get(k + "Ms")) for k in ("startTimestamp", "endTimestamp"))
            if not (a and b): continue
            if "placeVisit" in o:
                q = v.get("location") or {}; p = titik(q)
                if p: V.append((a, b, p, q.get("name") or q.get("address") or ""))
            else: G.append((a, b, moda(v.get("activityType")), float(v.get("distance") or 0)))
        return "timeline", V, G
    if "locations" in d:  # titik mentah: dua titik berdekatan dianggap tetap di tempat
        P = sorted((t, p) for t, p in ((waktu(q.get("timestamp") or q.get("timestampMs")), titik(q)) for q in d["locations"]) if t and p)
        for (a, p), (b, q) in zip(P, P[1:]):
            if b - a < timedelta(hours=14) and km(p, q) < 5: V.append((a, b, p, ""))
        return "timeline", V, G
    if d.get("type") == "FeatureCollection":
        for i, f in enumerate(d["features"]):
            c, q = (f.get("geometry") or {}).get("coordinates"), f.get("properties") or {}; lok = q.get("location") or q.get("Location") or {}
            if not c or (abs(c[0]) < .001 and abs(c[1]) < .001): continue
            t = waktu(q.get("date") or q.get("Published")) or datetime(2000, 1, 1, tzinfo=timezone.utc) + timedelta(minutes=i)
            V.append((t, t, (c[1], c[0]), lok.get("name") or q.get("Title") or lok.get("address") or ""))
        return "tersimpan", V, G
    raise ValueError("Isi JSON ini bukan ekspor Google Maps yang dikenali.")


def singgah(V, G, kota, jam=JAM):
    """Gabungkan kunjungan per kota. kota: [(nama, (lintang, bujur))]. -> (dipakai, terlalu sebentar)"""
    asing, S = [], []
    for a, b, p, nama in sorted(V, key=lambda v: v[:2]):
        n, j = min(((n, km(p, q)) for n, q in kota), key=lambda x: x[1])
        if j > DEKAT:
            i = next((i for i, (q, _) in enumerate(asing) if km(p, q) < 40), None)
            if i is None: i = len(asing); asing.append([p, nama])
            elif not asing[i][1]: asing[i][1] = nama
            n = ("?", i)
        if S and S[-1]["n"] == n: S[-1]["b"] = max(S[-1]["b"], b); S[-1]["lama"] += b - a
        else: S.append({"n": n, "a": a, "b": b, "lama": b - a})
    for s in S:
        if isinstance(s["n"], tuple): s["asing"] = asing[s["n"][1]]
    def gabung(L):
        o = []
        for s in L:
            if o and o[-1]["n"] == s["n"]: o[-1]["b"] = s["b"]; o[-1]["lama"] += s["lama"]
            else: o.append(dict(s))
        return o
    cukup = lambda s: s["lama"] >= timedelta(hours=jam)
    pakai = gabung([s for s in S if cukup(s)]); ada = {str(s["n"]) for s in pakai}
    sebentar = [s for s in S if not cukup(s) and str(s["n"]) not in ada and s["lama"] >= timedelta(minutes=30)]
    for x, y in zip(pakai, pakai[1:]):  # kendaraan dengan jarak terjauh di antara dua kota
        m = {}
        for a, b, k, d in G:
            if a >= x["b"] - timedelta(hours=1) and b <= y["a"] + timedelta(hours=1): m[k] = m.get(k, 0) + d
        y["m"] = max(m, key=m.get) if m and max(m.values()) > 5000 else None
    return pakai, sebentar


def perjalanan(S):
    """Rumah = kota dengan waktu terlama. Perjalanan = rentang meninggalkan rumah minimal satu malam."""
    lama = {}
    for s in S: lama[str(s["n"])] = lama.get(str(s["n"]), timedelta()) + s["lama"]
    rumah = max(lama, key=lama.get); T, i = [], 0
    while i < len(S):
        if str(S[i]["n"]) == rumah: i += 1; continue
        j = i
        while j + 1 < len(S) and str(S[j + 1]["n"]) != rumah: j += 1
        if S[j]["b"] - S[i]["a"] >= timedelta(hours=20): T.append((max(i - 1, 0), min(j + 1, len(S) - 1)))
        i = j + 1
    return rumah, T
