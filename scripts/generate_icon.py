#!/usr/bin/env python3
"""Generate the 1024x1024 source icon used by the Tauri bundler."""
from pathlib import Path
import struct
import zlib

SIZE = 1024
OUT = Path(__file__).resolve().parents[1] / "src-tauri" / "icons" / "source.png"


def blend(dst, src):
    sr, sg, sb, sa = src
    dr, dg, db, da = dst
    if sa == 0:
        return dst
    if sa == 255:
        return (sr, sg, sb, 255)
    na = sa / 255.0
    oa = da / 255.0
    a = na + oa * (1 - na)
    r = (sr * na + dr * oa * (1 - na)) / a
    g = (sg * na + dg * oa * (1 - na)) / a
    b = (sb * na + db * oa * (1 - na)) / a
    return (int(r), int(g), int(b), int(a * 255))


def inside(poly, x, y):
    n = len(poly)
    c = False
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            c = not c
        j = i
    return c


def lerp(a, b, t):
    return a + (b - a) * t


rows = []
tab = [(118, 214), (438, 214), (516, 300), (118, 300)]
body = [(78, 296), (946, 296), (858, 872), (78, 872)]
fold = [(946, 296), (802, 296), (946, 440)]
shine = [(78, 296), (946, 296), (930, 330), (78, 330)]

for y in range(SIZE):
    row = bytearray()
    for x in range(SIZE):
        px = (0, 0, 0, 0)
        if inside(tab, x, y):
            t = max(0.0, min(1.0, (y - 214) / 86.0))
            px = blend(px, (int(lerp(255, 240, t)), int(lerp(196, 158, t)), int(lerp(48, 28, t)), 255))
        if inside(body, x, y):
            t = max(0.0, min(1.0, (y - 296) / 576.0))
            px = blend(px, (int(lerp(255, 255, t)), int(lerp(214, 178, t)), int(lerp(74, 22, t)), 255))
            edge = max(0.0, 1.0 - min(x - 78, 946 - x) / 26.0) if 78 <= x <= 946 else 0.0
            if edge > 0:
                px = blend(px, (255, 236, 140, int(90 * edge)))
        if inside(shine, x, y):
            px = blend(px, (255, 244, 190, 120))
        if inside(fold, x, y):
            t = max(0.0, min(1.0, (x - 802) / 144.0))
            px = blend(px, (int(lerp(232, 198, t)), int(lerp(158, 112, t)), int(lerp(28, 18, t)), 255))
        row.extend(px)
    rows.append(bytes(row))

raw = b"".join(b"\x00" + r for r in rows)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


png = b"\x89PNG\r\n\x1a\n"
png += chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
png += chunk(b"IDAT", zlib.compress(raw, 9))
png += chunk(b"IEND", b"")
with open(OUT, "wb") as f:
    f.write(png)
print("wrote", OUT, len(png), "bytes")
