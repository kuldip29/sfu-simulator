"""Reads colours and shapes out of the warped aerial photo. Only measurements leave this file, never photo pixels."""

import sys

sys.path.insert(0, "tools")
import massing as ML, cv2, math, numpy as np
from geo import *

CB = (-480, 300, -230, 340)
AB = (-980, 915, -620, 825)
core = cv2.imread("raw/ortho_core.png")
allp = cv2.imread("raw/ortho_all.png")


def grid(b, r):
    w, h = int(round((b[1] - b[0]) / r)), int(round((b[3] - b[2]) / r))
    return np.meshgrid(b[0] + (np.arange(w) + 0.5) * r, b[2] + (np.arange(h) + 0.5) * r)


_A, _B = grid(AB, 0.5)
D05 = ML.dsm(_A.ravel(), _B.ravel()).reshape(_A.shape).astype(np.float32)
N05 = D05 - ML.dem(_A.ravel(), _B.ravel()).reshape(_A.shape).astype(np.float32)
small = cv2.resize(allp, (D05.shape[1], D05.shape[0]), interpolation=cv2.INTER_AREA)
_g = cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1)


def _e(a, c):
    return np.clip(np.hypot(cv2.Sobel(a, cv2.CV_32F, 1, 0), cv2.Sobel(a, cv2.CV_32F, 0, 1)), 0, c)


E1, E2 = _e(_g, 120), _e(cv2.GaussianBlur(D05, (0, 0), 1), 8)


def lean(ring, h):
    """How far this roof is displaced in the photo (metres), by matching photo edges to scan edges."""
    a = np.array(ring).reshape(-1, 2)
    x0, z0 = ((a.min(0) - (AB[0], AB[2])) / 0.5 - 8).astype(int)
    x1, z1 = ((a.max(0) - (AB[0], AB[2])) / 0.5 + 8).astype(int)
    H, W = E1.shape
    x0, z0 = max(x0, 12), max(z0, 12)
    x1, z1 = min(x1, W - 12), min(z1, H - 12)
    if x1 - x0 < 12 or z1 - z0 < 12:
        return 0, 0.1 * h
    q = E2[z0:z1, x0:x1]
    q = q - q.mean()
    best = None
    s0 = math.sqrt((q * q).sum()) + 1e-6
    px, pz = 0, 0.09 * h / 0.5
    for dz in range(-4, 11):
        for dx in range(-7, 8):
            p = E1[z0 + dz : z1 + dz, x0 + dx : x1 + dx]
            p = p - p.mean()
            s = float((p * q).sum() / (s0 * (math.sqrt((p * p).sum()) + 1e-6))) - 0.0025 * math.hypot(
                dx - px, dz - pz
            )
            if best is None or s > best[0]:
                best = (s, dx * 0.5, dz * 0.5)
    return best[1], best[2]


def src(x, z):
    if CB[0] + 1 < x < CB[1] - 1 and CB[2] + 1 < z < CB[3] - 1:
        return core, CB, 0.1
    return allp, AB, 0.25


def pixels(ring, holes, dx, dz):
    a = np.array(ring).reshape(-1, 2) + (dx, dz)
    im, b, r = src(*a.mean(0))
    p = np.round((a - (b[0], b[2])) / r).astype(np.int32)
    x0, z0 = np.maximum(p.min(0), 0)
    x1, z1 = p.max(0)
    sub = im[z0 : z1 + 1, x0 : x1 + 1]
    if sub.size == 0:
        return None, None, None
    m = np.zeros(sub.shape[:2], np.uint8)
    cv2.fillPoly(
        m,
        [p - (x0, z0)]
        + [
            np.round((np.array(h).reshape(-1, 2) + (dx, dz) - (b[0], b[2])) / r).astype(np.int32) - (x0, z0)
            for h in holes
        ],
        1,
    )
    k = int(0.8 / r) | 1
    e = cv2.erode(m, np.ones((k, k), np.uint8))
    return sub, (e if e.sum() > 30 else m), (x0, z0, b, r)


hexs = lambda c: "#%02x%02x%02x" % tuple(int(np.clip(v, 0, 255)) for v in c)


def roof(ring, holes, dx, dz):
    s, m, _ = pixels(ring, holes, dx, dz)
    if s is None:
        return None
    v = s[m > 0]
    if len(v) < 20:
        return None
    br = v.max(1)
    lit = v[br > max(75, np.percentile(br, 55) * 0.62)]
    if len(lit) < 0.15 * len(v):
        return None
    return np.median(lit, 0)[::-1]


def skylights(ring, holes, dx, dz, y):
    s, m, o = pixels(ring, holes, dx, dz)
    if s is None:
        return []
    b, g, r = [s[..., i].astype(int) for i in range(3)]
    k = ((b > r + 14) & (g > r + 6) & (b > 70) & (m > 0)).astype(np.uint8)
    q = max(3, int(0.9 / o[3]) | 1)
    k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((q, q), np.uint8))
    k = cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((q, q), np.uint8))
    R = []
    c, _ = cv2.findContours(k, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cn in c:
        A = cv2.contourArea(cn) * o[3] ** 2
        if A < 9:
            continue
        rc = cv2.minAreaRect(cn)
        w, h = rc[1][0] * o[3], rc[1][1] * o[3]
        if min(w, h) < 1 or A < 0.5 * w * h:
            continue
        p = cv2.boxPoints(rc)
        mk = np.zeros(k.shape, np.uint8)
        cv2.drawContours(mk, [cn], -1, 1, -1)
        col = np.median(s[mk > 0], 0)[::-1]
        P = (p + (o[0], o[1])) * o[3] + (o[2][0], o[2][2]) - (dx, dz)
        c0 = P.mean(0)
        yy = float(np.median(ML.dsm(P[:, 0] * 0.6 + c0[0] * 0.4, P[:, 1] * 0.6 + c0[1] * 0.4)))
        R.append(([float(v) for v in P.ravel()], yy if abs(yy - y) < 5 else y, hexs(col), A))
    return R


PAL = {
    "lawn": "#7f9a55",
    "dry": "#97995c",
    "shrub": "#5d7541",
    "light": "#d3cfc6",
    "pave": "#b7b4ad",
    "asph": "#8c8d8f",
    "dark": "#6b6c70",
    "red": "#b35c4c",
    "soil": "#9d8a6d",
}
KEYS = list(PAL)


def classify(im, r):
    f = im.astype(np.int16)
    b, g, rr = f[..., 0], f[..., 1], f[..., 2]
    v = f.max(2)
    sat = v - f.min(2)
    ex = 2 * g - rr - b
    c = np.full(v.shape, 255, np.uint8)
    gray = sat < 34
    c[gray & (v >= 196)] = 3
    c[gray & (v >= 160) & (v < 196)] = 4
    c[gray & (v >= 112) & (v < 160)] = 5
    c[gray & (v >= 78) & (v < 112)] = 6
    t = (~gray) & (rr > g) & (g >= b) & (v > 95)
    c[t] = 1
    c[t & (rr - g > 34) & (v < 175)] = 8
    c[(rr - g > 48) & (rr - b > 45) & (v > 105)] = 7
    gr = (ex > 14) & (v > 62)
    c[gr] = 0
    c[gr & (v < 105)] = 2
    k = int(1.0 / r) | 1
    best = np.zeros(v.shape, np.float32)
    out = np.full(v.shape, 255, np.uint8)
    for i in range(9):
        q = cv2.boxFilter((c == i).astype(np.float32), -1, (k, k))
        m = q > best
        best[m] = q[m]
        out[m] = i
    out[best < 0.42] = 255
    return out


def lines(im, r):
    """Thin painted markings: brighter than their surroundings and narrower than half a metre."""
    g = im.min(2)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(0.75 / r) | 1, int(0.75 / r) | 1))
    th = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, k)
    y = im[..., 2].astype(np.int16) - im[..., 0]
    big = cv2.medianBlur(cv2.resize(im.max(2), None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), 15)
    big = cv2.resize(big, (im.shape[1], im.shape[0]))
    ym = (cv2.morphologyEx(np.clip(y, 0, 255).astype(np.uint8), cv2.MORPH_TOPHAT, k) > (0.085 * big + 3)) & (
        im[..., 2] > 70
    )
    return ((th > (0.15 if r < 0.15 else 0.115) * big + 3) & (big < 205) & (big > 38)), ym


def tidy(m, r, least=1.1):
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    big = np.maximum(st[:, 2], st[:, 3]) * r
    fill = st[:, 4] / np.maximum(st[:, 2] * st[:, 3], 1)
    keep = (big > least) & (st[:, 4] * r * r < 60)
    for k in np.nonzero(keep[1:])[0] + 1:
        if st[k, 4] * r * r < 6:
            x, y, w, h = st[k, :4]
            ys, xs = np.nonzero(l[y : y + h, x : x + w] == k)
            a, b = sorted(cv2.minAreaRect(np.c_[xs, ys].astype(np.float32))[1])
            keep[k] = a * r < 0.7 and b * r > 1.7 and st[k, 4] > 0.45 * a * b
    if 1:
        pass
    keep[0] = False
    return keep[l]


def cars(areas):
    """Parked cars: a car-sized box that stands out from the asphalt around it, tried along both stall directions."""
    out = []
    for p in areas:
        x0, z0, x1, z1 = p.bounds
        if p.area < 60:
            continue
        im, b, r = (
            (core, CB, 0.1)
            if x0 > CB[0] + 6 and x1 < CB[1] - 6 and z0 > CB[2] + 6 and z1 < CB[3] - 6
            else (allp, AB, 0.25)
        )
        st = 0.2
        best = None
        for th in (13.3, 103.3):
            t = math.radians(th)
            c, s_ = math.cos(t), math.sin(t)
            P = np.array(p.exterior.coords)
            U = P[:, 0] * c + P[:, 1] * s_
            V = -P[:, 0] * s_ + P[:, 1] * c
            u0, v0 = U.min() - 4, V.min() - 4
            w, h = int((U.max() - u0 + 4) / st), int((V.max() - v0 + 4) / st)
            M = np.array(
                [
                    [c * st / r, -s_ * st / r, (u0 * c - v0 * s_ - b[0]) / r],
                    [s_ * st / r, c * st / r, (u0 * s_ + v0 * c - b[2]) / r],
                ]
            )
            src2 = cv2.GaussianBlur(
                im[
                    max(0, int((z0 - b[2]) / r) - 60) : int((z1 - b[2]) / r) + 60,
                    max(0, int((x0 - b[0]) / r) - 60) : int((x1 - b[0]) / r) + 60,
                ],
                (0, 0),
                max(0.5, 0.5 * st / r),
            )
            M[0, 2] -= max(0, int((x0 - b[0]) / r) - 60)
            M[1, 2] -= max(0, int((z0 - b[2]) / r) - 60)
            q = cv2.warpAffine(src2, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
            m = np.zeros((h, w), np.uint8)
            cv2.fillPoly(m, [np.round(np.c_[(U - u0) / st, (V - v0) / st]).astype(np.int32)], 1)
            v = q.max(2)
            med = float(np.median(v[(m > 0) & (v > 95)])) if ((m > 0) & (v > 95)).sum() > 50 else 150
            loc = cv2.medianBlur(cv2.resize(v, None, fx=0.2, fy=0.2, interpolation=cv2.INTER_AREA), 15)
            loc = cv2.resize(loc, (w, h)).astype(np.float32)
            sat = v.astype(np.float32) - q.min(2)
            d = (
                np.minimum(np.abs(v.astype(np.float32) - loc) / np.maximum(loc, 60) * 150, 75)
                + np.clip(sat - 25, 0, 60) * 0.9
            )
            shade = loc < 0.62 * med
            bf = lambda a, bb: cv2.boxFilter(d, -1, (int(a / st) | 1, int(bb / st) | 1))
            A = bf(4.2, 1.7)
            R = bf(6.0, 3.0)
            ring = (R * 18 - A * 7.14) / 10.86
            sc = A - 0.75 * ring
            sc[(m == 0) | shade] = 0
            ed = cv2.erode(m, np.ones((9, 9), np.uint8))
            sc[ed == 0] = 0
            pk = []
            mx = cv2.dilate(sc, np.ones((int(2.0 / st) | 1, int(4.0 / st) | 1), np.uint8))
            ys, xs = np.nonzero((sc >= mx) & (sc > 21))
            ordr = np.argsort(-sc[ys, xs])
            for k in ordr:
                a, e = xs[k] * st + u0, ys[k] * st + v0
                if any(abs(a - f[0]) < 4.3 and abs(e - f[1]) < 2.05 for f in pk):
                    continue
                j, i = ys[k], xs[k]
                patch = q[max(0, j - 3) : j + 4, max(0, i - 8) : i + 9].reshape(-1, 3)
                pv = patch.max(1)
                col = np.median(patch[pv >= np.percentile(pv, 68)], 0)[::-1]
                if 2 * col[1] - col[0] - col[2] > 9 or (col[0] - col[2] > 24 and col[0] - col[1] < 40):
                    continue  # shrubs and dry grass
                X, Z = a * c - e * s_, a * s_ + e * c
                nj, ni = int((Z - AB[2]) / 0.5), int((X - AB[0]) / 0.5)
                if N05[max(0, nj - 2) : nj + 3, max(0, ni - 2) : ni + 3].min() > 2.2:
                    continue
                pk.append((a, e, float(sc[j, i]), col))
            S = sum(k[2] for k in pk)
            if best is None or S > best[0]:
                best = (S, [(a * c - e * s_, a * s_ + e * c, th, col) for a, e, _, col in pk])
        out += best[1]
    return out


def tree_tint(T):
    """Colour of each crown relative to the average crown, packed 5-5-5."""
    g = {}
    out = []
    for im, r, k in ((cv2.blur(core, (21, 21)), 0.1, 0), (cv2.blur(allp, (9, 9)), 0.25, 1)):
        g[k] = (im, r)
    C = []
    for x, z, ty, h, rad in T:
        z2 = z + 0.07 * h
        s = 0 if CB[0] + 3 < x < CB[1] - 3 and CB[2] + 3 < z2 < CB[3] - 3 else 1
        im, r = g[s]
        b = CB if s == 0 else AB
        j = min(max(int((z2 - b[2]) / r), 0), im.shape[0] - 1)
        i = min(max(int((x - b[0]) / r), 0), im.shape[1] - 1)
        C.append(im[j, i][::-1])
    C = np.array(C, float)
    m = np.median(C, 0)
    lum = C.mean(1, keepdims=True)
    R = (C / lum) / (m / m.mean())
    L = np.clip((lum / np.median(lum)) ** 0.45, 0.75, 1.3)
    q = np.clip(np.clip(R, 0.8, 1.3) * L, 0.6, 1.5)
    e = np.round((q - 0.5) / 1.0 * 31).astype(int).clip(0, 31)
    print("tree colours, median crown", hexs(m))
    return (e[:, 0] * 1024 + e[:, 1] * 32 + e[:, 2]).tolist()
