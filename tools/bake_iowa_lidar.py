#!/usr/bin/env python3
"""
Bake authoritative Iowa 2020 1-meter QL2 Bare-Earth LiDAR DEM, First-Return DSM canopy,
and OpenStreetMap vector polylines for Hurstville Lime Kilns (Jackson County, Iowa)
into the zero-dependency offline module src/dem_data.js.

Primary Data Sources:
  - Iowa Geographic Map Server (ISU / Iowa DNR 2020 Statewide QL2 LiDAR):
      https://ortho.gis.iastate.edu/arcgis/rest/services/ortho/lidar_2020_dem/ImageServer
      https://ortho.gis.iastate.edu/arcgis/rest/services/ortho/lidar_2020_dsm/ImageServer
  - OpenStreetMap vector geometry (Hurstville Rd, US-61, North Fork Maquoketa River, Hurstville Branch)
"""

import base64
import io
import json
import math
import struct
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from PIL import Image

# True North-Up metric origin at Hurstville Lime Kilns park apron
ORIGIN_LAT = 42.096708
ORIGIN_LON = -90.682506
BASE_ELEVATION_M = 200.80  # ~658.8 ft ASL (real Iowa 2020 LiDAR park apron)
M_PER_LAT = 111132.0
M_PER_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))

# Exact leaf-off orthophoto kiln footprints & clearings to exclude from CHM tree extraction
KILN_CENTERS = [
    (24.5, -26.5),
    (17.5, -9.0),
    (9.0, 9.0),
    (0.0, 26.5),
]
SHELTER_CENTER = (20.5, -48.0)


def to_local(lat, lon):
    return ((lon - ORIGIN_LON) * M_PER_LON, -(lat - ORIGIN_LAT) * M_PER_LAT)


def fetch_isu_f32(service, minx, maxx, minz, maxz, nx, nz, interp="RSP_BilinearInterpolation"):
    min_lon = ORIGIN_LON + minx / M_PER_LON
    max_lon = ORIGIN_LON + maxx / M_PER_LON
    min_lat = ORIGIN_LAT - maxz / M_PER_LAT
    max_lat = ORIGIN_LAT - minz / M_PER_LAT
    params = urllib.parse.urlencode(
        {
            "bbox": f"{min_lon},{min_lat},{max_lon},{max_lat}",
            "bboxSR": "4326",
            "size": f"{nx},{nz}",
            "imageSR": "4326",
            "format": "tiff",
            "pixelType": "F32",
            "interpolation": interp,
            "f": "image",
        }
    )
    url = f"https://ortho.gis.iastate.edu/arcgis/rest/services/ortho/{service}/ImageServer/exportImage?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "HurstvilleExplorerBake/2.0"})
    data = urllib.request.urlopen(req, timeout=45).read()
    im = Image.open(io.BytesIO(data))
    return im


def encode_dem_image(im, minx, maxx, minz, maxz, scale=100.0):
    nx, nz = im.width, im.height
    px = im.load()
    vals = []
    mn, mx = 1e9, -1e9
    for r in range(nz):
        for c in range(nx):
            v = float(px[c, r])
            if math.isnan(v) or v < 120.0 or v > 400.0:
                v = BASE_ELEVATION_M
            rel = v - BASE_ELEVATION_M
            mn = min(mn, rel)
            mx = max(mx, rel)
            q = max(-32000, min(32000, int(round(rel * scale))))
            vals.append(q)
    raw = struct.pack(f"<{len(vals)}h", *vals)
    b64 = base64.b64encode(raw).decode("ascii")
    return {
        "minX": minx,
        "maxX": maxx,
        "minZ": minz,
        "maxZ": maxz,
        "nx": nx,
        "nz": nz,
        "scale": scale,
        "minRelM": round(mn, 3),
        "maxRelM": round(mx, 3),
        "b64": b64,
    }


def extract_canopy_trees(dem_im, dsm_im, minx, maxx, minz, maxz):
    """Detect real tree crowns from Iowa 2020 LiDAR CHM = DSM - DEM via local maxima."""
    nx, nz = dem_im.width, dem_im.height
    p_dem = dem_im.load()
    p_dsm = dsm_im.load()

    chm = [[0.0] * nx for _ in range(nz)]
    for r in range(nz):
        for c in range(nx):
            d = float(p_dem[c, r])
            s = float(p_dsm[c, r])
            if not math.isnan(d) and not math.isnan(s) and 150 < d < 350 and 150 < s < 350:
                chm[r][c] = max(0.0, s - d)

    # Local maxima with spacing radius 4px (~6-8m) and height between 4.5m and 24m
    candidates = []
    rad = 4
    for r in range(rad, nz - rad):
        for c in range(rad, nx - rad):
            h = chm[r][c]
            if h < 4.5 or h > 24.0:
                continue
            is_peak = True
            for dr in range(-rad, rad + 1):
                for dc in range(-rad, rad + 1):
                    if dr == 0 and dc == 0:
                        continue
                    if chm[r + dr][c + dc] > h:
                        is_peak = False
                        break
                if not is_peak:
                    break
            if not is_peak:
                continue
            wx = minx + (c / (nx - 1)) * (maxx - minx)
            wz = minz + (r / (nz - 1)) * (maxz - minz)

            # Exclude kiln masonry / stacks / picnic shelter / scrap yard buildings at SE corner
            if any(math.hypot(wx - kx, wz - kz) < 7.5 for kx, kz in KILN_CENTERS):
                continue
            if math.hypot(wx - SHELTER_CENTER[0], wz - SHELTER_CENTER[1]) < 8.5:
                continue
            if wx > 25 and wz > 46:  # south commercial yard buildings
                continue
            # Exclude open gravel lot & road corridor
            if -32 < wx < 2 and -42 < wz < 20:
                continue
            candidates.append((round(wx, 1), round(wz, 1), round(h, 1)))

    # Keep top 150 well-spaced real tree crowns (greedy spacing >= 6.5m)
    candidates.sort(key=lambda t: -t[2])
    trees = []
    for wx, wz, h in candidates:
        if any(math.hypot(wx - tx, wz - tz) < 6.8 for tx, tz, _ in trees):
            continue
        trees.append([wx, wz, h])
        if len(trees) >= 150:
            break
    return trees


def fetch_osm_features():
    osm_url = "https://api.openstreetmap.org/api/0.6/map?bbox=-90.688,42.092,-90.673,42.101"
    req = urllib.request.Request(osm_url, headers={"User-Agent": "HurstvilleExplorerBake/2.0"})
    root = ET.fromstring(urllib.request.urlopen(req, timeout=25).read())
    nodes = {n.attrib["id"]: (float(n.attrib["lat"]), float(n.attrib["lon"])) for n in root.findall("node")}

    def extract_way(wid):
        for w in root.findall("way"):
            if w.attrib["id"] == wid:
                pts = [to_local(*nodes[nd.attrib["ref"]]) for nd in w.findall("nd") if nd.attrib["ref"] in nodes]
                return [[round(x, 1), round(z, 1)] for x, z in pts if -260 <= x <= 680 and -370 <= z <= 420]
        return []

    return {
        "hurstvilleRoad": extract_way("1229188221"),
        "us61Northbound": extract_way("117609480"),
        "us61Southbound": extract_way("48268476"),
        "northForkRiver": extract_way("48202211"),
        "hurstvilleBranchEast": extract_way("49455445"),
        "hurstvilleBranchWest": extract_way("1021731392"),
    }


def main():
    print("1/4 Fetching Tier 0 (1.0m native Iowa 2020 QL2 LiDAR DEM) cliff-core grid...")
    im_cliff = fetch_isu_f32("lidar_2020_dem", -45, 165, -85, 85, 211, 171)
    cliff_dem = encode_dem_image(im_cliff, -45, 165, -85, 85, scale=100.0)
    print(f"    CLIFF_DEM: {cliff_dem['nx']}x{cliff_dem['nz']} ({cliff_dem['minRelM']}m..{cliff_dem['maxRelM']}m rel)")

    print("2/4 Fetching Tier 1 (3.0m Iowa 2020 QL2 LiDAR DEM + DSM) park/bluff grid...")
    im_mid_dem = fetch_isu_f32("lidar_2020_dem", -135, 225, -165, 165, 121, 111)
    im_mid_dsm = fetch_isu_f32("lidar_2020_dsm", -135, 225, -165, 165, 121, 111)
    inner_dem = encode_dem_image(im_mid_dem, -135, 225, -165, 165, scale=100.0)
    canopy_trees = extract_canopy_trees(im_mid_dem, im_mid_dsm, -135, 225, -165, 165)
    print(f"    INNER_DEM: {inner_dem['nx']}x{inner_dem['nz']} ({inner_dem['minRelM']}m..{inner_dem['maxRelM']}m rel)")
    print(f"    CHM Trees extracted: {len(canopy_trees)}")

    print("3/4 Fetching Tier 2 (9.0m Iowa 2020 QL2 LiDAR DEM) 900m x 750m valley grid...")
    im_outer = fetch_isu_f32("lidar_2020_dem", -240, 660, -350, 400, 101, 85)
    outer_dem = encode_dem_image(im_outer, -240, 660, -350, 400, scale=50.0)
    print(f"    OUTER_DEM: {outer_dem['nx']}x{outer_dem['nz']} ({outer_dem['minRelM']}m..{outer_dem['maxRelM']}m rel)")

    print("4/4 Fetching OpenStreetMap vector polylines...")
    osm = fetch_osm_features()
    for k, v in osm.items():
        print(f"    OSM {k}: {len(v)} pts")

    js = f"""// Auto-baked by tools/bake_iowa_lidar.py from authoritative Iowa 2020 1-meter QL2 LiDAR
// Sources:
//   - Iowa Geographic Map Server (ISU / Iowa DNR 2020 QL2 LiDAR DEM & DSM)
//     https://ortho.gis.iastate.edu/arcgis/rest/services/ortho/lidar_2020_dem/ImageServer
//     https://ortho.gis.iastate.edu/arcgis/rest/services/ortho/lidar_2020_dsm/ImageServer
//   - OpenStreetMap road, highway, creek, and river centerlines
// Site: Hurstville Lime Kilns Historic District, Jackson County, Iowa
// Origin: {ORIGIN_LAT:.6f} N, {ORIGIN_LON:.6f} W (Base elevation {BASE_ELEVATION_M:.2f} m / {BASE_ELEVATION_M * 3.28084:.1f} ft ASL)
// Coordinate frame: True North-Up (+X = East, -Z = North, +Z = South, -X = West, +Y = Up relative to base)

export const DEM_META = {{
  originLat: {ORIGIN_LAT:.6f},
  originLon: {ORIGIN_LON:.6f},
  baseElevationM: {BASE_ELEVATION_M:.2f},
  metersPerLat: {M_PER_LAT:.1f},
  metersPerLon: {M_PER_LON:.2f},
  source: 'Iowa 2020 1m QL2 LiDAR DEM & DSM (ISU GIS / Iowa DNR) + OpenStreetMap',
}};

// Tier 0: Native 1.0 m bare-earth LiDAR covering kilns, cooling slabs, 22-25 ft cliff & 748.6 ft First Quarry Cliff
export const CLIFF_DEM_SPEC = {{
  minX: {cliff_dem["minX"]},
  maxX: {cliff_dem["maxX"]},
  minZ: {cliff_dem["minZ"]},
  maxZ: {cliff_dem["maxZ"]},
  nx: {cliff_dem["nx"]},
  nz: {cliff_dem["nz"]},
  scale: {cliff_dem["scale"]},
  minRelM: {cliff_dem["minRelM"]},
  maxRelM: {cliff_dem["maxRelM"]},
  b64: {json.dumps(cliff_dem["b64"])},
}};

// Tier 1: 3.0 m bare-earth LiDAR covering park, curved Hurstville Rd, US-61, and Hurstville Branch
export const INNER_DEM_SPEC = {{
  minX: {inner_dem["minX"]},
  maxX: {inner_dem["maxX"]},
  minZ: {inner_dem["minZ"]},
  maxZ: {inner_dem["maxZ"]},
  nx: {inner_dem["nx"]},
  nz: {inner_dem["nz"]},
  scale: {inner_dem["scale"]},
  minRelM: {inner_dem["minRelM"]},
  maxRelM: {inner_dem["maxRelM"]},
  b64: {json.dumps(inner_dem["b64"])},
}};

// Tier 2: 9.0 m bare-earth LiDAR covering full 900m x 750m valley out to North Fork Maquoketa River & 785 ft Quarry Bluff
export const OUTER_DEM_SPEC = {{
  minX: {outer_dem["minX"]},
  maxX: {outer_dem["maxX"]},
  minZ: {outer_dem["minZ"]},
  maxZ: {outer_dem["maxZ"]},
  nx: {outer_dem["nx"]},
  nz: {outer_dem["nz"]},
  scale: {outer_dem["scale"]},
  minRelM: {outer_dem["minRelM"]},
  maxRelM: {outer_dem["maxRelM"]},
  b64: {json.dumps(outer_dem["b64"])},
}};

// Real tree crown positions & heights [x, z, canopyHeightM] extracted from Iowa 2020 LiDAR CHM = DSM - DEM
export const LIDAR_CANOPY_TREES = {json.dumps(canopy_trees)};

export const OSM_FEATURES = {{
  hurstvilleRoad: {json.dumps(osm["hurstvilleRoad"])},
  us61Northbound: {json.dumps(osm["us61Northbound"])},
  us61Southbound: {json.dumps(osm["us61Southbound"])},
  northForkRiver: {json.dumps(osm["northForkRiver"])},
  hurstvilleBranchEast: {json.dumps(osm["hurstvilleBranchEast"])},
  hurstvilleBranchWest: {json.dumps(osm["hurstvilleBranchWest"])},
}};
"""

    out_path = "/home/antigravity/src/dem_data.js"
    with open(out_path, "w") as f:
        f.write(js)
    print(f"Wrote {out_path} ({len(js):,} bytes)")


if __name__ == "__main__":
    main()
