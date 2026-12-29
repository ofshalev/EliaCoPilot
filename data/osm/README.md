# Elia OSM streets (DEV)

This database is a road-only extract of the Geofabrik Israel and Palestine
OpenStreetMap PBF. **© OpenStreetMap contributors**. OpenStreetMap data is
available under the [Open Database License](https://www.openstreetmap.org/copyright).

The bounding rectangle includes all five Elia project 1 km buffers with an
additional 1 km margin. The snapshot date, road counts, source and bounding
rectangle are in metadata.json. OSM node IDs and ordered coordinates are
preserved; roads are not independently joined at geometric intersections.

To rebuild with a newer PBF, install Python's `osmium` package and run
`python tools/build_elia_osm_streets.py /path/to/israel-and-palestine-latest.osm.pbf`.
The dataset is used for visual deviation matching only: it is not validated for
bus dimensions, all turn restrictions, temporary works or operational routing.
