"""Roof shapes, terrain and trees measured from the 1 m LiDAR surfaces (run tools/lidar.py first)."""

import sys

sys.path.insert(0, "tools")
from geo import *
import cv2
from shapely.geometry import Polygon, MultiPolygon, Point, MultiPoint
from shapely.affinity import rotate
from shapely.ops import triangulate, unary_union
from scipy.ndimage import (
    map_coordinates,
    distance_transform_edt,
    gaussian_filter,
    maximum_filter,
    uniform_filter,
)

_d = np.load("raw/lidar_local.npz")
S, G = _d["dsm"].astype(float), _d["dem"].astype(float)
LX0, LX1, LZ0, LZ1 = _d["b"]
DX, DZ = -2.0, -2.0  # the mapped outlines sit 2 m south-east of the scan
Y0 = 350.2  # metres above sea level at the AQ floor
_i = distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True)
GF = G[tuple(_i)]
_w = np.isnan(G)
_b = gaussian_filter(GF, 4)
GF = np.where(_w, _b, GF)


def samp(a, x, z):
    x, z = np.broadcast_arrays(np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)))
    return map_coordinates(a, [z + DZ - LZ0 - 0.5, x + DX - LX0 - 0.5], order=1, mode="nearest") - Y0


dem = lambda x, z: samp(GF, x, z)
dsm = lambda x, z: samp(S, x, z)


def snap(p, eps=1.1):
    """Simplify and pull near-axis edges onto the axis (polygon is already in its building frame)."""

    def ring(r):
        a = np.array(Polygon(r).simplify(eps).exterior.coords[:-1])
        ch = True
        while (
            ch and len(a) > 4
        ):  # a short diagonal between two square edges is a rounded-off corner: square it
            ch = False
            n = len(a)
            for i in range(n):
                p0, p1, p2, p3 = a[i - 1], a[i], a[(i + 1) % n], a[(i + 2) % n]
                d = p2 - p1
                L = np.hypot(*d)
                e0, e1 = p1 - p0, p3 - p2
                if L < 6.5 and min(abs(d)) > 0.3 * L:
                    h0, h1 = abs(e0[0]) > abs(e0[1]), abs(e1[0]) > abs(e1[1])
                    if (
                        h0 != h1
                        and min(abs(e0)) < 0.45 * np.hypot(*e0) + 0.6
                        and min(abs(e1)) < 0.45 * np.hypot(*e1) + 0.6
                    ):
                        c = np.array([p2[0], p1[1]]) if h0 else np.array([p1[0], p2[1]])
                        a[i] = c
                        a = np.delete(a, (i + 1) % n, 0)
                        ch = True
                        break
        n = len(a)
        if n < 4:
            return a
        for _ in range(2):
            for i in range(n):
                j = (i + 1) % n
                d = a[j] - a[i]
                L = np.hypot(*d)
                if L < 0.1:
                    continue
                if abs(d[0]) < 0.3 * L:
                    m = (a[i][0] + a[j][0]) / 2
                    a[i][0] = a[j][0] = m
                elif abs(d[1]) < 0.3 * L:
                    m = (a[i][1] + a[j][1]) / 2
                    a[i][1] = a[j][1] = m
        return a

    q = Polygon(ring(p.exterior), [ring(h) for h in p.interiors if Polygon(h).area > 14])
    return q if q.is_valid else q.buffer(0)


def polys(g):
    return (
        [g] if g.geom_type == "Polygon" else [q for q in getattr(g, "geoms", []) if q.geom_type == "Polygon"]
    )


def axis(p):
    c = np.array(p.minimum_rotated_rectangle.exterior.coords)
    d = c[1:] - c[:-1]
    i = np.argmax(np.hypot(*d.T))
    a = math.degrees(math.atan2(d[i][1], d[i][0]))
    c13 = 13.3
    return c13 if min(abs((a - c13) % 90), 90 - abs((a - c13) % 90)) < 4 else a


def levels(p, minarea=14, ignore=None):
    """-> ('flat',[(height,polygon),...] lowest first, nested) or ('pitched',eave,points,triangles) or None if the scan shows no building."""
    ang = axis(p)
    q = rotate(p, -ang, origin=(0, 0))
    x0, y0, x1, y1 = q.bounds
    st = 0.5
    xs = np.arange(x0 - 2, x1 + 2, st) + st / 2
    ys = np.arange(y0 - 2, y1 + 2, st) + st / 2
    A, B = np.meshgrid(xs, ys)
    t = math.radians(ang)
    wx = A * math.cos(t) - B * math.sin(t)
    wz = A * math.sin(t) + B * math.cos(t)
    h = dsm(wx.ravel(), wz.ravel()).reshape(A.shape).astype(np.float32)
    m = np.zeros(A.shape, np.uint8)
    f = lambda r: np.round(((np.array(r.coords) - (xs[0], ys[0])) / st) * 16).astype(np.int32)
    for g in polys(q):
        cv2.fillPoly(m, [f(g.exterior)] + [f(i) for i in g.interiors], 1, cv2.LINE_8, 4)
    e = cv2.erode(m, np.ones((5, 5), np.uint8))
    if e.sum() < 24:
        e = m
    h = cv2.medianBlur(h, 5)
    v = h[e > 0]
    gr = float(np.median(dem(*np.array(p.exterior.coords).T)))
    if np.median(v) < gr + 1.6:
        return None
    hs = cv2.GaussianBlur(h, (0, 0), 2.2)
    gx, gy = np.gradient(hs, st)
    sl = np.hypot(gx, gy)
    ee = cv2.erode(m, np.ones((9, 9), np.uint8))
    pit = ((sl > 0.2) & (sl < 1.5))[ee > 0].mean() if ee.sum() > 30 else 0
    rng = np.percentile(v, 95) - np.percentile(v, 12)
    if pit > 0.55 and p.area < 1500 and 1 < rng < 9:
        eave = float(np.percentile(hs[(e > 0)], 15))
        g = 2.6
        pts = []
        for r in [q.exterior] + list(q.interiors):
            L = r.length
            n = max(len(r.coords) - 1, int(L / 5))
            pts += [(c[0], c[1], eave) for c in r.coords[:-1]]
            pts += [(*r.interpolate(i * L / n).coords[0], eave) for i in range(n)]
        inn = q.buffer(-1.5)
        for a in np.arange(x0, x1, g):
            for b in np.arange(y0, y1, g):
                if inn.contains(Point(a, b)):
                    pts.append(
                        (
                            a,
                            b,
                            max(
                                eave + 0.1,
                                float(
                                    map_coordinates(hs, [[(b - ys[0]) / st], [(a - xs[0]) / st]], order=1)[0]
                                ),
                            ),
                        )
                    )
        P = {(round(a, 2), round(b, 2)): c for a, b, c in pts}
        V = list(P.items())
        ix = {k: i for i, (k, _) in enumerate(V)}
        tr = []
        for T in triangulate(MultiPoint([k for k, _ in V])):
            if q.contains(T.representative_point()):
                k = [ix.get((round(a, 2), round(b, 2))) for a, b in T.exterior.coords[:3]]
                if None not in k:
                    tr.append(k)
        W = [(a * math.cos(t) - b * math.sin(t), a * math.sin(t) + b * math.cos(t), c) for (a, b), c in V]
        return "pitched", eave, W, tr
    # flat roof levels: peaks of the height histogram
    lo, hi = v.min() - 0.5, v.max() + 0.5
    H, ed = np.histogram(v, np.arange(lo, hi + 0.3, 0.3))
    H = np.convolve(H, [0.25, 0.5, 0.25], "same")
    pk = []
    used = np.zeros(len(H), bool)
    need = max(minarea, 0.012 * p.area) / st**2
    while True:
        k = int(np.argmax(np.where(used, -1, H)))
        if used[k] or H[k] <= 0:
            break
        a, b = max(0, k - 3), min(len(H), k + 4)
        mass = H[a:b][~used[a:b]].sum()
        used[max(0, k - 2) : k + 3] = True
        if mass >= need:
            pk.append(ed[k] + 0.15)
        if used.all():
            break
    pk = sorted(pk)
    out = []
    for c in pk:
        if not out or c - out[-1] > 1.0:
            out.append(c)
    pk = out or [float(np.median(v))]
    pk = [c for c in pk if c > gr + 1.2] or [float(np.median(v))]
    lab = np.argmin(np.abs(h[..., None] - np.array(pk)), -1)
    lab[e == 0] = -1
    sc = np.stack([cv2.blur((lab == i).astype(np.float32), (7, 7)) for i in range(len(pk))], -1)
    lab = np.argmax(sc, -1)
    ok = sc.max(-1) > 0
    R = []
    prev = q
    for i, c in enumerate(pk):
        if i == 0:
            R.append((float(np.median(h[(lab == 0) & (e > 0)])) if ((lab == 0) & (e > 0)).any() else c, p))
            continue
        M = ((lab >= i) & ok & (e > 0)).astype(np.uint8)
        M = cv2.morphologyEx(M, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        M = cv2.morphologyEx(M, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        cs, hr = cv2.findContours(M, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        ps = []
        for j, cn in enumerate(cs):
            if hr[0][j][3] >= 0 or len(cn) < 4:
                continue
            hl = [
                cs[k2][:, 0] * st + (xs[0], ys[0])
                for k2 in range(len(cs))
                if hr[0][k2][3] == j and len(cs[k2]) > 3
            ]
            g = Polygon(cn[:, 0] * st + (xs[0], ys[0]), hl).buffer(st / 2)
            if g.area >= minarea:
                ps += [snap(z) for z in polys(g)]
        if not ps:
            continue
        g = unary_union(ps).buffer(1.5, join_style="mitre").intersection(q)
        inn = unary_union(ps).buffer(0.25, join_style="mitre")
        edge = q.boundary.buffer(1.9)
        g = (
            unary_union([inn, g.intersection(edge)])
            .buffer(0.3, join_style="mitre")
            .buffer(-0.3, join_style="mitre")
            .intersection(prev)
        )  # run flush to the outer wall, stay put inside
        g = unary_union([z.simplify(0.5) for z in polys(g) if z.area >= minarea])
        if g.is_empty:
            continue
        mm = (lab == i) & (e > 0)
        R.append((float(np.median(h[mm])) if mm.any() else c, rotate(g, ang, origin=(0, 0))))
        prev = g
    R2 = [R[0]]
    for a in R[1:]:
        if a[0] > R2[-1][0] + 0.5:
            R2.append(a)
    k = 0  # drop slivers left by the 1 m scan's soft edges
    while k < len(R2) - 1:
        if R2[k][1].area - R2[k + 1][1].area < max(20, 0.05 * p.area):
            R2[k + 1] = (R2[k + 1][0], R2[k][1])
            R2.pop(k)
        else:
            k += 1
    return "flat", R2


def tree_tops(x0, x1, z0, z1, blocked):
    """Local maxima of the canopy: [(x,z,height,crown radius,pointiness)]"""
    xs = np.arange(x0, x1) + 0.5
    zs = np.arange(z0, z1) + 0.5
    A, B = np.meshgrid(xs, zs)
    gy = dem(A.ravel(), B.ravel()).reshape(A.shape)
    c = dsm(A.ravel(), B.ravel()).reshape(A.shape) - gy
    c = np.where(blocked, 0, np.clip(c, 0, 60))
    s = gaussian_filter(c, 0.7)
    m3 = maximum_filter(s, 3)
    m5 = maximum_filter(s, 5)
    pk = ((s == m3) & (s < 14) | (s == m5)) & (s > 3)
    r = []
    off = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]
    for j, i in zip(*np.nonzero(pk)):
        h = c[max(0, j - 1) : j + 2, max(0, i - 1) : i + 2].max()
        rad = []
        ring = []
        for a, b in off:
            last = s[j, i]
            q = 1
            while q < 8:
                y, x = int(round(j + b * q)), int(round(i + a * q))
                if not (0 <= y < s.shape[0] and 0 <= x < s.shape[1]):
                    break
                t = s[y, x]
                if q == 2:
                    ring.append(t / max(s[j, i], 1))
                if t < h * 0.4 or t > last + 0.35:
                    break
                last = t
                q += 1
            rad.append(q - 0.5)
        r.append(
            (
                xs[i],
                zs[j],
                float(h),
                float(np.clip(np.mean(rad), 1.1, 6.5)),
                1 - float(np.mean(ring)) if ring else 0.5,
            )
        )
    return r
