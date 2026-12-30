#!/usr/bin/env python3
"""Extract Elia's project coverage from a Geofabrik OSM PBF (requires pyosmium)."""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path

import osmium

ROOT = Path(__file__).resolve().parents[1]
HIGHWAYS = set("motorway trunk primary secondary tertiary unclassified residential service living_street motorway_link trunk_link primary_link secondary_link tertiary_link busway bus_guideway".split())
TAGS = ("highway", "name", "name:he", "oneway", "oneway:bus", "oneway:psv", "junction", "access", "vehicle", "motor_vehicle", "bus", "psv", "bridge", "tunnel", "layer")
SOURCE = "https://download.geofabrik.de/asia/israel-and-palestine-latest.osm.pbf"

def vertices(part):
    if isinstance(part, list):
        if len(part) >= 2 and all(isinstance(x, (int, float)) for x in part[:2]):
            yield part[:2]
        else:
            for item in part:
                yield from vertices(item)

def project_bbox():
    points = []
    for name in ("purple_line", "green_line", "brown_line", "holon_metro", "rishon_metro"):
        data = json.loads((ROOT / "data/geography" / f"{name}_buffer_1km.geojson").read_text())
        for feature in data["features"]:
            points.extend(vertices(feature["geometry"]["coordinates"]))
    # One more kilometre beyond the existing 1 km project buffers.
    pad_lat = 1000 / 111320
    pad_lon = pad_lat / math.cos(math.radians(32))
    return [round(min(p[0] for p in points) - pad_lon, 6),
            round(min(p[1] for p in points) - pad_lat, 6),
            round(max(p[0] for p in points) + pad_lon, 6),
            round(max(p[1] for p in points) + pad_lat, 6)]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pbf", type=Path)
    ap.add_argument("--output", type=Path, default=ROOT / "data/osm/elia_streets.geojson.gz")
    args = ap.parse_args()
    bbox = project_bbox()
    west, south, east, north = bbox
    features = []

    def intersects(a, b):
        return max(a[0], b[0]) >= west and min(a[0], b[0]) <= east and max(a[1], b[1]) >= south and min(a[1], b[1]) <= north

    class Streets(osmium.SimpleHandler):
        def way(self, way):
            if way.tags.get("highway") not in HIGHWAYS or len(way.nodes) < 2:
                return
            if not all(n.location.valid() for n in way.nodes):
                return
            coords = [[n.lon, n.lat] for n in way.nodes]
            ids = [n.ref for n in way.nodes]
            tags = {key: way.tags[key] for key in TAGS if key in way.tags}
            start = None
            # Preserve OSM node IDs and ordered road vertices; retain contiguous
            # runs of segments intersecting the coverage rectangle.
            for i in range(len(coords)):
                included = i < len(coords) - 1 and intersects(coords[i], coords[i+1])
                if included and start is None:
                    start = i
                if not included and start is not None:
                    features.append({"type":"Feature", "geometry":{"type":"LineString","coordinates":coords[start:i+1]},
                                     "properties":{**tags,"osm_way_id":way.id,"node_ids":ids[start:i+1]}})
                    start = None

    with osmium.io.Reader(str(args.pbf)) as reader:
        header = reader.header()
        timestamp = header.get("osmosis_replication_timestamp") or None
    Streets().apply_file(str(args.pbf), locations=True, idx="flex_mem")
    if not features:
        raise ValueError("No road geometries found")
    metadata = {"source": SOURCE, "osm_timestamp": timestamp, "attribution": "© OpenStreetMap contributors",
                "license": "https://www.openstreetmap.org/copyright", "bbox": bbox,
                "features": len(features), "segments": sum(len(f["properties"]["node_ids"])-1 for f in features),
                "source_sha256": hashlib.file_digest(args.pbf.open("rb"),"sha256").hexdigest()}
    data = {"type":"FeatureCollection","bbox":bbox,"metadata":metadata,"features":features}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("wb") as raw:
        with gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) as out:
            out.write(json.dumps(data, ensure_ascii=False,separators=(",",":")).encode("utf-8"))
    (args.output.parent / "metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+"\n")
    print(json.dumps(metadata, ensure_ascii=False, indent=2))
    print(f"Compressed size: {args.output.stat().st_size:,} bytes")
if __name__ == "__main__":
    main()
