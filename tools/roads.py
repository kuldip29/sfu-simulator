"""Roads, kerbs, paths and markings as clean shapes (drawn as real geometry in the game, never as photo pixels)."""

import math, numpy as np, cv2
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, linemerge, substring
import photo as PH, massing as ML

RW = {
    "primary": 9,
    "secondary": 8,
    "tertiary": 7.5,
    "residential": 7,
    "unclassified": 6.5,
    "living_street": 6,
    "service": 5.4,
    "primary_link": 5,
    "secondary_link": 5,
    "tertiary_link": 5,
    "track": 3,
}
PC = {
    "asphalt": "#929294",
    "dirt": "#9a8260",
    "ground": "#9a8260",
    "gravel": "#b0a68f",
    "fine_gravel": "#b5ab94",
    "compacted": "#b0a287",
    "wood": "#9d7f5c",
    "woodchips": "#8f6f4c",
}
MAJOR = ("primary", "secondary", "tertiary", "residential", "unclassified")


def num(s):
    try:
        return float(str(s).split()[0].replace("m", ""))
    except Exception:
        return None


def width(t):
    h = t["highway"]
    n = num(t.get("lanes")) or 0
    if h == "service":
        return num(t.get("width")) or (3.6 if t.get("oneway") == "yes" and n < 2 else 5.4)
    return num(t.get("width")) or max(n * 3.2, RW[h] if t.get("oneway") != "yes" else 4.2)


def polys(g):
    return [
        p
        for p in ([g] if g.geom_type == "Polygon" else getattr(g, "geoms", []))
        if p.geom_type == "Polygon" and p.area > 0.02
    ]


def offset(L, d):
    """Point list of L shifted d metres to the right of travel (x east, z south)."""
    c = np.array(L.coords)
    t = np.gradient(c, axis=0) if len(c) > 2 else np.repeat((c[1:] - c[:1]), 2, 0)
    seg = np.diff(c, axis=0)
    seg /= np.maximum(np.hypot(*seg.T), 1e-6)[:, None]
    n = np.zeros_like(c)
    n[0] = seg[0]
    n[-1] = seg[-1]
    if len(c) > 2:
        n[1:-1] = seg[:-1] + seg[1:]
    n /= np.maximum(np.hypot(*n.T), 1e-6)[:, None]
    k = np.ones(len(c))
    if len(c) > 2:
        k[1:-1] = 1 / np.maximum((n[1:-1] * seg[:-1]).sum(1), 0.6)
    return LineString(c + np.c_[-n[:, 1], n[:, 0]] * (d * k)[:, None])


def dashes(L, on, off, w):
    o = []
    d = off / 2
    while d + on <= L.length:
        o.append(substring(L, d, d + on).buffer(w / 2, cap_style="flat"))
        d += on + off
    return o


def parts(g):
    return [
        q
        for q in ([g] if g.geom_type == "LineString" else getattr(g, "geoms", []))
        if q.geom_type == "LineString" and q.length > 1
    ]


def stalls(lot, aisle):
    """Evenly spaced stall lines whose spacing and phase are measured in the photo, window by window along each row."""
    best = (0, [])
    for th in (13.3, 103.3):
        c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
        P = np.array(lot.exterior.coords)
        U = P[:, 0] * c + P[:, 1] * s
        V = -P[:, 0] * s + P[:, 1] * c
        u0, v0 = U.min() - 1, V.min() - 1
        st = 0.1
        w, h = int((U.max() - u0 + 1) / st), int((V.max() - v0 + 1) / st)
        x0, z0, x1, z1 = lot.bounds
        im, b, r = (
            (PH.core, PH.CB, 0.1)
            if x0 > PH.CB[0] + 3 and x1 < PH.CB[1] - 3 and z0 > PH.CB[2] + 3 and z1 < PH.CB[3] - 3
            else (PH.allp, PH.AB, 0.25)
        )
        ix, iz = max(0, int((x0 - b[0]) / r) - 40), max(0, int((z0 - b[2]) / r) - 40)
        src = im[iz : int((z1 - b[2]) / r) + 40, ix : int((x1 - b[0]) / r) + 40]
        M = np.array(
            [
                [c * st / r, -s * st / r, (u0 * c - v0 * s - b[0]) / r - ix],
                [s * st / r, c * st / r, (u0 * s + v0 * c - b[2]) / r - iz],
            ]
        )
        g = (
            cv2.warpAffine(src, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
            .min(2)
            .astype(np.float32)
        )
        g = cv2.blur(g, (1 if r < 0.2 else 3, 5))
        k = 5 if r < 0.2 else 6
        d = g - np.maximum(np.roll(g, k, 1), np.roll(g, -k, 1))
        d = np.clip(d / np.maximum(cv2.blur(g, (31, 31)), 40) * 100, 0, 12)
        R = cv2.blur(d, (3, int(4.4 / st)))[::5]
        WN = int(24 / st)
        found = []
        for a in range(0, max(1, w - WN // 2), WN):
            q = R[:, a : a + WN]
            n = q.shape[1]
            if n < WN // 2:
                continue
            xs = np.arange(n) * st
            sc = np.zeros(q.shape[0])
            arg = np.zeros((q.shape[0], 2))
            q0 = q - q.mean(1, keepdims=True)
            for p in np.arange(2.4, 2.96, 0.02):
                ph = 2 * np.pi * xs / p
                z = sum(q0 @ np.exp(-1j * m * ph) * g_ for m, g_ in ((1, 1),))
                z2 = q0 @ np.exp(-2j * ph)
                z3 = q0 @ np.exp(-3j * ph)
                f = np.angle(z)
                e = (np.abs(z) + np.real(z2 * np.exp(-2j * f)) + np.real(z3 * np.exp(-3j * f))) / n
                up = e > sc
                sc = np.where(up, e, sc)
                arg[up, 0] = p
                arg[up, 1] = (f[up] / (2 * np.pi) * -p) % p
            found.append([a, n, sc, arg])
        rows = []
        for a, n, sc, arg in found:
            o = np.argsort(-sc)
            took = []
            for j in o:
                if sc[j] < 0.62:
                    break
                if any(abs(j - t) * 0.5 < 5.0 for t in took):
                    continue
                took.append(j)
                v = v0 + j * 0.5
                p, f = arg[j]
                uu = u0 + a * st
                i = 0
                while f + i * p < n * st:
                    rows.append((uu + f + i * p, v, sc[j]))
                    i += 1
        S = sum(q[2] for q in rows)
        if S > best[0]:
            best = (
                S,
                [
                    (
                        LineString(
                            [
                                (u * c - (v - 2.55) * s, u * s + (v - 2.55) * c),
                                (u * c - (v + 2.55) * s, u * s + (v + 2.55) * c),
                            ]
                        ),
                        v,
                    )
                    for u, v, _ in rows
                ],
            )
    L = []
    inner = lot.buffer(-0.1)
    for l, v in best[1]:
        g = l.intersection(inner).difference(aisle)
        if g.length > 3.2 and all(l.centroid.distance(o.centroid) > 1.5 for o in L):
            L += [q for q in parts(g) if q.length > 3]
    return L


def build(hw, areas, ntag, W, core, keep, extra=(), own=(), marks=None, clear=None):
    """hw: drivable and walkable ways. keep: area where the ground is open terrain. Returns layers, the road area, the path area."""
    car = [(t, p, k) for t, p, k in hw if t["highway"] in RW]
    deg = {}
    uses = {}
    for t, p, k in car:
        if t["highway"] == "service":
            continue
        ids = W[k][1]
        for j, i in enumerate(ids):
            uses.setdefault(i, []).append(k)
            deg[i] = deg.get(i, 0) + (1 if j in (0, len(ids) - 1) else 2)
    junction = [(p, k) for t, p, k in car for p in []]
    nodexy = {}
    for t, p, k in car:
        for i, q in zip(W[k][1], p):
            nodexy[i] = q
    main = [
        LineString(p).buffer(width(t) / 2, cap_style="round", quad_segs=6)
        for t, p, k in car
        if t["highway"] not in ("service", "track")
    ]
    serv = [
        LineString(p).buffer(width(t) / 2, cap_style="round", quad_segs=6)
        for t, p, k in car
        if t["highway"] == "service"
    ]
    lots = [
        p
        for t, p, k in areas
        if t.get("amenity") == "parking"
        and t.get("parking") not in ("underground", "multi-storey", "rooftop")
    ]
    lotU = unary_union([p.buffer(0) for p in lots])
    space = [
        (t, p)
        for t, p, k in areas
        if t.get("amenity") == "parking_space"
        and p.geom_type == "Polygon"
        and t.get("parking") not in ("underground", "multi-storey")
    ]
    main += list(extra)
    M = unary_union(main)
    R = unary_union(main + serv + [p for _, p in space])
    R = R.buffer(3.2, quad_segs=6).buffer(-3.2, quad_segs=6)  # rounded corners where roads meet
    R = unary_union([R, lotU]).buffer(0.6).buffer(-0.6)
    R = R.intersection(keep).simplify(0.04)
    lot2 = lotU.difference(M.buffer(0.2)).intersection(keep).simplify(0.04)
    # paths
    P = {}
    plaza = []
    walk = []
    for t, p, k in hw:
        h = t["highway"]
        if h in RW:
            continue
        if t.get("area") == "yes" and len(p) > 3:
            plaza.append(Polygon(p).buffer(0))
            continue
        if t.get("footway") == "crossing":
            continue
        w = num(t.get("width")) or {
            "pedestrian": 4.5,
            "cycleway": 2.8,
            "path": 1.5,
            "steps": 2.4,
            "footway": 2.1,
        }.get(h, 2)
        P.setdefault(PC.get(t.get("surface"), "#c2bdb2"), []).append(LineString(p).buffer(w / 2, quad_segs=5))
    tracks = [LineString(p).buffer(1.5, quad_segs=5) for t, p, k in car if t["highway"] == "track"]
    if tracks:
        P.setdefault("#9d8a6b", []).extend(tracks)
    PA = {
        c: unary_union(g).buffer(0.8).buffer(-0.8).difference(R).intersection(keep).simplify(0.07)
        for c, g in P.items()
    }
    PL = unary_union(plaza).difference(R).intersection(keep)
    # ---- markings ----
    white = []
    yellow = []
    cross = []
    for t, p, k in hw:
        if (
            t.get("footway") != "crossing"
            or t.get("crossing:markings") == "no"
            or t.get("crossing") == "unmarked"
        ):
            continue
        L = LineString(p)
        kind = t.get("crossing:markings") or (
            "zebra" if t.get("crossing") in ("marked", "uncontrolled") else "lines"
        )
        g = L.intersection(R)
        for q in parts(g):
            if q.length < 2.5:
                continue
            cross.append(q.buffer(2.1, cap_style="flat"))
            if kind in ("lines", "surface"):
                white += [offset(q, o).buffer(0.15, cap_style="flat") for o in (-1.4, 1.4)]
            else:
                n = max(2, int(round((q.length - 0.5) / 1.2)))
                pitch = q.length / n
                for i in range(n):
                    white.append(
                        substring(q, (i + 0.5) * pitch - 0.3, (i + 0.5) * pitch + 0.3).buffer(
                            1.5, cap_style="flat"
                        )
                    )
    CX = unary_union(cross) if cross else Polygon()
    # junction boxes: where another street really meets this one, lines stop
    jn = []
    for i, d in deg.items():
        if d < 3:
            continue
        q = Point(nodexy[i])
        jn.append(q.buffer(7.2))
    J = unary_union(jn + [CX.buffer(1.0)])
    byk = {}
    for t, p, k in car:
        h = t["highway"]
        if h not in MAJOR or t.get("lane_markings") == "no" or k in own:
            continue
        n = int(num(t.get("lanes")) or (1 if t.get("oneway") == "yes" else 2))
        one = t.get("oneway") == "yes"
        b = (
            0
            if one
            else int(num(t.get("lanes:backward")) or (n - (num(t.get("lanes:forward")) or n / 2)) or 1)
        )
        w = width(t)
        lw = w / n
        key = (h == "residential" or h == "unclassified", n, b, one, round(w, 1))
        byk.setdefault(key, []).append((LineString(p), lw, k))
    for (minor, n, b, one, w), ls in byk.items():
        lw = w / n
        m = []
        from collections import defaultdict

        # join ways that run on in the same direction so dashes do not restart at every way end
        pend = [list(l.coords) for l, _, _ in ls]
        done = True
        while done:
            done = False
            for i in range(len(pend)):
                for j in range(len(pend)):
                    if i != j and pend[i][-1] == pend[j][0]:
                        a, c, d = np.array(pend[i][-2]), np.array(pend[i][-1]), np.array(pend[j][1])
                        u, v = c - a, d - c
                        if u @ v > 0.6 * np.hypot(*u) * np.hypot(*v):
                            pend[i] = pend[i] + pend[j][1:]
                            pend.pop(j)
                            done = True
                            break
                if done:
                    break
        for c in pend:
            L = LineString(c)
            for i in range(1, n):
                o = -w / 2 + i * lw
                for q in parts(offset(L, o).difference(J).intersection(R)):
                    if q.length < 3:
                        continue
                    if i == b and not one:
                        if minor:
                            yellow += dashes(q, 3, 3, 0.13)
                        else:
                            yellow += [offset(q, s).buffer(0.06, cap_style="flat") for s in (-0.13, 0.13)]
                    else:
                        white += dashes(q, 3, 6, 0.12)
    # stop lines: across the approach half of the road
    S2 = []
    cu = {}
    for t, p, k in car:
        for j, i in enumerate(W[k][1]):
            cu.setdefault(i, []).append((t, p, j))
    pid = {tuple(np.round(q, 3)): i for i, q in nodexy.items()}
    for t, p in ntag:
        if t.get("highway") != "stop":
            continue
        i = pid.get(tuple(np.round(p, 3)))
        if i is None or len(cu[i]) != 1 and t.get("direction") not in ("forward", "backward"):
            continue
        tt, pp, j = cu[i][0]
        L = LineString(pp)
        d = L.project(Point(p))
        fw = (
            t.get("direction") != "backward"
            if t.get("direction") in ("forward", "backward")
            else d > L.length / 2
        )
        a, b_ = np.array(L.interpolate(max(d - 1, 0)).coords[0]), np.array(
            L.interpolate(min(d + 1, L.length)).coords[0]
        )
        u = (b_ - a) / max(np.hypot(*(b_ - a)), 1e-6)
        u = u if fw else -u
        r = np.array([-u[1], u[0]])
        w = width(tt)
        e0 = -w / 2 + 0.2 if tt.get("oneway") == "yes" else 0.25
        g = LineString([np.array(p) + r * e0, np.array(p) + r * (w / 2 - 0.2)])
        if not g.buffer(0.8).intersects(CX.buffer(-0.9) if not CX.is_empty else CX):
            S2.append(g.buffer(0.2, cap_style="flat"))
    white += S2
    if clear is not None:
        white = [w.difference(clear) for w in white if not w.is_empty]
        yellow = [w.difference(clear) for w in yellow if not w.is_empty]
    if marks:
        white += marks[0]
        yellow += marks[1]
    # parking: mapped stalls first, measured rows where none are mapped
    sl = []
    SU = unary_union([p for _, p in space]).buffer(2)
    aisle = unary_union(
        [
            LineString(p).buffer(2.3)
            for t, p, k in car
            if t["highway"] == "service" and lotU.buffer(1).intersects(LineString(p))
        ]
    )
    cnt = [0, 0]
    for t, p in space:
        sl.append(p.exterior)
        cnt[0] += 1
    ph = []
    for l in lots:
        for q in polys(l.buffer(0).difference(SU)):
            if q.area < 250:
                continue
            s = stalls(q, aisle)
            cnt[1] += len(s)
            ph += s
    st = unary_union(sl + ph).buffer(0.05, cap_style="flat").intersection(R) if sl or ph else Polygon()
    print(
        "roads ha",
        round(R.area / 1e4, 2),
        "crosswalks",
        len(cross),
        "stop lines",
        len(S2),
        "stalls mapped",
        cnt[0],
        "stall lines measured",
        cnt[1],
    )
    clip = lambda g: unary_union(g).intersection(R)
    layers = (
        [("#b9b5ac", PL)]
        + [(c, g) for c, g in PA.items()]
        + [
            (
                "#c4c1b9",
                R.buffer(0.28, quad_segs=2).difference(R.buffer(-0.12)).intersection(keep).simplify(0.04),
            ),
            ("#7a7a7d", R),
            ("#858588", lot2),
            ("#d9d9d6", st),
            ("#e9e9e5", clip(white)),
            ("#e3b23c", clip(yellow)),
        ]
    )
    return layers, R, unary_union(list(PA.values()) + [PL]), ph


def tiles(G, X0, Z0, step=16):
    """Cut a layer into 16 m squares on the terrain grid, so the game can fit it to the ground with few triangles."""
    import shapely

    o = []
    for g in polys(G):
        a, b, c, d = g.bounds
        if c - a < step and d - b < step:
            o.append(g)
            continue
        I = np.arange(math.floor((a - X0) / step), math.ceil((c - X0) / step))
        J = np.arange(math.floor((b - Z0) / step), math.ceil((d - Z0) / step))
        i, j = np.meshgrid(I, J)
        e = 0.02
        bx = shapely.box(
            X0 + i.ravel() * step - e,
            Z0 + j.ravel() * step - e,
            X0 + (i.ravel() + 1) * step + e,
            Z0 + (j.ravel() + 1) * step + e,
        )  # a hair of overlap: no seams
        shapely.prepare(g)
        bx = bx[shapely.intersects(g, bx)]
        for q in shapely.intersection(g, bx):
            o += polys(q)
    return o


def arrow(p, q, kind="s"):
    """Painted lane arrow, 3.6 m long, at p pointing toward q."""
    p, q = np.array(p, float), np.array(q, float)
    f = (q - p) / np.hypot(*(q - p))
    r = np.array([-f[1], f[0]])
    P = lambda l: Polygon([p + r * a + f * b for a, b in l])
    if kind == "s":
        return [
            P([(-0.09, -1.8), (0.09, -1.8), (0.09, 0.5), (-0.09, 0.5)]),
            P([(-0.42, 0.45), (0.42, 0.45), (0, 1.8)]),
        ]
    s = -1 if kind == "l" else 1
    return [
        P([(-0.09, -1.8), (0.09, -1.8), (0.09, 0.9), (-0.09, 0.9)]),
        P([(-0.09 * s, 0.55), (0.5 * s, 0.95), (0.4 * s, 1.2), (-0.09 * s, 0.9)]),
        P([(0.35 * s, 0.55), (0.25 * s, 1.6), (1.1 * s, 1.35)]),
    ]
