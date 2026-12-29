const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
require('../road-matcher.js');
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../data/osm/elia_streets.geojson.gz'))));
const graph=EliaRoadMatcher.roadGraph(data);
// Approximate waypoints reconstructed from a DEV screenshot of the south Tel Aviv junctions.
const raw=[[32.06198486,34.772166],[32.06073044,34.77265958],[32.0606759,34.7757069],[32.0608577,34.77654384],[32.06109404,34.77718764],[32.06263934,34.77808896],[32.0632211,34.7792478],[32.05965782,34.78302476],[32.05934876,34.78336812],[32.05869428,34.78373294],[32.05734896,34.78381878]];
const matched=EliaRoadMatcher.connectedDrawing(graph,raw);
assert.deepEqual(matched[0],raw[0]);assert.deepEqual(matched.at(-1),raw.at(-1));
assert.ok(matched.length>raw.length);
assert.throws(()=>EliaRoadMatcher.connectedDrawing(graph,[[31,35],[31.001,35.001]]));
console.log('Road matching retry and endpoint regression passed:',matched.length,'points');
