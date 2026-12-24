"""Bakes raw/map.osm + raw/{west,east}.png into data/world.json, data/ground.webp, data/class.png.
Run from the project root: python3 tools/build_world.py"""

import sys, json, base64, math, random

sys.path.insert(0, "tools")
from geo import *
from lxml import etree
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import STRtree, prepared
import cv2, massing as ML, photo as PH

random.seed(7)
rng = np.random.default_rng(7)
X0, X1, Z0, Z1 = -980, 915, -620, 825  # core bounds, metres
r = etree.parse("raw/map.osm", etree.XMLParser(resolve_entities=False, no_network=True)).getroot()
T = lambda e: {k.get("k"): k.get("v") for k in e.findall("tag")}
nd = {}
ntag = []
for n in r.iter("node"):
    p = proj(float(n.get("lat")), float(n.get("lon")))
    nd[n.get("id")] = p
    t = T(n)
    if t:
        ntag.append((t, p))
W = {
    w.get("id"): (T(w), [n.get("ref") for n in w.findall("nd") if n.get("ref") in nd]) for w in r.iter("way")
}


def poly(ids):
    if len(ids) < 4:
        return None
    p = Polygon([nd[i] for i in ids])
    p = p if p.is_valid else p.buffer(0)
    return p if p.area > 3 else None


def stitch(ways):
    segs = [list(W[w][1]) for w in ways if w in W and len(W[w][1]) > 1]
    out = []
    while segs:
        c = segs.pop(0)
        go = True
        while go and c[0] != c[-1]:
            go = False
            for i, s in enumerate(segs):
                if s[0] == c[-1]:
                    c += s[1:]
                elif s[-1] == c[-1]:
                    c += s[::-1][1:]
                elif s[-1] == c[0]:
                    c = s[:-1] + c
                elif s[0] == c[0]:
                    c = s[::-1][:-1] + c
                else:
                    continue
                segs.pop(i)
                go = True
                break
        if len(c) > 3:
            out.append(c if c[0] == c[-1] else c + [c[0]])
    return out


areas = []  # (tags, polygon, id)
inrel = set()
for e in r.iter("relation"):
    t = T(e)
    if t.get("type") != "multipolygon":
        continue
    o = [poly(c) for c in stitch([m.get("ref") for m in e.findall("member") if m.get("role") != "inner"])]
    i = [poly(c) for c in stitch([m.get("ref") for m in e.findall("member") if m.get("role") == "inner"])]
    o = [p for p in o if p]
    i = [p for p in i if p]
    if not o:
        continue
    g = unary_union(o)
    if i:
        g = g.difference(unary_union(i))
    areas.append((t, g, "r" + e.get("id")))
    for m in e.findall("member"):
        inrel.add(m.get("ref"))
for k, (t, ids) in W.items():
    if t and len(ids) > 3 and ids[0] == ids[-1]:
        p = poly(ids)
        if p:
            areas.append((t, p, k))
core = box(X0, Z0, X1, Z1)

# ---------- platforms (campus-axis frame) and terrain ----------
G0 = ML.Y0


def nat(x, z):
    return elev(x, z) - G0


N, S_, A_, B_ = -19, 17.3, -12.3, 12.7  # outer edges of the spine, inner edges of the side walkways
Yd, Ym, Yl = -3.5, -6.8, -15.0  # walkway level, Mall level, bus level (all measured)
PLAT = [  # u0,u1,v0,v1, y at u0, y at u1. West is lower. First match wins. The AQ ring is handled separately.
    [-141, -139, A_, A_ + 1.9, Yd, Yd],
    [-139, -133, A_, A_ + 1.9, Yd, -5.9],
    [-141, -139, B_ - 1.9, B_, Yd, Yd],
    [-139, -133, B_ - 1.9, B_, Yd, -5.9],
    [-212, -210, A_, A_ + 1.9, Yd, Yd],
    [-218.5, -212, A_, A_ + 1.9, -6.15, Yd],
    [-212, -210, B_ - 1.9, B_, Yd, Yd],
    [-218.5, -212, B_ - 1.9, B_, -6.15, Yd],  # sloping stairs from the walkways at both ends of the Mall
    [-74.2, -66.4, N, -13.2, 0, 0],
    [-74.2, -66.4, 11.4, S_, 0, 0],
    [-76.2, -71, N, S_, Yd, -1.32],
    [-71, -68.9, N, S_, -1.32, -1.32],
    [-68.9, -66.4, N, S_, -1.32, 0],
    [-83, -76.2, N, S_, Yd, Yd],
    [-88.5, -83, A_, B_, -5.7, Yd],
    [-91, -88.5, A_, B_, -5.7, -5.7],
    [-95, -91, A_, B_, -6.75, -5.7],
    [-121, -95, A_, B_, -6.75, -6.75],
    [-124, -121, A_, B_, -5.9, -6.75],
    [-141, -124, A_, B_, -5.9, -5.9],
    [-144, -141, A_, B_, Ym, -5.9],
    [-212, -144, A_, B_, Ym, Ym],
    [-214, -212, A_, B_, -6.15, Ym],
    [-219, -214, A_, B_, -6.15, -6.15],
    [-221.5, -219, A_, B_, -6.7, -6.15],
    [-245.5, -221.5, A_, B_, -6.75, -6.75],
    [-326.3, -312, A_, B_, -6.75, -6.75],
    [-245.5, -203, N, A_, -3.5, -3.5],
    [-203, -150, N, A_, Ym, Ym],
    [-105.3, -83, N, A_, -6.85, -6.85],
    [-150, -105.3, N, A_, -3.5, -3.5],
    [-122.5, -83, B_, S_, -6.85, -6.85],
    [-245.5, -122.5, B_, S_, -3.5, -3.5],
    [-326.3, -312, N, A_, -3.4, -3.2],
    [-326.3, -312, B_, S_, -3.4, -3.2],  # between u -312 and -245.5 is the main entrance: src/util.js ENTR
    [-379, -326.3, N, 14.2, -3.0, -3.4],
    [-406, -379, N, -9, -3.0, -3.0],
    [-406, -379, -9, 14.2, -10, -10],
    [-449.5, -406, N, 14.2, -3.0, -3.0],
]
UP = [
    [-122.5, -83, B_, S_, -3.5, -3.5],
    [-105.3, -83, N, A_, -3.5, -3.5],
]  # the Mall's south walkway, open underneath toward the SUB plaza
SUBZ = (
    -134,
    -66.4,
    17.3,
    78.6,
)  # SUB plaza and the AQ terrace beside it: flat floors built in src/subplaza.js, terrain tucked below


def xz_(u, v):
    return (u * CO - v * SI).ravel(), (u * SI + v * CO).ravel()


def ringy(u, v):
    return 1.3 * np.maximum(
        np.clip((np.abs(v) - 46) / 4, 0, 1), (np.asarray(u) > 49) * 1.0
    )  # north, south and east wings stand 1.3 m above the lawn, the west one is level with it


def grade(x, z):
    h = ML.dem(x.ravel(), z.ravel()).reshape(x.shape)
    u = x * CO + z * SI
    v = -x * SI + z * CO
    du = np.maximum(0, np.abs(u) - 66.5)
    dv = np.maximum(0, np.abs(v) - 66.9)
    du = np.where(u < -66.5, du * 6, du)
    d = np.hypot(du, dv)
    w = np.clip((d - 4.5) / 13, 0, 1)
    w = w * w * (3 - 2 * w)
    h = h * w + (ringy(u, v) - 0.1) * (1 - w)
    for a, b, c, e, ya, yb in PLAT:
        d = np.hypot(np.maximum(0, np.maximum(a - u, u - b)), np.maximum(0, np.maximum(c - v, v - e)))
        h = np.minimum(h, min(ya, yb) - 0.12 + np.maximum(0, d - 5.7) * 1.3)
    q0 = ML.dem(*xz_(u, -21.5 + 0 * u)).reshape(u.shape)
    q1 = ML.dem(*xz_(u, 19.8 + 0 * u)).reshape(u.shape)
    t = np.clip((v + 21.5) / 41.3, 0, 1)
    hh = q0 * (1 - t) + q1 * t
    d = np.maximum(0, np.maximum(np.maximum(-311 - u, u + 246.5), np.maximum(-21.5 - v, v - 19.8)))
    w = np.clip(d / 4, 0, 1)
    h = np.where(d < 4, hh * (1 - w) + h * w, h)
    h = np.where(
        (u > -311) & (u < -246.5) & (v > -18) & (v < 16.5), np.minimum(h, -15.14), h
    )  # the two roads run level through the entrance
    h = np.where(
        (u > SUBZ[0]) & (u < -66.8) & (v > SUBZ[2] - 1) & (v < SUBZ[3] + 0.4) & ((u < -74) | (v < 68)),
        -7.25,
        h,
    )
    h = np.where((v > -66) & (v < -18) & (u < -66.8) & ((u > -81.5) | (u > -104.5) & (v > -32)), -7.25, h)
    h = np.where(
        (u > -75) & (u < 60) & ((v > -70.5) | (u < -8) & (v > -74)) & (v <= -64), np.minimum(h, -0.4), h
    )
    h = np.where((u > -68) & (u < -32) & (v > 64) & (v < 71), np.minimum(h, -0.4), h)
    d = np.hypot(np.maximum(0, np.maximum(62 - u, u - 78)), np.maximum(0, np.maximum(-76 - v, v + 64)))
    h = np.where(
        (u > 58) & (d < 8), np.maximum(h, 1.22 - d * 0.45), h
    )  # the walk north of the AQ runs level onto the path at its east end
    h = np.where(
        (u >= -66.8) & (u < -56) & (abs(v) < 72) & (abs(v) > 18), np.minimum(h, -1.2), h
    )  # under the west wing's own floor
    return np.where((abs(u) < 62) & (abs(v) < 62), -2.5, h)


STEP = 4
gx = np.arange(X0, X1 + 0.1, STEP)
gz = np.arange(Z0, Z1 + 0.1, STEP)
GX, GZ = np.meshgrid(gx, gz)
H = grade(GX, GZ)


def ground(x, z):
    fx = min(max((x - X0) / STEP, 0), H.shape[1] - 1.001)
    fz = min(max((z - Z0) / STEP, 0), H.shape[0] - 1.001)
    i, j = int(fx), int(fz)
    a, b = fx - i, fz - j  # same triangles as the drawn mesh
    return float(
        H[j, i] + (H[j, i + 1] - H[j, i]) * a + (H[j + 1, i] - H[j, i]) * b
        if a + b <= 1
        else H[j + 1, i + 1]
        + (H[j + 1, i] - H[j + 1, i + 1]) * (1 - a)
        + (H[j, i + 1] - H[j + 1, i + 1]) * (1 - b)
    )


# AQ gardens: 1 m patch straight from the scan
cu = np.arange(-53, 53.1, 1)
CU, CV = np.meshgrid(cu, cu)
cx, cz = CU * CO - CV * SI, CU * SI + CV * CO
COURT = ML.dem(cx.ravel(), cz.ravel()).reshape(CU.shape)
ed = np.clip((53 - np.maximum(abs(CU), abs(CV))) / 2.5 - 0.4, 0, 1)
_l = COURT[8][None, :] * (CV < 0) + COURT[98][None, :] * (CV > 0)
_l = np.clip(_l, -0.1, 1.3)
_t = np.clip((abs(CV) - 46) / 4, 0, 1)
COURT = np.where(
    abs(CV) > 45.5,
    np.where(CU > 46, np.maximum(_l * (1 - _t) + 1.3 * _t, np.minimum(COURT, 1.3)), _l * (1 - _t) + 1.3 * _t),
    COURT,
)
COURT = COURT * ed + ringy(CU, CV) * (1 - ed)  # wide steps along the north and south sides
COURT = np.where((CU > -39.9) & (CU < -21.4) & (CV > -37.1) & (CV < 35.5), -1.4, COURT)
# ---------- a 1 m surface for the walk north of Shrum and round to ASB: level walk, even bank, flat lawn ----------
FU, FV, FNX, FNZ = 96, 34, 155, 71
fu, fv = np.meshgrid(np.arange(FNX) + FU, np.arange(FNZ) + FV)
fx_, fz_ = fu * CO - fv * SI, fu * SI + fv * CO
T0 = np.array([[ground(x, z) for x, z in zip(a, b)] for a, b in zip(fx_, fz_)])
FD = cv2.GaussianBlur(
    ML.dem(fx_.ravel(), fz_.ravel()).reshape(fu.shape).astype(np.float32), (0, 0), 1.6
).astype(float)
_lv = np.interp(fv, [34, 43, 48.5, 53.5, 57.6, 104], [0.2, 0.25, -1.43, -1.5, -3.6, -3.6])
_l2 = np.interp(fv, [34, 50, 54.5, 57.8, 104], [0.0, -0.15, -0.9, -3.6, -3.6])
_w = np.clip((fu - 145) / 7, 0, 1)
_lv = _lv * (1 - _w) + _l2 * _w
_w = np.clip((fu - 157) / 9, 0, 1) * (fv < 57.5)
FD = np.where((fu >= 106) & (fu < 164), _lv * (1 - _w) + FD * _w, FD)
for a0, a1, b0, b1, ya, yb in [
    (106, 163.6, 57.8, 66, -3.6, -3.6),
    (144, 163.6, 66, 75, -3.6, -3.6),
    (159.6, 163.6, 66, 72, -3.6, -2.55),
    (159.6, 250, 72, 75, -2.55, -2.55),
    (229, 245, 74, 101, -2.55, -2.55),
]:
    d = np.hypot(np.maximum(0, np.maximum(a0 - fu, fu - a1)), np.maximum(0, np.maximum(b0 - fv, fv - b1)))
    yy = ya + (yb - ya) * np.clip((fv - b0) / max(b1 - b0, 1), 0, 1)
    FD = np.where(fu >= 105.5, np.clip(FD, yy - d * 0.55, yy + d * 0.62), FD)
FD = np.where(fu < 105.5, T0, FD)
_b = np.clip(np.minimum((fv - 34) / 6.0, (250 - fu) / 5.0), 0, 1)
_b = np.where((fv > 90) & (fu > 228), np.minimum(_b, (104 - fv) / 4.0), _b)
_b = np.clip(_b, 0, 1)
FINE = FD * _b + T0 * (1 - _b) + 0.02
FR = [[96, 250, 34, 75], [229, 250, 75, 104]]
_u = GX * CO + GZ * SI
_v = -GX * SI + GZ * CO
_m = ((_u > 109.5) & (_u < 244) & (_v > 41) & (_v < 79)) | ((_u > 233) & (_u < 244) & (_v > 78) & (_v < 98.5))
_fi = lambda u, v: FINE[int(np.clip(round(v - FV), 0, FNZ - 1)), int(np.clip(round(u - FU), 0, FNX - 1))]
for j, i in zip(*np.nonzero(_m)):
    H[j, i] = min(H[j, i], min(_fi(_u[j, i] + a, _v[j, i] + b) for a in (-4, 0, 4) for b in (-4, 0, 4)) - 0.5)


def fineg(u, v):
    i, j = int(np.clip(u - FU, 0, FNX - 2)), int(np.clip(v - FV, 0, FNZ - 2))
    a, b = u - FU - i, v - FV - j
    return float(
        (FINE[j, i] * (1 - a) + FINE[j, i + 1] * a) * (1 - b)
        + (FINE[j + 1, i] * (1 - a) + FINE[j + 1, i + 1] * a) * b
    )


OS = 50
ox = np.arange(-3050, 3301, OS)
oz = np.arange(-1750, 1301, OS)
OX, OZ = np.meshgrid(ox, oz)
OH = nat(OX, OZ)

# ---------- buildings ----------
CUSTOM = {
    "87234472",
    "r104324",
    "r22784004",
    "32528079",
    "32520799",
    "102359674",
    "102371244",
    "102359673",
    "102359677",
    "737379800",
    "32520802",
    "1590282731",
    "102252008",
    "r22783996",
    "1590282732",
    "1590282733",
    "1590282734",
    "1590282735",
    "1590282736",
    "1590282737",
    "1590282738",
    "894",
    "32894627",
    "627629022",
}
F = 3.7


def num(s):
    try:
        return float(str(s).split()[0].replace("m", ""))
    except:
        return None


blds = []
parts = []
for t, p, k in areas:
    if k in CUSTOM or not p.intersects(core):
        continue
    if "building:part" in t and t["building:part"] != "no":
        parts.append((t, p, k))
    elif "building" in t and t["building"] not in ("no", "construction"):
        blds.append((t, p, k))
ptree = STRtree([p for _, p, _ in parts])


def ringz(p):
    p = p.simplify(0.35)
    return [p] if p.geom_type == "Polygon" else [g for g in p.geoms if g.area > 8]


R1 = lambda c: [int(round(v * 10)) for q in c for v in q]
out = []
foot = []
names = []


def style(t, p, n):
    b = t.get("building", "")
    n = n or ""
    if p.area < 40:
        return "shed"
    if any(
        k in n
        for k in (
            "Shrum",
            "Robert C",
            "Education",
            "South Sciences",
            "Strand",
            "Benston",
            "Kinesiology",
            "Alcan",
            "Facilities",
            "Lorne",
            "Parkade",
            "Classroom",
            "Security",
        )
    ):
        return "concrete"
    if any(k in n for k in ("Technology", "Discovery", "Blusson", "Trottier", "Halpern")):
        return "tech"
    if "Student Union" in n:
        return "sub"
    if "Gibson" in n:
        return "gibson"
    if "First Peoples" in n:
        return "cedar"
    if (
        any(k in n for k in ("Residence", "House", "Hall", "Tower", "Commons", "Jewett"))
        and p.centroid.x < -450
    ):
        return "res"
    if b == "apartments" or "levels" in str(t) and b == "residential":
        return "apt"
    if b in ("residential", "house", "terrace", "detached"):
        return "house"
    if b == "storage_tank" or t.get("man_made") == "storage_tank":
        return "tank"
    if b == "greenhouse":
        return "glass"
    if p.area < 80:
        return "shed"
    return "concrete" if p.centroid.distance(Point(0, 0)) < 520 else "apt"


roofs = []
roofs_c = []
skyl = []
rep = []
absent = []
old = {}


def emit(p, st, n, pad, lo, r):
    lean = PH.lean(
        [c for q in p.exterior.coords for c in q], (r[1] if r[0] == "pitched" else r[1][-1][0]) - pad
    )
    S0 = len(out)

    def tone(g, up):
        q = g.difference(up.buffer(0.6)) if up is not None else g
        q = max(ML.polys(q), key=lambda t: t.area, default=None)
        if q is None or q.area < 6:
            return None
        c = PH.roof(
            [c for t in q.exterior.coords for c in t],
            [[c for t in h.coords for c in t] for h in q.interiors],
            *lean
        )
        return None if c is None else PH.hexs(np.clip(c * 1.1, 0, 236))

    if r[0] == "pitched":
        _, eave, V, T = r
        roofs_c.append(tone(p, None))
        out.append(
            [
                R1(p.exterior.coords[:-1]),
                [R1(q.coords[:-1]) for q in p.interiors],
                round(lo, 2),
                round(pad, 2),
                round(eave, 2),
                st,
                n or "",
                0,
            ]
        )
        roofs.append([[int(round(c * 10)) for q in V for c in (q[0], q[1], q[2])], [i for q in T for i in q]])
        return
    b = lo
    for k, (h, g) in enumerate(r[1]):
        for z in ML.polys(g):
            z = z.simplify(0.35)
            if z.geom_type != "Polygon" or z.area < 9:
                continue
            out.append(
                [
                    R1(z.exterior.coords[:-1]),
                    [R1(q.coords[:-1]) for q in z.interiors if Polygon(q).area > 12],
                    round(b, 2),
                    round(pad if k == 0 else b, 2),
                    round(h, 2),
                    st,
                    n or "",
                    k,
                    tone(z, r[1][k + 1][1] if k + 1 < len(r[1]) else None),
                ]
            )
            skyl.extend(
                [
                    [R1([(q[i], q[i + 1]) for i in range(0, 8, 2)]), round(y + 0.25, 2), c]
                    for q, y, c, a in PH.skylights([c for t in z.exterior.coords for c in t], [], *lean, h)
                    if not (
                        k + 1 < len(r[1])
                        and r[1][k + 1][1].contains(Point(np.array(q).reshape(-1, 2).mean(0)))
                    )
                ]
            )
        b = h


for t, p, k in blds:
    n = t.get("name") or t.get("name:en")
    if n and "\u2019" in n and "/" in n:
        n = "First Peoples' Gathering House"
    if n:
        names.append([n, R1([p.centroid.coords[0]]) + [int(math.sqrt(p.area) * 10)]])
    st = style(t, p, n)
    b = t["building"]
    for g in ringz(p):
        if g.area < 9:
            continue
        base = [ground(*c) for c in g.exterior.coords]
        pad = float(np.median(base))
        lo = min(base) - 1
        if b in ("roof", "bridge"):
            c = (
                np.array(g.buffer(-1).sample_points(40).geoms[0].coords)
                if False
                else np.array([q.coords[0] for q in [g.representative_point(), g.centroid]])
            )
            top = float(np.median(ML.dsm(c[:, 0], c[:, 1])))
            if not 2.2 < top - pad < 22:
                top = pad + (3.6 if b == "roof" else 8)
            out.append(
                [
                    R1(g.exterior.coords[:-1]),
                    [],
                    round(top - 0.35 if b == "roof" else max(top - 4.2, pad + 0.1), 2),
                    round(pad, 2),
                    round(top, 2),
                    "canopy" if b == "roof" else "tech",
                    "",
                    9,
                ]
            )
            continue
        r = ML.levels(g)
        if r is None:
            lv = num(t.get("building:levels"))
            h = num(t.get("height")) or (lv * 3.2 + 1 if lv else 6)
            absent.append((n or k, round(g.area)))
            r = ("flat", [(pad + h, g)])
        emit(g, st, n, pad, lo, r)
        foot.append(g)
        rep.append((n, r[1][0][0] if r[0] == "flat" else r[1]))
custom_foot = [p for t, p, k in areas if k in ("r22784004", "102359674", "102371244")]


# buildings modelled by hand in src/buildings.js: the bake keeps only what is still drawn from layers
def _half(q, f):
    g = Polygon(np.array(q[0]).reshape(-1, 2) / 10).buffer(0).intersection(Polygon([xz(c) for c in f]))
    return [[R1(z.exterior.coords[:-1]), [], *q[2:]] for z in ML.polys(g) if z.area > 12]


_o = []
for q in out:
    n = q[6]
    if n in (
        "Robert C. Brown Hall",
        "Education Building",
        "Shrum Science Centre - Kinesiology",
        "Technology & Science Complex 2",
        "Technology and Science Complex 1",
    ):
        continue  # modelled by hand in src/rcb.js
    if n == "Student Union Building":
        if q[7] == 0:
            _o += _half(q, [(-140, 73), (-80, 73), (-80, 110), (-140, 110)])
        elif q[7] == 1:
            _o += _half(q, [(-140, 73), (-80, 73), (-80, 95), (-140, 95)])
        elif q[7] == 2:
            _o += _half(q, [(-140, 73), (-80, 73), (-80, 85), (-140, 85)])
        continue
    if n == "Blusson Hall":
        if q[7] == 2:
            _o.append(q)
        continue
    if q[5] == "canopy":
        u, v = uv(np.array(q[0]).reshape(-1, 2).mean(0) / 10)
        if (
            268 < u < 292
            and -32 < v < -15
            or 222 < u < 236
            and -116 < v < -89
            or 252 < u < 276
            and -79 < v < -67
        ):
            continue
    _o.append(q)
out = _o
names = [q for q in names if q[0] not in ("Blusson Hall", "Trottier Observatory")]
names += [
    ["Saywell Hall", R1([xz((157, -101))]) + [640]],
    ["Blusson Hall", R1([xz((238, -101))]) + [640]],
    ["SFU Transit Exchange", R1([xz((280, -32))]) + [460]],
]
names += [
    ["Academic Quadrangle", [0, 0, 1330]],
    ["Applied Sciences Building", R1([xz((201, 118))]) + [700]],
    ["West Mall Centre", R1([xz((-397, -18))]) + [900]],
    ["W.A.C. Bennett Library", R1([xz((-174, -40))]) + [700]],
    ["Convocation Mall", R1([xz((-165, -1))]) + [800]],
    ["Transportation Centre", R1([xz((-280, -1))]) + [400]],
    ["Trottier Observatory", R1([xz((121, 22))]) + [170]],
]

# ---------- ground paint ----------
S = 5.25
PX = int((X1 - X0) * S)
PY = int(round((Z1 - Z0) * S))
SH = 3
M = 1 << SH
img = np.zeros((PY, PX, 3), np.uint8)
CS = 1.0
CW, CH = int((X1 - X0) / CS), int((Z1 - Z0) / CS)
cls = np.zeros((CH, CW), np.uint8)
cls4 = np.zeros((CH * 4, CW * 4), np.uint8)
hexc = lambda h: (int(h[5:7], 16), int(h[3:5], 16), int(h[1:3], 16))
img[:] = hexc("#788f52")


def fill(p, col, c):
    for g in ([p] if p.geom_type == "Polygon" else getattr(p, "geoms", [])):
        if g.geom_type != "Polygon":
            continue
        rs = [g.exterior] + list(g.interiors)
        if col:
            cv2.fillPoly(
                img,
                [np.round(((np.array(q.coords) - (X0, Z0)) * S) * M).astype(np.int32) for q in rs],
                hexc(col),
                cv2.LINE_AA,
                SH,
            )
        if c is not None:
            cv2.fillPoly(
                cls,
                [np.round(((np.array(q.coords) - (X0, Z0)) / CS) * M).astype(np.int32) for q in rs],
                c,
                cv2.LINE_8,
                SH,
            )
        if c is not None:
            cv2.fillPoly(
                cls4,
                [np.round(((np.array(q.coords) - (X0, Z0)) * 4) * M).astype(np.int32) for q in rs],
                c,
                cv2.LINE_8,
                SH,
            )


def line(pts, w, col, c):
    if len(pts) < 2:
        return
    g = LineString(pts).buffer(w / 2, cap_style="round", join_style="round", quad_segs=4)
    fill(g, col, c)


GRASS, PATH, ROAD, PLAZA, WOOD, WATER, BLD, PITCH, PLATF = range(9)


def sel(f):
    return sorted([(t, p, k) for t, p, k in areas if f(t)], key=lambda a: -a[1].area)


for t, p, k in sel(lambda t: t.get("landuse") in ("forest",) or t.get("natural") == "wood"):
    fill(p, "#56683a", WOOD)
for t, p, k in sel(lambda t: t.get("landuse") in ("residential", "retail", "commercial", "industrial")):
    pass
for t, p, k in sel(
    lambda t: t.get("landuse") in ("grass", "allotments")
    or t.get("leisure") in ("park", "playground")
    and t.get("name") != "Burnaby Mountain Conservation Area"
):
    fill(p, "#7f9a58" if "landuse" in t else None, GRASS if "landuse" in t else None)
for t, p, k in sel(lambda t: t.get("landuse") == "construction"):
    fill(p, "#a08a6c", PATH)
for t, p, k in sel(lambda t: t.get("natural") in ("scrub", "scree") or t.get("leisure") == "garden"):
    fill(p, "#6f8a48", WOOD if t.get("natural") == "scrub" else GRASS)
for t, p, k in sel(
    lambda t: t.get("amenity") == "parking"
    and t.get("parking") not in ("underground", "multi-storey", "rooftop")
):
    fill(p, "#7d7e80", ROAD)
PCOL = {}
for t, p, k in sel(lambda t: t.get("leisure") in ("pitch", "track")):
    s = t.get("surface", "")
    PCOL[k] = None
    pc = (
        None
        if t["leisure"] == "track"
        else (
            PH.roof([c for q in p.exterior.coords for c in q], [], 0, 0) if p.geom_type == "Polygon" else None
        )
    )
    pc = np.array(pc) * 1.22 if pc is not None else None
    PCOL[k] = (
        "#b35c4c"
        if t["leisure"] == "track"
        else PH.hexs(np.clip(pc, 40, 205)) if pc is not None else "#5f8a55"
    )
    PCOL[k] = (
        "#a3a163"
        if t["leisure"] == "pitch" and t.get("surface") in (None, "grass") and p.area > 2000
        else PCOL[k]
    )
    fill(p, PCOL[k], PITCH)
    if t["leisure"] == "pitch":
        for d in (1,):
            q = p.buffer(-d)
            if q.geom_type == "Polygon" and not q.is_empty:
                cv2.polylines(
                    img,
                    [np.round(((np.array(q.exterior.coords) - (X0, Z0)) * S) * M).astype(np.int32)],
                    True,
                    (235, 240, 238),
                    2,
                    cv2.LINE_AA,
                    SH,
                )
hw = [
    (t, [nd[i] for i in ids], k)
    for k, (t, ids) in W.items()
    if "highway" in t
    and len(ids) > 1
    and (
        t.get("tunnel") not in ("yes", "building_passage")
        or k in ("486529243", "486529246", "737784176", "737784180")
    )
    and t.get("indoor") not in ("yes", "room")
    and t["highway"] not in ("corridor", "construction", "elevator", "platform")
    and (num(t.get("layer")) or 0) >= 0
]
import roads as RD

_sq = lambda a, b, c, e: Polygon([xz(q) for q in ((a, c), (b, c), (b, e), (a, e))])
COURTP = _sq(-53, 53, -53, 53)
keep = box(X0 + 1, Z0 + 1, X1 - 1, Z1 - 1).difference(unary_union([_sq(-67.2, 67.2, -67.2, 67.2)]))
# the two roads through the main entrance, outlined and marked from the aerial photo
_g = lambda l: Polygon([xz(q) for q in l])


def _sm(l, it=3):  # round off the corners of a traced line
    for _ in range(it if len(l) > 3 else 0):
        o = [l[0]]
        for p, q in zip(l[:-1], l[1:]):
            o += [
                (p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25),
                (p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75),
            ]
        l = o + [l[-1]]
    return l


_l = lambda l, w: LineString([xz(q) for q in _sm(l)]).buffer(w / 2, cap_style="flat", join_style="mitre")
EXR = [
    _g(
        [
            (-290.8, -61),
            (-290.8, -54),
            (-296, -38),
            (-303.2, -20),
            (-302.6, 21),
            (-292.3, 21),
            (-292.5, -20),
            (-289.2, -28.5),
            (-281.2, -50.5),
            (-279.2, -61),
        ]
    ),
    _g(
        [
            (-272.8, -61),
            (-272.4, -50),
            (-266.2, -32),
            (-262.4, -20),
            (-264.6, 21),
            (-253.2, 21),
            (-253.5, -20),
            (-254.8, -25),
            (-263.2, -47),
            (-263.9, -52),
            (-263, -61),
        ]
    ),
]
_A = lambda p, q, k="s": RD.arrow(xz(p), xz(q), k)
MW = (
    _A((-287.5, -56), (-288.4, -53))
    + _A((-282.9, -54), (-282.4, -58), "l")
    + _A((-267, -38.5), (-268.5, -43))
    + _A((-262.2, -40.5), (-263.6, -45))
    + _A((-297.5, 2), (-297.5, 8))
    + _A((-258.8, 8), (-258.6, 2))
    + [
        _l([(-270.8, -58), (-270.2, -52), (-265.6, -40), (-259.8, -25), (-258.6, -19)], 0.12),
        _l([(-268.7, -58), (-268.2, -52), (-266, -45), (-260.2, -30), (-257.8, -23)], 0.12),
    ]
)
for a, m, c in [
    ((-270.4, -54.2), (-269.5, -52.9), (-268.6, -54.2)),
    ((-268.2, -45), (-266.6, -43.6), (-266, -45.6)),
    ((-264.4, -36), (-262.8, -34.3), (-262.2, -36.2)),
    ((-260.7, -27), (-259.4, -25.2), (-258.9, -27.2)),
]:
    MW.append(_l([a, m, c], 0.42))
for a in range(-18, 18, 5):
    MW.append(_l([(-257.9 - a * 0.02, a), (-257.95 - a * 0.02, a + 3)], 0.12))
MY = [
    _l([(-283.8, -58.8), (-288.2, -47), (-296.6, -27), (-298.2, -18), (-297.9, 20)], 0.11),
    _l([(-283.5, -58.8), (-285, -51.6), (-293.3, -29.4), (-294.2, -26)], 0.11),
] + [
    _l([a, c], 0.55)
    for a, c in [
        ((-286.2, -52.6), (-284.6, -54.4)),
        ((-288.6, -46.6), (-286.4, -48.6)),
        ((-292, -37.8), (-289, -40.6)),
        ((-295.5, -28.8), (-292.2, -32)),
    ]
]
# south approach: kerbs, pull-in lanes and lines read off the aerial photo
EXR.append(
    _g(
        [
            (-302.6, 21),
            (-300.3, 30),
            (-298, 41),
            (-294.6, 51),
            (-289.6, 64),
            (-285.8, 74),
            (-285, 98),
            (-269.2, 98),
            (-269, 75),
            (-267.2, 66.5),
            (-263.6, 58),
            (-258.8, 46),
            (-255.2, 35),
            (-252.5, 27),
            (-253.2, 21),
            (-264.6, 21),
            (-271.8, 38),
            (-276, 53.8),
            (-278.3, 53.8),
            (-284.5, 38),
            (-292.3, 21),
        ]
    )
)


def _dash(l, on, off, w):
    return RD.dashes(LineString([xz(q) for q in _sm(l)]), on, off, w)


CLR = _g([(-304, 25), (-292, 78), (-288, 97), (-267, 97), (-267, 78), (-250, 25)])
MW += (
    [
        _l([(-298.4, 27), (-293.5, 37), (-287.5, 52), (-284.3, 64), (-283.1, 78), (-283, 97)], 0.13),
        _l([(-264.4, 25), (-269.6, 39), (-274, 53), (-274.6, 57)], 0.13),
        _l([(-262.5, 37), (-268.2, 51), (-271.4, 62), (-271.8, 74), (-271.7, 97)], 0.13),
    ]
    + _dash([(-298.2, 34), (-293.4, 45), (-289.3, 55), (-286.4, 64), (-284.8, 72)], 1.6, 1.6, 0.13)
    + _dash([(-258.2, 30), (-263.4, 42), (-267.6, 53), (-270.2, 62)], 1.6, 1.6, 0.13)
    + _dash([(-275.6, 60), (-275.5, 97)], 3, 4, 0.12)
    + _A((-287.5, 45), (-285.9, 49))
)
_d = lambda r: Polygon(
    [xz((-280.6 + a * r, 54.6 + c * r)) for a, c in ((0, -1.6), (0.75, 0), (0, 1.6), (-0.75, 0))]
)
MW.append(_d(1).difference(_d(0.72)))
MY.append(_l([(-297.9, 20), (-290, 38), (-284, 52), (-280.6, 64), (-279.4, 76), (-279.3, 97)], 0.11))
MY.append(_l([(-297.6, 20), (-289.7, 38), (-283.7, 52), (-280.3, 64), (-279.1, 76), (-279, 97)], 0.11))
from shapely.affinity import rotate as _rot, translate as _tr

GLY = {
    "B": [
        [(0, 0), (0, 1)],
        [(0, 1), (0.42, 1), (0.55, 0.86), (0.55, 0.64), (0.4, 0.52), (0, 0.52)],
        [(0.4, 0.52), (0.6, 0.38), (0.6, 0.14), (0.44, 0), (0, 0)],
    ],
    "U": [[(0, 1), (0, 0.16), (0.14, 0), (0.46, 0), (0.6, 0.16), (0.6, 1)]],
    "S": [
        [
            (0.6, 0.86),
            (0.46, 1),
            (0.14, 1),
            (0, 0.86),
            (0, 0.64),
            (0.14, 0.52),
            (0.46, 0.48),
            (0.6, 0.36),
            (0.6, 0.14),
            (0.46, 0),
            (0.14, 0),
            (0, 0.14),
        ]
    ],
    "L": [[(0, 1), (0, 0), (0.55, 0)]],
    "A": [[(0, 0), (0.3, 1), (0.6, 0)], [(0.12, 0.36), (0.48, 0.36)]],
    "N": [[(0, 0), (0, 1), (0.6, 0), (0.6, 1)]],
    "E": [[(0.55, 1), (0, 1), (0, 0), (0.55, 0)], [(0, 0.52), (0.45, 0.52)]],
}


def _text(w, at, to, h=2.3, wd=2.2, th=0.17):
    """Road lettering centred at `at`, read by someone travelling toward `to`."""
    a, b = np.array(xz(at)), np.array(xz(to))
    f = (b - a) / np.hypot(*(b - a))
    r = np.array([-f[1], f[0]])
    n = len(w)
    cw = wd / n
    o = []
    for i, ch in enumerate(w):
        for l in GLY[ch]:
            o.append(
                LineString(
                    [
                        tuple(a + r * (-wd / 2 + cw * (i + 0.12) + x * cw * 1.25) + f * (y - 0.5) * h)
                        for x, y in l
                    ]
                ).buffer(th / 2, cap_style="flat", join_style="mitre")
            )
    return o


MW += _text("BUS", (-282.4, 47.4), (-284, 42.6)) + _text(
    "LANE", (-284.2, 42.6), (-285.8, 37.8), wd=2.7, th=0.13
)
MW += (
    _A((-266.5, 188), (-269.5, 187), "l")
    + _A((-278.9, 168), (-279.6, 164))
    + _A((-139.2, -127.8), (-138.2, -131.8))
    + _A((-131.2, -137.6), (-130.2, -141.6))
    + _A((-118, -70.8), (-118, -75))
    + _A((-236, 24), (-231, 24))
    + _A((-478.5, -23), (-478.5, -19))
    + _A((-473.4, -24), (-473.4, -28))
)


def _lanes(p, w, n, before, turns):
    """Lane arrows from the mapped turn lanes: `before` lanes run the other way; lanes are listed left to right."""
    L = LineString(p)
    lw = w / n
    o = []
    for i, k in enumerate(turns.split("|")):
        ks = [q for q in k.split(";") if q in ("left", "right", "through", "slight_right", "slight_left")]
        if not ks:
            continue
        c = RD.offset(L, -w / 2 + (before + i + 0.5) * lw)
        D = c.length
        for d in ([D - 9, D - 27] if D > 34 else [D - 9] if D > 16 else [D / 2]):
            a, b = c.interpolate(d), c.interpolate(min(d + 3, D))
            if a.distance(b) < 0.5:
                continue
            for q in ks:
                o += RD.arrow((a.x, a.y), (b.x, b.y), "l" if "left" in q else "r" if "right" in q else "s")
    return o


TURN = []
for t, p, k in hw:
    if t["highway"] not in RD.RW or not all(X0 + 6 < a < X1 - 6 and Z0 + 6 < b < Z1 - 6 for a, b in p):
        continue
    w = RD.width(t)
    n = int(num(t.get("lanes")) or 2)
    if t.get("turn:lanes") and t.get("oneway") == "yes":
        TURN += _lanes(p, w, n, 0, t["turn:lanes"])
    nb = int(num(t.get("lanes:backward")) or n // 2)
    if t.get("turn:lanes:forward"):
        TURN += _lanes(p, w, n, nb, t["turn:lanes:forward"])
    if t.get("turn:lanes:backward"):
        TURN += _lanes(p[::-1], w, n, n - nb, t["turn:lanes:backward"])
print("arrows from mapped turn lanes", len(TURN) // 2)
MW += TURN
BLUEZ = unary_union(
    [
        p
        for t, p, k in areas
        if t.get("amenity") == "parking_space"
        and t.get("parking_space") == "disabled"
        and p.geom_type == "Polygon"
    ]
).buffer(-0.3)
BLUE = []  # accessible stalls: the painted symbol
for t, p, k in areas:
    if (
        t.get("amenity") != "parking_space"
        or t.get("parking_space") != "disabled"
        or p.geom_type != "Polygon"
    ):
        continue
    r = p.minimum_rotated_rectangle
    q = np.array(r.exterior.coords)[:4]
    e = [q[1] - q[0], q[2] - q[1]]
    f = max(e, key=lambda c: np.hypot(*c))
    f = f / np.hypot(*f)
    c = np.array(p.centroid.coords[0])
    g = np.array([-f[1], f[0]])
    P_ = lambda a, b: tuple(c + g * a + f * b)
    BLUE += [
        Point(P_(-0.1, 0.72)).buffer(0.15),
        LineString([P_(-0.1, 0.5), P_(-0.1, 0), P_(0.32, 0), (P_(0.45, -0.5))]).buffer(0.085),
        LineString([P_(-0.1, 0.28), P_(0.28, 0.28)]).buffer(0.07),
        Point(P_(-0.02, -0.2))
        .buffer(0.48)
        .difference(Point(P_(-0.02, -0.2)).buffer(0.35))
        .difference(Polygon([P_(0, -0.05), P_(0.7, -0.1), P_(0.7, 0.6), P_(0, 0.6)])),
    ]
# the second bus loop (SFU Transit Exchange): one sheet of asphalt, raised concrete islands, a white concrete bus pad
LOOP = (
    _g(
        [
            (264.2, -57),
            (269, -60.5),
            (283, -66.5),
            (296, -71),
            (303, -72),
            (303, -2.5),
            (288, -2.5),
            (275, -3),
            (266.5, -5.5),
            (264, -12),
            (264, -42),
        ]
    )
    .buffer(1.5)
    .buffer(-1.5)
)
EXR.append(LOOP)
ISL = [
    (258.6, 264.1, -33, -13.6),
    (272.3, 275.2, -40, -13.6),
    (280.2, 283.2, -40, -13.6),
    (288.2, 291.4, -57, -13.6),
]
ISLP = unary_union(
    [
        _sq(a + 0.9, b - 0.9, c + 1.3, e - 1.3).buffer(0.9) if i else _sq(a, b, c, e)
        for i, (a, b, c, e) in enumerate(ISL)
    ]
)
BPAD = _sq(294, 299, -61, -10).buffer(2.4)
SCRT = _g(
    [
        (94, 10.6),
        (152, 10.6),
        (152, 27.5),
        (107.5, 27.5),
        (107.5, 28.5),
        (94, 28.5),
        (94, 24.6),
        (107, 24.6),
        (107, 16.2),
        (94, 16.2),
    ]
)
PAD = _g([(-285, -51.3), (-281.5, -51), (-289.3, -28.6), (-293, -29.6)])
OV, ROADS, PATHS, PHST = RD.build(
    hw,
    areas,
    ntag,
    W,
    core,
    keep,
    EXR,
    ("74274285", "486529243", "486529245", "486529246", "486529244"),
    (MW, MY),
    CLR,
)
OV.insert([c for c, _ in OV].index("#858588") + 1, ("#aaa8a2", PAD))
OV.insert([c for c, _ in OV].index("#858588") + 1, ("#d3d0c6", BPAD))
OV.append(("#3f78b8", unary_union(BLUE).intersection(keep)))
OV.insert([c for c, _ in OV].index("#d9d9d6"), ("#c6c3ba", ISLP))
OV.insert(1, ("#c9c6bd", SCRT.difference(ROADS)))
PATHS = unary_union([PATHS, SCRT.buffer(0.3), _sq(255, 266, -66, -2), ISLP, _sq(72, 201, -69.5, -62.8)])
FPL = _g([(268, -6), (276, -3.6), (300, -3), (320, -1), (320, 10.2), (268, 10.2)])
OV.insert(1, ("#bcb2a3", FPL.difference(ROADS)))
PATHS = unary_union(
    [
        PATHS,
        FPL.difference(ROADS),
        _sq(*SUBZ),
        _sq(-105.6, -66.4, -31.8, -19),
        _sq(-80.8, -66.4, -72, -19),
        _sq(-66.5, 66.5, -71.9, -66.9),
        _sq(-66.5, -33.6, 66.9, 69.1),
    ]
)
FORE = unary_union(
    [
        _g(
            [
                (-291.6, -14),
                (-291.4, -19),
                (-288.2, -28.6),
                (-280.3, -50.5),
                (-278.4, -59.5),
                (-273.6, -59.5),
                (-273, -50),
                (-267, -32),
                (-263.1, -19),
                (-265.6, -14),
            ]
        ).buffer(0.9),
        _g(
            [
                (-291.6, 13),
                (-265.9, 13),
                (-265.9, 17),
                (-268.2, 28),
                (-271.2, 35),
                (-274.2, 43),
                (-275.8, 48.8),
                (-278.7, 48.8),
                (-281.3, 43),
                (-285.4, 35),
                (-289.3, 26),
                (-291.6, 17),
            ]
        ),
        _g(
            [
                (-299.8, 44),
                (-298, 41),
                (-294.6, 51),
                (-289.6, 64),
                (-285.8, 74),
                (-287.6, 74),
                (-291.5, 66),
                (-298.4, 54),
            ]
        ),
        _g(
            [
                (-256.6, 41),
                (-258.8, 46),
                (-263.6, 58),
                (-267.2, 66.5),
                (-268.8, 74),
                (-267, 74),
                (-265, 67.5),
                (-261, 65.5),
                (-257, 52),
            ]
        ),
        _g(
            [
                (-291, -62),
                (-290.6, -56),
                (-291, -51),
                (-296.2, -38),
                (-303.2, -20),
                (-306, -20),
                (-300, -38),
                (-299, -46),
                (-305.5, -57),
                (-305, -62),
            ]
        ),
        _g(
            [
                (-263.2, -62),
                (-263.7, -52),
                (-263, -47),
                (-254.8, -25),
                (-247, -20.5),
                (-250.4, -25),
                (-258, -43),
                (-254, -50),
                (-249, -58),
                (-248.5, -62),
            ]
        ),
    ]
).difference(ROADS)
OV.insert(1, ("#c9c5bb", FORE))
ZONE = _sq(-312, -245.5, -19.4, 17.7)
paths = [
    p
    for t, p, k in hw
    if t["highway"] in ("footway", "pedestrian", "path", "cycleway")
    and t.get("footway") != "crossing"
    and t.get("area") != "yes"
]
GL = []  # ground areas that need a crisp edge too
for t, p, k in areas:
    if t.get("landuse") == "construction":
        GL.append(("#a08a6c", p))
for t, p, k in sel(lambda t: t.get("leisure") in ("pitch", "track")):
    GL.append((PCOL[k], p))
    GL += (
        [("#e6eae8", p.buffer(-0.95).difference(p.buffer(-1.1)))]
        if t["leisure"] == "pitch" and p.area > 400
        else []
    )
_t = max((p for t, p, k in areas if t.get("leisure") == "track"), key=lambda p: p.area)
_h = max((Polygon(r) for r in _t.interiors), key=lambda g: g.area)
GL.insert(len([1 for c, g in GL if c == "#a08a6c"]), ("#72847b", _h))
fill(_h, None, PITCH)
GL.append(
    (
        "#e8dcd4",
        unary_union([_h.buffer(i * 1.22, quad_segs=24).exterior for i in range(0, 9)])
        .buffer(0.04, cap_style="flat")
        .intersection(_t.buffer(0.05)),
    )
)
_f = unary_union([g.buffer(0) for g in foot + custom_foot])
GL.append(("#a9a59b", _f.buffer(0.6, join_style="mitre").simplify(0.1).difference(_f.buffer(-0.4))))
GL = [(c, g.buffer(0).intersection(keep).simplify(0.05)) for c, g in GL]
for c, g in OV:  # the painted copy under the geometry is drawn slightly smaller so no soft edge shows
    cl = ROAD if c in ("#7a7a7d", "#858588") else PLAZA if c == "#b9b5ac" else PATH
    if c in ("#d9d9d6", "#e9e9e5", "#e3b23c", "#c4c1b9", "#aaa8a2", "#3f78b8", "#d3d0c6", "#c6c3ba"):
        continue
    fill(g.buffer(0.45), None, cl)
    fill(g.buffer(-0.4), c, None)
NPZ = unary_union(
    [
        _sq(-105.6, -66.4, -31.8, -19),
        _sq(-80.8, -66.4, -72, -19),
        _sq(-66.5, 66.5, -71.9, -66.9),
        _sq(-66.5, -33.6, 66.9, 69.1),
    ]
    + [
        _sq(*q)
        for q in (
            (-90.7, -80, -160.6, -146.5),
            (-82.8, -62, -178.6, -160),
            (-87.8, -80, -147, -121),
            (-84.7, -76.5, -125, -100.4),
            (-67.2, -12, -186.6, -174),
            (-44, -12, -190.2, -186),
            (-28.8, -12, -195.4, -190),
            (-80.6, -70, -101.2, -72),
            (-24.5, 16, -101, -71.9),
            (-14.4, 10, -119, -98),
            (3.4, 6.6, -120, -109),
            (14, 52, -195.5, -168),
            (4, 13.2, -155.5, -146),
            (18.5, 29.5, -151.6, -147),
            (-3.6, 25, -146.5, -131),
            (37.7, 40.9, -7.6, -4.7),
            (-5.2, -2.8, -11.4, -9),
            (106, 159.6, 57.7, 60.9),
            (159.4, 163.8, 57.7, 73.8),
            (163, 229.5, 71.8, 73.8),
            (121.4, 128.6, 60, 65.6),
            (229, 244.2, 73.4, 100.6),
            (55.4, 68, 224, 243.5),
            (59.5, 77, -147, -131),
        )
    ]
)
for g in (FPL.difference(ROADS), ISLP.buffer(0.6), _sq(*SUBZ), NPZ, SCRT.buffer(0.3)):
    fill(g, None, PATH)  # no grass grows through these
CP = []  # paths inside the AQ court, laid as sharp-edged shapes on its own fine mesh
for t, p, k in hw:  # inside the AQ court the ground has its own fine mesh, so its paths stay painted
    if t["highway"] in RD.RW or t.get("footway") == "crossing" or t.get("area") == "yes":
        continue
    g = (
        LineString(p)
        .buffer(
            (RD.num(t.get("width")) or {"pedestrian": 4.5, "steps": 2.4, "footway": 2.1}.get(t["highway"], 2))
            / 2
        )
        .intersection(COURTP)
    )
    if (
        not g.is_empty
        and (lambda q: max(q) - min(q))(
            [uv(c)[0] for c in LineString(p).coords if COURTP.contains(Point(c))] or [0]
        )
        > 30
    ):
        continue  # the main garden path is laid as slabs
    if not g.is_empty:
        fill(g, None, PATH)
        fill(g.buffer(-0.35), RD.PC.get(t.get("surface"), "#c2bdb2"), None)
        CP.append((RD.PC.get(t.get("surface"), "#c2bdb2"), g))
for _p in (
    [(-53, 2.5), (-47, 3.5), (-39, 8)],
    [
        (-21, 2.6),
        (-15, -0.5),
        (-10, -2.6),
        (0, -3.1),
        (12, -3.1),
        (20, -2.4),
        (27, -1.3),
        (35, -0.3),
        (46, 0.3),
        (53, 0.6),
    ],
):
    _b = LineString([xz(q) for q in _p]).buffer(1.95, cap_style="flat")
    fill(_b, None, PATH)
    fill(_b.buffer(-0.35), "#cfc9c1", None)
    CP.append(("#cfc9c1", _b))
fill(_sq(22, 39.5, -39, -20), None, PATH)
fill(_sq(22.4, 39.1, -38.6, -20.4), "#96979a", None)
CP.append(("#96979a", _sq(22, 39.5, -39, -20)))
_w = _sq(-41.4, -19.9, -38.6, 37)
_cg = {}
for _c, _g0 in CP:
    _cg.setdefault(_c, []).append(_g0)
CPO = []
for _c, _gs in _cg.items():
    _u = (
        unary_union(_gs)
        .buffer(0.5)
        .buffer(-0.5)
        .intersection(_sq(-52.9, 48.7, -45.9, 45.9))
        .difference(_w)
        .simplify(0.04)
    )
    CPO.append(
        [
            _c,
            [
                [
                    [int(round(v * 100)) for q in r.coords[:-1] for v in uv(q)]
                    for r in [g.exterior] + list(g.interiors)
                ]
                for g in ML.polys(_u)
            ],
        ]
    )
for _a in (-1, 1):
    fill(_sq(-53, 53, *sorted((_a * 45.8, _a * 53))), "#b9b4ab", PATH)
fill(_sq(48.6, 53, -53, 53), "#b9b4ab", PATH)
water = []
for t, p, k in sel(lambda t: t.get("natural") == "water"):
    if k == "32526866":
        continue
    fill(p.buffer(0.9), "#a8a498", PATH)
    fill(p, "#4c5a44", WATER)
    for g in ringz(p):
        water.append(
            [R1(g.exterior.coords[:-1]), round(min(ground(*c) for c in g.exterior.coords) + 0.12, 2)]
        )
for a, b, c, e, _, _ in UP:
    fill(Polygon([xz(q) for q in ((a, c), (b, c), (b, e), (a, e))]), None, PLATF)
for g in foot + custom_foot:
    fill(g.buffer(0.6), "#a9a59b", None)
    fill(g, None, BLD)
fill(
    Polygon([xz(q) for q in ((-67, -67), (67, -67), (67, 67), (-67, 67))]).difference(
        Polygon([xz(q) for q in ((-53, -53), (53, -53), (53, 53), (-53, 53))])
    ),
    None,
    PLATF,
)
fill(Polygon([xz(q) for q in ((-39.4, -36.6), (-21.9, -36.6), (-21.9, 35), (-39.4, 35))]), None, WATER)
fill(ZONE, None, PLATF)
for a, b, c, e, _, _ in PLAT:
    fill(Polygon([xz(q) for q in ((a, c), (b, c), (b, e), (a, e))]), None, PLATF)
fpz = unary_union([f.buffer(0.5) for f in foot + custom_foot])
PARK = [
    p
    for t, p, k in areas
    if t.get("amenity") == "parking"
    and t.get("parking") not in ("underground", "multi-storey", "rooftop")
    and p.intersects(core)
]
cars = PH.cars([q for p in PARK for q in ML.polys(p)])
cars = [c for c in cars if not fpz.contains(Point(c[0], c[1]))]
cc = []
for c in cars:
    if all(math.hypot(c[0] - d[0], c[1] - d[1]) > 1.9 for d in cc):
        cc.append(c)
cars = [
    [int(round(x * 10)), int(round(z * 10)), int(round(a)), PH.hexs(np.clip(c * 1.05, 18, 240))]
    for x, z, a, c in cc
]
print("parked cars", len(cars), "of", len(cc))
CORE = (-480, 300, -230, 340)
c0, c1, c2, c3 = [
    int(round(q)) for q in ((CORE[0] - X0) * S, (CORE[1] - X0) * S, (CORE[2] - Z0) * S, (CORE[3] - Z0) * S)
]
cv2.imwrite("data/core.webp", img[c2:c3, c0:c1], [cv2.IMWRITE_WEBP_QUALITY, 84])
cv2.imwrite(
    "data/ground.webp",
    cv2.resize(img, (4096, int(4096 * PY / PX)), interpolation=cv2.INTER_AREA),
    [cv2.IMWRITE_WEBP_QUALITY, 86],
)
cv2.imwrite("data/class.png", cls)


# ---------- trees ----------
def c_at(x, z):
    i, j = int((x - X0) / CS), int((z - Z0) / CS)
    return cls[j, i] if 0 <= i < CW and 0 <= j < CH else 255


trees = (
    []
)  # x,z (dm), type 0 conifer 1 broadleaf, height dm, crown radius dm: every one a local peak in the scan
bm = np.zeros((int(Z1 - Z0), int(X1 - X0)), np.uint8)


def bl(g):
    for q in ML.polys(g):
        cv2.fillPoly(
            bm,
            [
                np.round((np.array(e.coords) - (X0, Z0)) * 16).astype(np.int32)
                for e in [q.exterior] + list(q.interiors)
            ],
            1,
            cv2.LINE_8,
            4,
        )


for t, p, k in areas:
    if "building" in t and p.intersects(core):
        bl(p.buffer(1.6))
for g in custom_foot:
    bl(g.buffer(1.6))
bl(Polygon([xz(q) for q in ((-450, N - 1), (-64, N - 1), (-64, S_ + 1), (-450, S_ + 1))]))
for q in ((-69, -69, 69, -52), (-69, 52, 69, 69), (-69, -69, -52, 69), (52, -69, 69, 69), (16, -45, 46, -14)):
    bl(Polygon([xz(c) for c in ((q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3]))]))
hedges = []
for t, p, k in areas:
    if t.get("barrier") == "hedge":
        c = np.array([q.coords[0] for q in [p.representative_point(), p.centroid]])
        h = float(np.median(ML.dsm(c[:, 0], c[:, 1]) - ML.dem(c[:, 0], c[:, 1])))
        hedges.append([R1(p.exterior.coords[:-1]), round(min(max(h, 1.2), 6), 1)])
        bl(p.buffer(0.8))
near_lamp = [p for t, p in ntag if t.get("highway") == "street_lamp"]
tt = ML.tree_tops(X0, X1, Z0, Z1, bm > 0)
med = np.median([q[4] for q in tt])
drop = 0
for x, z, h, rad, pt in tt:
    c = c_at(x, z)
    if c in (WATER, BLD) or c == PITCH or (c == ROAD and h < 9) or (rad < 1.6 and h > 6 * rad and c != WOOD):
        drop += 1
        continue
    trees.append([x, z, 0 if pt > (0.17 if c == WOOD else 0.24) or h > 36 else 1, h, min(rad * 1.15, 6.5)])
mapped = len(trees)
woods = Polygon()
print(
    "tree tops",
    len(tt),
    "dropped",
    drop,
    "conifer share",
    np.mean([q[2] == 0 for q in trees]).round(2),
    "height pct",
    np.percentile([q[3] for q in trees], [10, 50, 90, 99]).round(1),
)


def dm(a):
    return [int(round(a[0] * 10)), int(round(a[1] * 10))]


pts = lambda f: [dm(p) for t, p in ntag if f(t) and core.contains(Point(p))]
bins = pts(lambda t: t.get("amenity") in ("waste_basket", "recycling"))
lamps = pts(lambda t: t.get("highway") == "street_lamp")
# extra lamps along wider mapped paths (placement is procedural)
for p in paths:
    L = LineString(p)
    if L.length < 30:
        continue
    d = 12
    while d < L.length:
        q = L.interpolate(d)
        q2 = L.interpolate(min(d + 0.5, L.length))
        dx, dz = q2.x - q.x, q2.y - q.y
        l = math.hypot(dx, dz) or 1
        a = (q.x - dz / l * 1.9, q.y + dx / l * 1.9)
        if c_at(*a) == GRASS and all(math.hypot(a[0] - b[0] / 10, a[1] - b[1] / 10) > 22 for b in lamps):
            lamps.append(dm(a))
        d += 26
# ---------- landmark massing from the mapped outlines ----------
# each: [ring dm, holes, y0, y1, colour, kind, facade]   kind 0 plain, 2 glass, 3 roof gravel, 4 windows
A = {k: p for t, p, k in areas}
lm = []
solids = []


def ext(p, y0, y1, col, k=0, f=None, cap=None):
    for g in ([p] if p.geom_type == "Polygon" else p.geoms):
        if g.area < 6:
            continue
        lm.append(
            [
                R1(g.exterior.coords[:-1]),
                [R1(q.coords[:-1]) for q in g.interiors],
                round(y0, 2),
                round(y1, 2),
                col,
                k,
                f,
                cap,
            ]
        )


def solid(p, y0, y1):
    for g in ([p] if p.geom_type == "Polygon" else p.geoms):
        solids.append([R1(g.exterior.coords[:-1]), round(y0, 2), round(y1, 2)])


J = dict(join_style="mitre")


def banded(p, y0, y1, wall, band, fac, datum, fh, cap, over=0.55):
    """Recessed window wall with projecting concrete floor bands."""
    ext(p.buffer(-0.55, **J), y0, y1, wall, 4, fac, cap)
    y = datum
    while y > y0 + 1:
        y -= fh
    while y < y1 + 0.01:
        a, b = max(y0, y - 1.25), min(y1 + 0.35, y + 0.12)
        if b - a > 0.5:
            ext(p.buffer(over - 0.55, **J), a, b, band, 0, None, cap)
        y += fh
    ext(p.buffer(over - 0.55, **J), y1 - 0.95, y1 + 0.35, band, 0, None, cap)


# West Mall Centre: the terraced block north of the spine
bl_dummy = None
W1 = A["102359674"].intersection(Polygon([xz(q) for q in ((-480, -70), (-320, -70), (-320, N), (-480, N))]))
W1 = max(ML.polys(W1), key=lambda q: q.area)
_, L = ML.levels(W1, 40)
y0 = min(ground(*c) for c in W1.exterior.coords) - 1
b0 = y0
wm = []
for h, g in L:
    for z in ML.polys(g):
        banded(z.simplify(0.4), b0, h, "#b4afa4", "#bbb6ab", [3.7, 3.4, 0.8, 0.98], L[-1][0], 3.75, "#a6a39c")
    wm.append((round(h, 1), round(g.area)))
    solid(g, b0, h)
    b0 = h
# ASB: third floor set back in glass under a wide metal roof
Bp = A["r22784004"].simplify(0.3)
_, L = ML.levels(Bp, 30)
T = min(h for h, g in L if g.area > 0.5 * Bp.area) if any(g.area > 0.5 * Bp.area for h, g in L) else 5.9
T = float(np.clip(T, 5, 7))
lo = min(ground(*c) for c in Bp.exterior.coords) - 1
ab = [(round(h, 1), round(g.area)) for h, g in L]
ext(Bp, lo, T - 8.3, "#bcb6a6", 4, [4.1, 1.5, 0.9, 0.46], "#a9a498")
ext(Bp.buffer(0.14, **J), T - 8.5, T - 8.2, "#8f8a7d")
ext(Bp, T - 8.3, T - 4.2, "#bcb6a6", 4, [4.1, 1.5, 0.9, 0.46], "#a9a498")
ext(Bp.buffer(0.14, **J), T - 4.4, T - 4.05, "#a9a393", 0, None, "#a39f94")
ext(Bp.buffer(-1.7, **J), T - 4.2, T - 0.5, "#6f7b84", 4, [3.7, 1.55, 0.94, 0.78])
ext(Bp.buffer(1.2, **J), T - 0.6, T, "#dedcd5", 0, None, "#8d867d")
solid(Bp, lo, T)
pb = T
for h, g in L:
    if h < T + 0.8:
        continue
    for z in ML.polys(g):
        ext(z.simplify(0.4), pb, h, "#dfe3e5", 0, None, "#8d9194")
    pb = h
asb = T - 12.4
# Library
L1 = A["102371244"].simplify(0.4)
_, L = ML.levels(L1, 30)
lo = min(ground(*c) for c in L1.exterior.coords) - 1
b0 = lo
lb = []
for i, (h, g) in enumerate(L):
    for z in ML.polys(g):
        pass
    lb.append((round(h, 1), round(g.area)))
    solid(g, b0, h)
    b0 = h
O = A["32894627"]
og = float(np.median([ground(*c) for c in O.exterior.coords]))
oh = float(np.percentile(ML.dsm(*np.array(O.buffer(-0.5).exterior.coords).T), 30))
oh = min(max(oh, og + 3), og + 5)
solid(_sq(114, 121.6, 22.4, 27), og - 2, og + 2.8)
solid(Point(xz((125.2, 24.6))).buffer(3.2, quad_segs=3), og - 2, og + 6)
print("WMC", wm, "ASB", ab, T, "LIB", lb, "absent", absent[:20], len(roofs), "pitched")


# ---------- outdoor stairs: mapped lines, rise taken from the ground under them ----------
def g2(x, z):
    u, v = uv((x, z))
    if any(q[0] <= u <= q[1] and q[2] <= v <= q[3] for q in FR):
        return fineg(u, v)
    if abs(u) < 53 and abs(v) < 53:
        fx, fz = min(max(u + 53, 0), 105.999), min(max(v + 53, 0), 105.999)
        a, b = int(fx), int(fz)
        s_, t_ = fx - a, fz - b
        C = COURT
        return float(
            C[b, a] + (C[b, a + 1] - C[b, a]) * s_ + (C[b + 1, a] - C[b, a]) * t_
            if s_ + t_ <= 1
            else C[b + 1, a + 1]
            + (C[b + 1, a] - C[b + 1, a + 1]) * (1 - s_)
            + (C[b, a + 1] - C[b + 1, a + 1]) * (1 - t_)
        )
    return ground(x, z)


fp = unary_union(
    [Polygon(np.array(q[0]).reshape(-1, 2) / 10).buffer(0) for q in out if q[2] <= q[3]]
    + [Polygon(np.array(q[0]).reshape(-1, 2) / 10).buffer(0) for q in solids]
)
steps = []
flat = 0
inb = 0
SW = [
    (k, LineString([nd[i] for i in ids]))
    for k, (t, ids) in W.items()
    if t.get("highway") == "steps" and len(ids) > 1
]
chained = lambda k, q: any(o != k and l.distance(Point(q)) < 1.6 for o, l in SW)
for k, (t, ids) in W.items():
    if t.get("highway") != "steps" or t.get("indoor") in ("yes", "room") or t.get("tunnel"):
        continue
    p = [nd[i] for i in ids]
    U = [uv(q) for q in p]
    if len(p) < 2 or not all(X0 + 3 < a < X1 - 3 and Z0 + 3 < b < Z1 - 3 for a, b in p):
        continue
    if all(-450 < a < -66 and -19.5 < b < 18 for a, b in U) or all(
        -398 < a < -382 and -66 < b < -50 for a, b in U
    ):
        continue  # modelled by hand
    L = LineString(p)
    if fp.intersection(L).length > 0.5 * L.length or any(
        _sq(*q).contains(L.centroid)
        for q in (
            (-90, -12, -187, -73),
            (-25, 16, -121, -72),
            (6, 111, -170, -73),
            (14, 60, -196, -168),
            (4, 13.5, -156, -146),
            (144, 176, 74, 88),
        )
    ):
        inb += 1
        continue
    if g2(*p[0]) > g2(*p[-1]):
        p = p[::-1]
        L = LineString(p)  # always store low end first
    w = min(max(num(t.get("width")) or (2.8 if math.hypot(*p[0]) < 330 and L.length > 6 else 2.1), 1.4), 8)

    def profile(L):
        n = max(3, int(round(L.length / 0.4)) + 1)
        S = np.linspace(0, L.length, n)
        y = []
        for d in S:
            a, b = L.interpolate(max(d - 0.3, 0)), L.interpolate(min(d + 0.3, L.length))
            q = L.interpolate(d)
            dx, dz = b.x - a.x, b.y - a.y
            l = math.hypot(dx, dz) or 1
            y.append(
                max(g2(q.x - dz / l * o, q.y + dx / l * o) for o in np.linspace(-w / 2 - 0.1, w / 2 + 0.1, 7))
                + 0.03
            )
        y = np.maximum.accumulate(np.array(y))
        ds = S[1]
        for i in range(n - 2, -1, -1):
            y[i] = max(y[i], y[i + 1] - 0.56 * ds)  # no steeper than real stairs
        return y

    for _ in range(10):  # too steep to fit: run the bottom out a little further
        y = profile(L)
        gap = y[0] - g2(*L.coords[0])
        if gap < 0.22 or L.length > 60 or chained(k, p[0]):
            break  # another flight carries on from here
        (ax, az), (bx, bz) = L.coords[0], L.coords[1]
        l = math.hypot(bx - ax, bz - az) or 1
        e = min(gap / 0.5, 1.6)
        q = (ax - (bx - ax) / l * e, az - (bz - az) / l * e)
        if fp.contains(Point(q)) or chained(k, q):
            break
        L = LineString([q] + list(L.coords))
    for end in (0, 1):  # leave room to stand where a flight ends at a wall
        for _ in range(9):
            if L.length < 1.2 or fp.distance(Point(L.coords[-1 if end else 0])) > 0.45:
                break
            q = list(L.coords)
            a, b = (q[-1], q[-2]) if end else (q[0], q[1])
            l = math.hypot(b[0] - a[0], b[1] - a[1])
            if l <= 0.15:
                q.pop(-1 if end else 0)
            else:
                q[-1 if end else 0] = (a[0] + (b[0] - a[0]) * 0.12 / l, a[1] + (b[1] - a[1]) * 0.12 / l)
            if len(q) < 2:
                break
            L = LineString(q)
            y = profile(L)
    c = list(L.coords)
    if y[-1] - y[0] < 0.28 or (y[-1] - y[0]) / L.length < 0.05:
        flat += 1
        continue
    steps.append([R1(c), int(w * 10), [int(round(q * 100)) for q in y]])
sz = unary_union([LineString(np.array(q[0]).reshape(-1, 2) / 10).buffer(q[1] / 20 + 0.75) for q in steps])
from shapely.prepared import prep

sz = prep(sz)
# ---------- placement audit: nothing may stand where it could not stand in real life ----------
from shapely.ops import nearest_points
from shapely.prepared import prep as _prep

SOLID = unary_union(
    [g.buffer(0) for g in foot + custom_foot]
    + [Polygon(np.array(q[0]).reshape(-1, 2) / 10).buffer(0) for q in solids]
)
SPINE = unary_union([_sq(-450, -64, N - 1, S_ + 1), _sq(-67.5, 67.5, -67.5, 67.5)])
BADT = unary_union([ROADS.buffer(1.0), PATHS.buffer(0.45), SOLID.buffer(1.2)]).buffer(0)
BADF = unary_union([ROADS.buffer(0.45), SOLID.buffer(0.3)]).buffer(0)
pT, pF = _prep(BADT), _prep(BADF)
free = lambda g: box(X0 + 2, Z0 + 2, X1 - 2, Z1 - 2).difference(g)
from shapely import STRtree as _ST

bT = [g for g in ML.polys(BADT)]
tT = _ST(bT)
bF = [g for g in ML.polys(BADF)]
tF = _ST(bF)


def settle(x, z, prepd, tree, gs, reach):
    P_ = Point(x, z)
    if not prepd.contains(P_):
        return (x, z)
    for i in tree.query(P_, predicate="intersects"):
        g = gs[i]
        q = min(
            (nearest_points(r, P_)[0] for r in [g.exterior] + list(g.interiors)), key=lambda q: q.distance(P_)
        )
        d = q.distance(P_)
        if d > reach:
            return None
        e = 0.05 / max(d, 1e-3)
        return (q.x + (q.x - x) * e, q.y + (q.y - z) * e)
    return (x, z)


tn = []
mv = dr = 0
for q in trees:
    if COURTP.contains(Point(q[0], q[1])):
        if q[3] >= 4.5:
            tn.append(
                [q[0], q[1], 1] + list(q[3:])
            )  # every garden tree is a broadleaf; the two tiny ones were scan noise at the drains
        continue
    r = settle(q[0], q[1], pT, tT, bT, max(2.5, q[4] * 1.05))
    if r is None:
        dr += 1
        continue
    if r != (q[0], q[1]):
        if pT.contains(Point(r).buffer(-0.0)) and False:
            continue
        mv += 1
        if any(math.hypot(r[0] - o[0], r[1] - o[1]) < 1.6 for o in tn[-400:]):
            dr += 1
            continue
    tn.append([r[0], r[1]] + list(q[2:]))
_nt = lambda q: (
    lambda c: -232 < c[0] < -118 and -62 < c[1] < -53 and q[2] == 0 or 274 < c[0] < 320 and 3.5 < c[1] < 11.5
)(
    uv((q[0], q[1]))
)  # the library's fins read as conifers; the plaza row is placed from the aerial photo
trees = (
    [
        [*xz((u, 7)), 1, h, r]
        for u, h, r in (
            (279, 7.4, 2.3),
            (291, 7.8, 2.2),
            (296.5, 7, 2.1),
            (302.5, 7.6, 2.1),
            (308, 7.2, 2.2),
            (316, 6.8, 2),
        )
    ]
    + [[*xz(c), 1, 4.2, 1.25] for c in ((-197.3, -61), (-174.6, -61.2))]
    + [
        q
        for q in tn
        if not _nt(q)
        and not SOLID.contains(Point(q[0], q[1]))
        and not _sq(*SUBZ).contains(Point(q[0], q[1]))
        and not NPZ.contains(Point(q[0], q[1]))
    ]
    + [[*xz((-76.4 + 0.3 * (i % 2), -24.5 - i * 5.7)), 1, 7.6 + 0.5 * ((i + 1) % 3), 2.7] for i in range(8)]
    + [[*xz((-76.4 + 0.3 * (i % 2), 22.5 + i * 5.7)), 1, 7.6 + 0.5 * (i % 3), 2.7] for i in range(8)]
)
print("audit: trunks moved off roads, paths and walls", mv, "removed", dr)


def seat(l, reach=4):
    o = []
    m = d = 0
    for a in l:
        r = settle(a[0] / 10, a[1] / 10, pF, tF, bF, reach)
        if r is None:
            d += 1
            continue
        m += r != (a[0] / 10, a[1] / 10)
        o.append(dm(r) + list(a[2:]))
    return o, m, d


lamps, _m, _d = seat(lamps)
print("audit: lamps moved", _m, "removed", _d)
bins, _m, _d = seat(bins)
print("audit: bins", _m, _d)
bench_, _m, _d = seat(pts(lambda t: t.get("amenity") == "bench"))
print("audit: benches", _m, _d)
stop_, _m, _d = seat(
    [
        q
        for q in pts(lambda t: t.get("highway") == "bus_stop")
        if not (252 < uv((q[0] / 10, q[1] / 10))[0] < 306 and -95 < uv((q[0] / 10, q[1] / 10))[1] < 0)
    ],
    6,
)
print("audit: stops", _m, _d)
rack_, _m, _d = seat(pts(lambda t: t.get("amenity") == "bicycle_parking"))
print("audit: racks", _m, _d)


def face(l, target, tags=None):  # turn a thing to look at the nearest road or path (or the mapped direction)
    for a in l:
        p = Point(a[0] / 10, a[1] / 10)
        q = nearest_points(target, p)[0]
        dx, dz = q.x - p.x, q.y - p.y
        if math.hypot(dx, dz) < 0.05:
            e = min(
                (r for g in ML.polys(target) for r in [g.exterior] + list(g.interiors)),
                key=lambda r: r.distance(p),
            )
            q = e.interpolate(e.project(p))
            dx, dz = p.x - q.x, p.y - q.y
        t = next((d for x, z, d in (tags or []) if math.hypot(x - p.x, z - p.y) < 3), None)
        a.append(int(round(-t if t is not None else math.degrees(math.atan2(-dx, -dz)))))


lamps = [a for a in lamps if not ZONE.contains(Point(a[0] / 10, a[1] / 10))]
rack_ = [a for a in rack_ if not ZONE.contains(Point(a[0] / 10, a[1] / 10))]
bench_ = [a for a in bench_ if not unary_union([ZONE, FORE.buffer(2)]).contains(Point(a[0] / 10, a[1] / 10))]
stop_ = [
    a
    for a in stop_
    if min(math.hypot(a[0] / 10 - xz(q)[0], a[1] / 10 - xz(q)[1]) for q in ((-279.4, -49.7), (-262.9, -48)))
    > 7
]
face(stop_, ROADS)
face(rack_, unary_union([PATHS, ROADS]))
face(
    bench_,
    PATHS,
    [
        (p[0], p[1], float(t["direction"]))
        for t, p in ntag
        if t.get("amenity") == "bench" and str(t.get("direction", "")).replace(".", "").isdigit()
    ],
)
pR = _prep(ROADS.buffer(-0.6))
nc = len(cars)
ais = unary_union([LineString(p).buffer(1.3) for t, p, k in hw if t["highway"] in RD.RW])
pA = _prep(ais)
cars = [
    c
    for c in cars
    if pR.contains(Point(c[0] / 10, c[1] / 10)) and not pA.contains(Point(c[0] / 10, c[1] / 10))
]
print("audit: cars off asphalt or in a driving lane, removed", nc - len(cars))
# cars sit inside the stall lines: move each to the nearest stall
slots = []
LN = [(np.array(l.coords[0]), np.array(l.coords[-1])) for l in PHST]
LC = np.array([(a + b) / 2 for a, b in LN])
for i, (a, b) in enumerate(LN):
    u = (b - a) / np.hypot(*(b - a))
    n = np.array([-u[1], u[0]])
    d = LC - LC[i]
    al, ac = np.abs(d @ u), d @ n
    j = np.nonzero((al < 1) & (ac > 2.1) & (ac < 3.2))[0]
    if len(j):
        slots.append((*((LC[i] + LC[j[0]]) / 2), math.degrees(math.atan2(u[1], u[0]))))
for t, p, k in areas:
    if (
        t.get("amenity") == "parking_space"
        and p.geom_type == "Polygon"
        and t.get("parking") not in ("underground", "multi-storey")
    ):
        r = np.array(p.minimum_rotated_rectangle.exterior.coords)
        e0, e1 = r[1] - r[0], r[2] - r[1]
        e = e0 if np.hypot(*e0) > np.hypot(*e1) else e1
        slots.append((p.centroid.x, p.centroid.y, math.degrees(math.atan2(e[1], e[0]))))
SA = np.array(slots)
used = set()
nc = []
sn = ov_ = 0
TX = np.array([(q[0], q[1]) for q in trees])
for c in cars:
    x, z = c[0] / 10, c[1] / 10
    d = np.hypot(SA[:, 0] - x, SA[:, 1] - z)
    o = [i for i in np.argsort(d)[:4] if d[i] < 2.6]
    if not o:
        ov_ += 1
        continue  # not in a marked stall: leave it out
    if o:
        o = [i for i in o if i not in used]
        if not o:
            ov_ += 1
            continue
        i = int(o[0])
        used.add(i)
        x, z, c[2] = SA[i, 0], SA[i, 1], int(round(SA[i, 2]))
        sn += 1
    if (
        any(math.hypot(x - e[0] / 10, z - e[1] / 10) < 2.1 for e in nc)
        or np.hypot(TX[:, 0] - x, TX[:, 1] - z).min() < 1.6
    ):
        ov_ += 1
        continue
    nc.append([int(round(x * 10)), int(round(z * 10)), c[2], c[3]])
cars = nc
print("audit: cars snapped into stalls", sn, "of", len(cars), "dropped (doubles, trees)", ov_)
nt = len(trees)
trees = [q for q in trees if not sz.contains(Point(q[0], q[1]))]
lamps = [q for q in lamps if not sz.contains(Point(q[0] / 10, q[1] / 10))]
print("trees moved off stairs", nt - len(trees))
low = 0
from shapely import contains_xy

for q in [(Polygon(np.array(o[0]).reshape(-1, 2) / 10).buffer(0), o[4]) for o in out if o[8 - 1] != 9] + [
    (Polygon(np.array(o[0]).reshape(-1, 2) / 10).buffer(0), o[3]) for o in lm
]:
    g = q[0].buffer(-0.2)
    if g.is_empty:
        continue
    a0, b0, a1, b1 = g.bounds
    i0, i1 = max(0, int((a0 - X0) / STEP)), int((a1 - X0) / STEP) + 2
    j0, j1 = max(0, int((b0 - Z0) / STEP)), int((b1 - Z0) / STEP) + 2
    sub = H[j0:j1, i0:i1]
    m = contains_xy(g, GX[j0:j1, i0:i1], GZ[j0:j1, i0:i1]) & (sub > q[1] - 0.5)
    low += int(m.sum())
    sub[m] = q[1] - 0.5
GU = GX * CO + GZ * SI
GV = -GX * SI + GZ * CO
m = (GU > 62) & (GU < 80) & (GV > -76.5) & (GV < -64)
H[m] = np.maximum(H[m], 1.22)  # level landing where the walk north of the AQ meets the path
print("terrain points lowered under terraces", low)
# under Robert C. Brown Hall the bare-ground scan is empty: tuck the terrain below its floors
_u = GX * CO + GZ * SI
_v = -GX * SI + GZ * CO
for a0, a1, b0, b1, y in [
    (-84, -12, -178, -134, -12.6),
    (-81, -12, -134, -110, -10.2),
    (-77.5, -25, -110, -74, -7.9),
    (-61, -13, -194, -176, -12.6),
    (-88, -84, -158, -148, -12.5),
    (-84.5, -81, -133, -123, -10),
    (-81, -77.5, -110, -101, -7.4),
    (17, 67.5, -104, -69.5, 0.2),
    (20, 110, -103, -92.5, 1.4),
    (11, 74, -117, -92.5, -2),
    (8, 95, -130, -120, -2),
    (35, 50, -146, -132, -5.5),
    (26, 58, -145, -132, -6),
    (30, 52, -153, -148, -6),
    (8, 87, -167, -157, -4),
    (15, 50, -194, -169.5, -7),
    (-13, 9, -118, -99, -4.6),
    (-23, 3, -106, -97, -8.4),
    (-23.5, 9, -98, -69, -8.4),
    (-3, 24, -146, -132, -8.9),
    (60.5, 76, -146, -132, -8.9),
    (4, 9.4, -118, -110, -7.3),
    (70, 106, -90, -74, 3),
    (88, 173, 76, 85.5, 0.2),
    (107.5, 142.5, 66.5, 73.5, -4.2),
    (110, 142, 88, 117, 0.2),
    (91, 170, 119.5, 129.5, 0.2),
    (122, 130.5, 131, 150, 0.2),
    (93, 155, 152, 164, 0.2),
]:
    m = (_u > a0) & (_u < a1) & (_v > b0) & (_v < b1)
    H[m] = np.minimum(H[m], y)
print(
    "stairs built",
    len(steps),
    "flat in scan",
    flat,
    "inside buildings",
    inb,
    "total rise",
    round(sum(q[2][-1] - q[2][0] for q in steps) / 100),
    "m",
)


def lmtone(poly, h, idx):
    ln = PH.lean([c for q in poly.exterior.coords for c in q], h)
    for q in idx:
        rr = [v / 10 for v in lm[q][0]]
        g = Polygon(np.array(rr).reshape(-1, 2)).buffer(0)
        for o in idx:
            if lm[o][3] > lm[q][3] + 0.4:
                g = g.difference(Polygon(np.array(lm[o][0]).reshape(-1, 2) / 10).buffer(0.8))
        g = max(ML.polys(g), key=lambda t: t.area, default=None)
        if g is None or g.area < 12:
            continue
        c = PH.roof(
            [c for t in g.exterior.coords for c in t],
            [[c for t in h2.coords for c in t] for h2 in g.interiors],
            *ln
        )
        if c is not None:
            lm[q][7] = PH.hexs(np.clip(c * 1.1, 0, 236))
    for q, y, c, a in PH.skylights(
        [c for t in poly.exterior.coords for c in t], [], *ln, max(lm[o][3] for o in idx)
    ):
        m = np.array(q).reshape(-1, 2).mean(0)
        y = float(
            np.median(
                ML.dsm(
                    [m[0], (q[0] + m[0]) / 2, (q[4] + m[0]) / 2], [m[1], (q[1] + m[1]) / 2, (q[5] + m[1]) / 2]
                )
            )
        )
        skyl.append([R1([(q[i], q[i + 1]) for i in range(0, 8, 2)]), round(y + 0.3, 2), c])


for poly, h in ((W1, 16), (Bp, 13)):
    lmtone(
        poly,
        h,
        [
            i
            for i, l in enumerate(lm)
            if l[5] in (0, 4)
            and Polygon(np.array(l[0]).reshape(-1, 2) / 10)
            .buffer(0)
            .representative_point()
            .within(poly.buffer(2))
        ],
    )
skyl = [
    q
    for q in skyl
    if math.hypot(
        np.mean(q[0][0::2]) / 10 - xz((-189, 64.5))[0], np.mean(q[0][1::2]) / 10 - xz((-189, 64.5))[1]
    )
    > 15
]
cut = Polygon([xz(p) for p in ((-427, -23.3), (-361, -23.3), (-361, -16), (-427, -16))])
n2 = []  # the West Mall skylight leans against the building here
for q in lm:
    g = Polygon(np.array(q[0]).reshape(-1, 2) / 10, [np.array(h).reshape(-1, 2) / 10 for h in q[1]]).buffer(0)
    if q[3] < -2.5 or not g.intersects(cut):
        n2.append(q)
        continue
    for t in ML.polys(g.difference(cut)):
        if t.area > 0.5:
            n2.append([R1(t.exterior.coords[:-1]), [R1(h.coords[:-1]) for h in t.interiors]] + list(q[2:]))
lm = n2
skyl = [q for q in skyl if not cut.contains(Point(np.mean(q[0][0::2]) / 10, np.mean(q[0][1::2]) / 10))]
tint = PH.tree_tint(trees)
print("skylights", len(skyl))
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
lamps = [q for q in lamps if not LOOP.buffer(2).contains(Point(q[0] / 10, q[1] / 10))]
_co = []
_cb = []  # no two parked cars may overlap
for q in cars:
    a = math.radians(q[2])
    c_, s_ = math.cos(a), math.sin(a)
    g = Polygon(
        [
            (q[0] / 10 + c_ * x - s_ * y, q[1] / 10 + s_ * x + c_ * y)
            for x, y in ((-2.15, -0.88), (2.15, -0.88), (2.15, 0.88), (-2.15, 0.88))
        ]
    )
    if any(
        abs(o.centroid.x - g.centroid.x) < 5
        and abs(o.centroid.y - g.centroid.y) < 5
        and o.intersection(g).area > 0.25
        for o in _cb
    ):
        continue
    _co.append(q)
    _cb.append(g)
print("cars overlapping another, removed", len(cars) - len(_co))
cars = _co
_okz = ROADS.buffer(0.35)
_sol = SOLID.buffer(0.4)
_k = []
for q, g in zip(
    cars, _cb
):  # the whole car must stand on asphalt, clear of walls, and the lots are only about two thirds full
    if not _okz.contains(g) or _sol.intersects(g) or BLUEZ.intersects(g) and (q[0] * 7 + q[1] * 13) % 5:
        continue
    if (q[0] * 31 + q[1] * 17) % 100 < 34:
        continue
    _k.append(q)
print("cars kept in marked stalls", len(_k), "of", len(cars))
cars = _k
_in = lambda q: NPZ.contains(Point(q[0] / 10, q[1] / 10)) or (
    lambda c: SUBZ[0] - 0.5 < c[0] < SUBZ[1] and SUBZ[2] - 0.5 < c[1] < SUBZ[3]
)(uv((q[0] / 10, q[1] / 10)))
bench_ = [
    q
    for q in bench_
    if not any(
        abs(uv((q[0] / 10, q[1] / 10))[0] - u) < 2.8 and abs(uv((q[0] / 10, q[1] / 10))[1] - 7) < 2.2
        for u in (279, 291, 296.5, 302.5, 308, 316)
    )
]
lamps = [q for q in lamps if not _in(q)]
bench_ = [q for q in bench_ if not _in(q)]
rack_ = [q for q in rack_ if not _in(q)]
bins = [q for q in bins if not _in(q)]


def _rcb(r):
    u, v = uv((np.mean(r[0::2]) / 10, np.mean(r[1::2]) / 10))
    return (
        -90 < u < 112
        and -196 < v < -72.5
        or 86 < u < 175
        and 65 < v < 166
        or -5 < u < 290
        and 178.2 < v < 233
    )


skyl = [q for q in skyl if not _rcb(q[0])]  # Brown Hall has its own skylights in src/rcb.js
water = [
    q
    for q in water
    if not (lambda c: -25 < c[0] < 12 and -100 < c[1] < -73)(
        uv((np.mean(q[0][0::2]) / 10, np.mean(q[0][1::2]) / 10))
    )
]  # the pond court is built in src/edu.js
world = dict(
    fine=dict(u=FU, v=FV, n=FNX, m=FNZ, r=FR, h=b64(np.round(FINE * 100).astype("<i2"))),
    cp=CPO,
    isl=ISL,
    cars=cars,
    sky=skyl,
    roofc=roofs_c,
    steps=steps,
    up=UP,
    roofs=roofs,
    hedges=hedges,
    court=b64(np.round(COURT * 100).astype("<i2")),
    b=[X0, X1, Z0, Z1],
    core=CORE,
    step=STEP,
    gw=H.shape[1],
    gh=H.shape[0],
    h=b64(np.round(H * 100).astype("<i2")),
    o=[-3050, -1750, OS, OH.shape[1], OH.shape[0]],
    oh=b64(np.round(OH * 10).astype("<i2")),
    sea=round(-G0 + 0.4, 1),
    plat=PLAT,
    bld=out,
    names=names,
    water=water,
    trees=b64(
        np.array(
            [
                [round(a * 10), round(b * 10), c, round(d * 10), round(e * 10), w]
                for (a, b, c, d, e), w in zip(trees, tint)
            ],
            "<i2",
        )
    ),
    bins=bins,
    lamps=lamps,
    benches=[q for q in bench_ if not _sq(-123, -94, -13, 13.4).contains(Point(q[0] / 10, q[1] / 10))],
    stops=stop_,
    racks=rack_,
    ov=[
        [
            c,
            [
                [
                    [int(round(v * 100)) for q in r.coords[:-1] for v in q]
                    for r in [g.exterior] + list(g.interiors)
                ]
                for g in RD.tiles(G, X0, Z0)
            ],
        ]
        for c, G in GL + OV
    ],
    cls=[CW, CH],
    lm=lm,
    solids=solids,
    asb=asb,
    obs=og,
)
json.dump(world, open("data/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
import os

print(
    "H",
    H.min(),
    H.max(),
    H.shape,
    "bld",
    len(out),
    "trees",
    mapped,
    len(trees),
    "lamps",
    len(lamps),
    "bins",
    len(bins),
    "water",
    len(water),
    "woods ha",
    woods.area / 1e4,
    [(f, os.path.getsize("data/" + f) // 1024) for f in os.listdir("data")],
    img.shape,
)
