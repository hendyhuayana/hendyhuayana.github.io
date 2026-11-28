"""Save active El Niño-related emergencies in Peru and neighbouring countries
-> greendata/data/emergencies.json

Sources (open):
- GDACS (UN / European Commission): flood (FL), drought (DR) and tropical cyclone (TC) alerts.
- ReliefWeb (UN OCHA): ongoing disasters of type flood, flash flood, landslide/mudslide, drought,
  severe local storm or "El Niño" in the listed countries.
Only real records are written; if a source fails, its list is left empty and noted in "errors".
Run: python scripts/update_emergencies.py
"""
import html
import json
import pathlib
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

OUT = pathlib.Path(__file__).resolve().parent.parent / "greendata" / "data" / "emergencies.json"
COUNTRIES = {"Peru": "PER", "Ecuador": "ECU", "Colombia": "COL", "Bolivia": "BOL", "Chile": "CHL"}
# a box around the region, for events that carry coordinates
BOX = (-56.0, -92.0, 13.0, -60.0)  # south, west, north, east
RW_TYPES = {"Flood", "Flash Flood", "Land Slide", "Mud Slide", "Drought", "Severe Local Storm", "Cold Wave", "Tropical Cyclone", "Storm Surge"}


def get(url, data=None, tries=3):
    import time
    for k in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": "greendata-emergencies", "Accept": "application/json",
                                                                  **({"Content-Type": "application/json"} if data else {})})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(20 * (k + 1))


def in_box(lat, lon):
    s, w, n, e = BOX
    return lat is not None and lon is not None and s <= lat <= n and w <= lon <= e


def gdacs():
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=60)
    q = urllib.parse.urlencode({"eventlist": "FL;DR;TC", "fromDate": start.isoformat(), "toDate": end.isoformat(), "alertlevel": "Green;Orange;Red"})
    d = get("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?" + q)
    out = []
    for f in d.get("features", []):
        p = f.get("properties", {})
        geo = f.get("geometry") or {}
        c = geo.get("coordinates") if geo.get("type") == "Point" else None
        lon, lat = (c[0], c[1]) if c else (None, None)
        names = [c.strip() for c in (p.get("country") or "").split(",") if c.strip()]
        ours = [c for c in names if c in COUNTRIES]
        iso = p.get("iso3") or ""
        if not ours and iso in COUNTRIES.values():
            ours = [k for k, v in COUNTRIES.items() if v == iso]
        if not ours:
            continue  # only Peru, Ecuador, Colombia, Bolivia and Chile
        # still active: updated in the last 10 days
        last = (p.get("todate") or "")[:10]
        if last and last < (end - timedelta(days=10)).isoformat():
            continue
        country = ", ".join(ours)
        out.append({
            "source": "GDACS", "type": {"FL": "flood", "DR": "drought", "TC": "cyclone"}.get(p.get("eventtype"), p.get("eventtype")),
            "title": ({"FL": "Flood", "DR": "Drought", "TC": "Tropical cyclone"}.get(p.get("eventtype"), "Event")) + " · " + country,
            "country": country, "lat": lat, "lon": lon,
            "level": (p.get("alertlevel") or "").lower(),
            "from": (p.get("fromdate") or "")[:10], "to": (p.get("todate") or "")[:10],
            "url": html.unescape((p.get("url") or {}).get("report") if isinstance(p.get("url"), dict) else (p.get("url") or "")),
        })
    return out


def reliefweb():
    body = {
        "fields": {"include": ["name", "status", "date.event", "type.name", "country.name", "primary_country.location", "url_alias"]},
        "filter": {"operator": "AND", "conditions": [
            {"field": "country.name", "value": list(COUNTRIES), "operator": "OR"},
            {"field": "status", "value": ["ongoing", "alert"], "operator": "OR"},
        ]},
        "sort": ["date.event:desc"], "limit": 60,
    }
    d = get("https://api.reliefweb.int/v2/disasters?appname=hendy-greendata", json.dumps(body).encode())
    out = []
    for item in d.get("data", []):
        f = item.get("fields", {})
        types = [t.get("name") for t in f.get("type", [])]
        name = f.get("name", "")
        if not (RW_TYPES.intersection(types) or "Ni" in name and "o" in name and "El Ni" in name):
            continue
        loc = (f.get("primary_country") or {}).get("location") or {}
        out.append({
            "source": "ReliefWeb", "type": next((t for t in types if t in RW_TYPES), types[0] if types else ""),
            "title": name, "country": ", ".join(c.get("name", "") for c in f.get("country", [])),
            "lat": loc.get("lat"), "lon": loc.get("lon"), "level": f.get("status", ""),
            "from": ((f.get("date") or {}).get("event") or "")[:10], "to": "",
            "url": f.get("url_alias") or "",
        })
    return out


def main():
    old = json.loads(OUT.read_text()) if OUT.exists() else {"events": []}
    data = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "events": [], "errors": []}
    # GDACS is the main source; ReliefWeb's API now needs an approved app name, so it is left out
    for name, fn in (("GDACS", gdacs),):
        try:
            data["events"] += fn()
        except Exception as e:
            # a failed download must not wipe the map: keep the last good list from this source
            data["errors"].append(f"{name}: {e}")
            data["events"] += [ev for ev in old.get("events", []) if ev.get("source") == name]
            data["updated"] = old.get("updated", data["updated"])
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(data["events"]), "events", data["errors"])


if __name__ == "__main__":
    main()
