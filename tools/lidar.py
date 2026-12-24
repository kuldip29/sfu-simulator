"""Mosaics the LidarBC 1 m tiles in raw/lidar onto a 1 m local grid -> raw/lidar_local.npz (dsm, dem; metres above sea level)."""

import sys, glob

sys.path.insert(0, "tools")
from geo import *
import rasterio
from rasterio.merge import merge
from pyproj import Transformer
from scipy.ndimage import map_coordinates

X0, X1, Z0, Z1 = -1000, 935, -640, 845


def load(pat):
    s = [rasterio.open(f) for f in sorted(glob.glob(pat))]
    a, t = merge(s, nodata=-9999)
    a = a[0].astype(float)
    print(
        pat,
        [(q.crs.to_string()[:60], q.nodata, q.shape) for q in s][:1],
        a.shape,
        "missing",
        (a < -100).mean(),
    )
    a[a < -100] = np.nan
    return a, t, s[0].crs


if __name__ == "__main__":
    dsm, t, crs = load("raw/lidar/*_dsm.tif")
    dem, t2, _ = load("raw/lidar/*[0-9].tif")
    x = np.arange(X0, X1) + 0.5
    z = np.arange(Z0, Z1) + 0.5
    GX, GZ = np.meshgrid(x, z)
    lat, lon = unproj(GX, GZ)
    epsg = crs.to_epsg() or 3157
    print("crs", crs.to_string()[:200])
    E, N = Transformer.from_crs(4326, crs, always_xy=True).transform(lon, lat)

    def s(a, t):
        return map_coordinates(a, [(N - t.f) / t.e - 0.5, (E - t.c) / t.a - 0.5], order=1, cval=np.nan)

    S, G = s(dsm, t), s(dem, t2)
    print(
        "nan",
        np.isnan(S).mean(),
        np.isnan(G).mean(),
        "ground",
        np.nanmin(G),
        np.nanmax(G),
        "origin",
        G[int(-Z0), int(-X0)],
    )
    np.savez_compressed("raw/lidar_local.npz", dsm=S.astype("f4"), dem=G.astype("f4"), b=[X0, X1, Z0, Z1])
