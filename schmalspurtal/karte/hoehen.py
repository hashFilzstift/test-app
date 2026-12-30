"""Fasst die Copernicus-Kacheln zu einem Höhenraster mit 50 m Weite in Dezimetern zusammen (Transversale Mercator-Projektion um 13,4° Ost)."""
import glob
import numpy as np
import rasterio
from rasterio.merge import merge
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin

PROJ = '+proj=tmerc +lat_0=51 +lon_0=13.4 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m'
X0, X1, Y0, Y1, W = -120000, 124000, -92000, 86000, 50
quelle, t = merge([rasterio.open(p) for p in sorted(glob.glob('*.tif'))])
print(quelle.shape, quelle.min(), quelle.max())
ziel = np.zeros(((Y1 - Y0) // W, (X1 - X0) // W), np.float32)
reproject(quelle[0], ziel, src_transform=t, src_crs='EPSG:4326', dst_transform=from_origin(X0, Y1, W, W), dst_crs=PROJ, resampling=Resampling.average)
print(ziel.shape, ziel.min(), ziel.max())
np.savez_compressed('hoehen.npz', h=np.round(ziel * 10).astype(np.int16), rand=[X0, X1, Y0, Y1, W])
