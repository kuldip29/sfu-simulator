import math, numpy as np
from PIL import Image

LAT0, LON0 = 49.2789255, -122.91653665
KX = 111320 * math.cos(math.radians(LAT0))
KZ = 110574
TH = math.radians(13.3)
CO, SI = math.cos(TH), math.sin(TH)


def proj(lat, lon):
    return ((lon - LON0) * KX, -(lat - LAT0) * KZ)


def unproj(x, z):
    return (LAT0 - z / KZ, LON0 + x / KX)


def uv(p):
    return (p[0] * CO + p[1] * SI, -p[0] * SI + p[1] * CO)  # campus axis frame: u east-ish, v south-ish


def xz(q):
    return (q[0] * CO - q[1] * SI, q[0] * SI + q[1] * CO)


_H = None


def dem():
    global _H
    if _H is None:
        r = [np.asarray(Image.open(f"raw/{n}.png").convert("RGB")).astype(float) for n in ("west", "east")]
        h = np.hstack([a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768 for a in r])
        p = np.pad(h, 2, mode="edge")
        k = np.array([1, 4, 6, 4, 1]) / 16
        p = sum(k[i] * p[i : i + h.shape[0], :] for i in range(5))
        _H = sum(k[i] * p[:, i : i + h.shape[1]] for i in range(5))
    return _H


def elev(x, z):
    lat, lon = unproj(np.asarray(x, float), np.asarray(z, float))
    n = 8192
    fx = ((lon + 180) / 360 * n - 1298) * 256 - 0.5
    fy = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 2803) * 256 - 0.5
    H = dem()
    fx = np.clip(fx, 0, H.shape[1] - 1.001)
    fy = np.clip(fy, 0, H.shape[0] - 1.001)
    i = fx.astype(int)
    j = fy.astype(int)
    a = fx - i
    b = fy - j
    return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
