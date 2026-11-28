"""Temporary: downloads NASA GIBS imagery over Peru for a promo video. Branch will be deleted."""
import datetime as dt, os, time, urllib.request, urllib.parse
WMS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
BOXES = {"wide": (-32, -92, 8, -69.5), "north": (-14, -86, 2, -77)}  # lat_min, lon_min, lat_max, lon_max
W, H = 1080, 1920
def get(layer, box, path, time_=None, fmt="image/png"):
    if os.path.exists(path): return
    q = dict(SERVICE="WMS", REQUEST="GetMap", VERSION="1.3.0", LAYERS=layer, STYLES="", CRS="EPSG:4326",
             BBOX=",".join(map(str, BOXES[box])), WIDTH=W, HEIGHT=H, FORMAT=fmt, TRANSPARENT="TRUE")
    if time_: q["TIME"] = time_
    url = WMS + "?" + urllib.parse.urlencode(q)
    for i in range(4):
        try:
            data = urllib.request.urlopen(url, timeout=120).read()
            if data[:4] in (b"\x89PNG", b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1", b"\xff\xd8\xff\xdb"):
                open(path, "wb").write(data); print("ok", path, len(data)); return
            print("bad", path, data[:200])
        except Exception as e: print("err", path, e)
        time.sleep(3)
os.makedirs("video-assets/out", exist_ok=True)
end = dt.date.today() - dt.timedelta(days=2)
for box in BOXES:
    get("VIIRS_Black_Marble", box, f"video-assets/out/{box}_base.png", "2016-01-01")
    get("BlueMarble_ShadedRelief_Bathymetry", box, f"video-assets/out/{box}_relief.jpg", None, "image/jpeg")
    get("Coastlines_15m", box, f"video-assets/out/{box}_coast.png")
    get("Reference_Features_15m", box, f"video-assets/out/{box}_features.png")
    get("Reference_Labels_15m", box, f"video-assets/out/{box}_labels.png")
    for d in (end, end.replace(year=end.year - 1)):
        get("GHRSST_L4_MUR_Sea_Surface_Temperature", box, f"video-assets/out/{box}_sst_{d}.png", str(d))
        get("GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies", box, f"video-assets/out/{box}_anom_{d}.png", str(d))
# anomaly animation: every 3 days over the last year (wide) and the last 120 days daily (north)
d = end.replace(year=end.year - 1)
while d <= end:
    get("GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies", "wide", f"video-assets/out/anim_wide_{d}.png", str(d))
    d += dt.timedelta(days=3)
d = end - dt.timedelta(days=120)
while d <= end:
    get("GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies", "north", f"video-assets/out/anim_north_{d}.png", str(d))
    d += dt.timedelta(days=1)
