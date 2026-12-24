"""Independent check on the finished data: is anything standing where it should not be?   python3 tools/check_places.py"""

import json, base64, numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
import shapely

W = json.load(open("data/world.json"))
T = np.frombuffer(base64.b64decode(W["trees"]), "<i2").reshape(-1, 6) / 10
G = lambda cs: unary_union(
    [
        Polygon(
            np.array(r[0]).reshape(-1, 2) / 100, [np.array(h).reshape(-1, 2) / 100 for h in r[1:]]
        ).buffer(0)
        for c, g in W["ov"]
        if c in cs
        for r in g
    ]
)
from geo import uv

_u, _v = uv((T[:, 0], T[:, 1])) if not isinstance(uv((0, 0))[0], np.ndarray) else (T[:, 0], T[:, 1])
T = T[
    ~((_u > 274) & (_u < 320) & (abs(_v - 7) < 0.6))
]  # street trees in their own beds at the bus loop plaza
road = G(("#7a7a7d", "#858588"))
walk = unary_union(
    [
        G((c,))
        for c in (
            "#b9b5ac",
            "#c2bdb2",
            "#929294",
            "#9a8260",
            "#b0a68f",
            "#b5ab94",
            "#b0a287",
            "#9d7f5c",
            "#8f6f4c",
            "#9d8a6b",
        )
    ]
)
bld = unary_union(
    [
        Polygon(np.array(q[0]).reshape(-1, 2) / 10, [np.array(h).reshape(-1, 2) / 10 for h in q[1]]).buffer(0)
        for q in W["bld"]
        if q[2] <= q[3]
    ]
    + [Polygon(np.array(q[0]).reshape(-1, 2) / 10).buffer(0) for q in W["solids"]]
)
st = unary_union(
    [shapely.LineString(np.array(r).reshape(-1, 2) / 10).buffer(w / 20) for r, w, y in W["steps"]]
)
bad = 0
for n, P in (
    ("trees", T[:, :2]),
    ("lamps", np.array(W["lamps"])[:, :2] / 10),
    ("bins", np.array(W["bins"])[:, :2] / 10),
    ("benches", np.array(W["benches"])[:, :2] / 10),
    ("bus stops", np.array(W["stops"])[:, :2] / 10),
    ("bike racks", np.array(W["racks"])[:, :2] / 10),
    ("cars", np.array([c[:2] for c in W["cars"]]) / 10),
):
    q = shapely.points(P)
    c = lambda g: int(shapely.contains(g, q).sum())
    r = dict(road=c(road), path=c(walk), building=c(bld), stairs=c(st))
    m = 0 if n == "cars" else r["road"]
    m += r["building"] + (r["path"] if n == "trees" else 0)
    bad += m
    print(
        f'{n:11}{len(P):6}  on road {r["road"]}, on path {r["path"]}, in building {r["building"]}, on stairs {r["stairs"]}'
    )
print("MISPLACED", bad)
