"""Warps the 2025 aerial tiles in raw/ortho (reference only, never shipped) onto the local grid -> raw/ortho_core.png (0.1 m), raw/ortho_all.png (0.25 m)."""

import sys

sys.path.insert(0, "tools")
from geo import *
import cv2
from pyproj import Transformer

TILES = {
    1: (505580, 5458410, 505980, 5458710),
    2: (505980, 5458410, 506380, 5458710),
    3: (505580, 5458110, 505980, 5458410),
    4: (505980, 5458110, 506380, 5458410),
    5: (505080, 5458364, 506040, 5459104),
    6: (506040, 5458364, 507000, 5459104),
    7: (505080, 5457624, 506040, 5458364),
    8: (506040, 5457624, 507000, 5458364),
}
CORE = (-480, 300, -230, 340)
ALL = (-980, 915, -620, 825)
OX, OZ = -0.5, 0.3  # measured against mapped roads, the fountain and the AQ pond
T = Transformer.from_crs(4326, 26910, always_xy=True)


def warp(ids, b, r):
    w, h = int((b[1] - b[0]) / r), int((b[3] - b[2]) / r)
    gx = np.linspace(b[0], b[1], 33)
    gz = np.linspace(b[2], b[3], 33)
    A, B = np.meshgrid(gx, gz)
    lat, lon = unproj(A + OX, B + OZ)
    E, N = T.transform(lon, lat)
    Ef = cv2.resize(E - 505000, (w, h), interpolation=cv2.INTER_LINEAR) if False else None
    # affine is exact enough (under 1 cm) at this size
    M = np.linalg.lstsq(
        np.c_[A.ravel(), B.ravel(), np.ones(A.size)], np.c_[E.ravel(), N.ravel()], rcond=None
    )[0]
    print(
        "affine residual m",
        np.abs(np.c_[A.ravel(), B.ravel(), np.ones(A.size)] @ M - np.c_[E.ravel(), N.ravel()]).max().round(3),
    )
    out = np.zeros((h, w, 3), np.uint8)
    for i in ids:
        im = cv2.imread(f"raw/ortho/{i}.jpg")
        x0, y0, x1, y1 = TILES[i]
        sx, sy = im.shape[1] / (x1 - x0), im.shape[0] / (y1 - y0)
        # out px -> local -> utm -> tile px
        L = np.array([[r, 0, b[0] + r / 2], [0, r, b[2] + r / 2], [0, 0, 1]])
        P = np.array([[M[0, 0], M[1, 0], M[2, 0]], [M[0, 1], M[1, 1], M[2, 1]], [0, 0, 1]])
        Q = np.array([[sx, 0, -x0 * sx - 0.5], [0, -sy, y1 * sy - 0.5], [0, 0, 1]])
        H = (Q @ P @ L)[:2]
        if sx * r > 1.3:
            im = cv2.GaussianBlur(im, (0, 0), 0.45 * sx * r)
        d = cv2.warpAffine(
            im,
            H,
            (w, h),
            flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(0, 0, 0),
        )
        m = d.any(2)
        out[m] = d[m]
    return out


if __name__ == "__main__":
    c = warp((1, 2, 3, 4), CORE, 0.1)
    a = warp((5, 6, 7, 8), ALL, 0.25)
    cv2.imwrite("raw/ortho_core.png", c)
    cv2.imwrite("raw/ortho_all.png", a)
    print(c.shape, a.shape, "empty", (~c.any(2)).mean().round(4), (~a.any(2)).mean().round(4))
