"""Scores the built world against the LiDAR surface: roof heights, outlines of upper levels, and ground."""

import sys, json, base64

sys.path.insert(0, "tools")
import massing as ML, cv2
from geo import *


def score(path, label):
    W = json.load(open(path))
    X0, X1, Z0, Z1 = W["b"]
    w, h = int(X1 - X0), int(Z1 - Z0)
    M = np.full((h, w), np.nan)
    xs = np.arange(X0, X0 + w) + 0.5
    zs = np.arange(Z0, Z0 + h) + 0.5
    A, B = np.meshgrid(xs, zs)
    D = ML.dsm(A.ravel(), B.ravel()).reshape(A.shape)
    core = np.zeros((h, w), np.uint8)

    def put(r, hs, y):
        m = np.zeros((h, w), np.uint8)
        cv2.fillPoly(
            m,
            [np.round((np.array(q).reshape(-1, 2) / 10 - (X0, Z0)) * 16).astype(np.int32) for q in [r] + hs],
            1,
            cv2.LINE_8,
            4,
        )
        return m

    for b in W["bld"]:
        m = put(b[0], b[1], 0) > 0
        M[m] = np.fmax(M[m], b[4])
        core |= cv2.erode(m.astype(np.uint8), np.ones((3, 3)))
    for l in W["lm"]:
        m = put(l[0], l[1], 0) > 0
        M[m] = np.fmax(M[m], l[3])
        core |= cv2.erode(m.astype(np.uint8), np.ones((3, 3)))
    for V, T in W.get("roofs", []):
        V = np.array(V).reshape(-1, 3) / 10
        for t in T and np.array(T).reshape(-1, 3):
            m = put((V[t][:, :2] * 10).round().astype(int).ravel().tolist(), [], 0) > 0
            M[m] = V[t][:, 2].mean()
    e = (M - D)[(core > 0) & ~np.isnan(M)]
    a = abs(e)
    print(
        f"{label}: roof area {len(e)/1e4:.1f} ha  median error {np.median(a):.2f} m  within 1 m {100*(a<1).mean():.0f}%  within 2 m {100*(a<2).mean():.0f}%  off by >4 m {100*(a>4).mean():.0f}%"
    )
    H = np.frombuffer(base64.b64decode(W["h"]), "<i2").reshape(W["gh"], W["gw"]) / 100
    G = ML.dem(A.ravel(), B.ravel()).reshape(A.shape)
    st = W["step"]
    c = cv2.remap(
        H.astype(np.float32),
        ((A - X0) / st).astype(np.float32),
        ((B - Z0) / st).astype(np.float32),
        cv2.INTER_LINEAR,
    )
    gm = (core == 0) & (abs(A) > 110)
    g = abs(c - G)[gm]
    print(f"{label}: open ground median error {np.median(g):.2f} m, 95% within {np.percentile(g,95):.2f} m")
    bad = np.where((abs(M - D) > 4) & (core > 0), 1, 0).astype(np.uint8)
    n, l, s, ce = cv2.connectedComponentsWithStats(
        cv2.morphologyEx(bad, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    )
    o = np.argsort(-s[1:, 4])[:8] + 1
    print(
        "  worst patches (u,v,m2,model-scan):",
        [
            (
                *[round(q) for q in uv((X0 + ce[i][0], Z0 + ce[i][1]))],
                int(s[i, 4]),
                round(float(np.nanmedian((M - D)[l == i])), 1),
            )
            for i in o
        ],
    )


for a in sys.argv[1:]:
    score(a, a.split("/")[-1])
