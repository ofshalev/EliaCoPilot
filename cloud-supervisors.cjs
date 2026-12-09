'use strict';
const crypto=require('node:crypto'),path=require('node:path');
const START='2026-12-13',END='2026-12-19';
const TOKEN_HASH=Buffer.from('94bc8176d05462afddb8e09c2c689ef9e59ced07005cc57438e819cfe517c23c','hex');
const list=x=>Array.isArray(x)?x:[];
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
const inWeek=x=>iso(x)&&x>=START&&x<=END;
const match=b=>{const dates=list(b.selectedDates).filter(iso);return b.workType!=='עבודות רצופות'&&dates.length?dates.some(inWeek):iso(b.dateFrom)&&iso(b.dateTo||b.dateFrom)&&b.dateFrom<=END&&(b.dateTo||b.dateFrom)>=START};
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,o[k]]));
const stop=s=>s&&pick(s,['stop_code','stop_id','stop_name','name','stop_lat','stop_lon','none']);
const route=r=>pick(r,['route_id','route_short_name','agency_id','agency_name','direction_id','route_desc','shape_id','trip_count','blockages']);
const plan=p=>({...pick(p,['routeId','shapeId','planType','planDates','passOrder','needsReview','path','drivingInstructions','sharedPlanId','patternKey','key']),exitStop:stop(p.exitStop),reentryStop:stop(p.reentryStop),firstStop:stop(p.firstStop),...(Array.isArray(p.cancelledStops)?{cancelledStops:p.cancelledStops.filter(Boolean).map(s=>({...stop(s),alternative:stop(s.alternative)}))}:{})});
function block(b){return {...pick(b,['sourceSegment','workType','selectedDates','dateFrom','dateTo','timeFrom','timeTo','dailyHours','street','fromStreet','toStreet','crossStreets','bothDirections','direction','sitePolygon']),routeDeviations:list(b.routeDeviations).filter(Boolean).map(plan),affectedRouteAnalysis:b.affectedRouteAnalysis?{data:{variants:list(b.affectedRouteAnalysis.data?.variants).filter(Boolean).map(route)}}:null}}
function reviewEvents(events){return list(events).filter(Boolean).flatMap(e=>{const blocks=(list(e.blockages).length?e.blockages:[e]).filter(Boolean).map(b=>({...pick(e,['workType','selectedDates','dateFrom','dateTo','timeFrom','timeTo','dailyHours','street','fromStreet','toStreet','crossStreets','bothDirections','direction']),...b})).filter(match);if(!blocks.length)return [];const a=e.eventImpactAnalysis;return [{...pick(e,['eventTitle','railLine','segment','city','eventStatus','description','noTransitImpact','cancellationComment','presentationExcludedRouteIds','routeDateOverrides']),blockages:blocks.map(block),eventImpactAnalysis:a?{...pick(a,['calendarFiltered','hourFiltered','missing','tripCounts']),routes:list(a.routes).filter(Boolean).map(route)}:null}]})}
function authorized(req){const t=req.get('authorization')||'';if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(t))return false;return crypto.timingSafeEqual(crypto.createHash('sha256').update(t.slice(7)).digest(),TOKEN_HASH)&&Date.now()<Date.parse('2026-12-21T00:00:00+02:00')}
function register(app,pool,user){
 app.get('/supervisors',(req,res)=>{res.set('X-Robots-Tag','noindex, nofollow');res.set('Referrer-Policy','strict-origin-when-cross-origin');res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: https://api.mapbox.com https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.sendFile(path.join(__dirname,'supervisors.html'))});
 app.get('/api/supervisors/route-shapes',async(req,res)=>{
  if(!authorized(req))return res.sendStatus(401);
  const routeId=String(req.query.route_id||''),ids=String(req.query.shape_ids||'').split(',').filter(Boolean);
  if(!routeId||routeId.length>200||!ids.length||ids.length>50||ids.some(x=>x.length>200))return res.sendStatus(400);
  const state=await pool.query('SELECT events FROM cloud_event_state WHERE id=1');
  const allowed=new Set();
  for(const e of reviewEvents(state.rows[0]?.events)){if(list(e.presentationExcludedRouteIds).map(String).includes(routeId))continue;for(const b of e.blockages){for(const v of list(b.affectedRouteAnalysis?.data?.variants))if(String(v.route_id)===routeId&&v.shape_id)allowed.add(String(v.shape_id));for(const p of b.routeDeviations)if(String(p.routeId)===routeId&&p.shapeId)allowed.add(String(p.shapeId));}}
  if(ids.some(x=>!allowed.has(x)))return res.sendStatus(403);
  const result=await pool.query(`SELECT s.shape_id,s.shape_pt_lat,s.shape_pt_lon FROM elia_gtfs.shapes s WHERE s.shape_id=ANY($2::text[]) AND EXISTS(SELECT 1 FROM elia_gtfs.trips t WHERE t.route_id=$1 AND t.shape_id=s.shape_id) ORDER BY s.shape_id,s.shape_pt_sequence LIMIT 100001`,[routeId,ids]);
  if(result.rows.length>100000)return res.sendStatus(413);
  const shapes=new Map();for(const row of result.rows){if(!shapes.has(row.shape_id))shapes.set(row.shape_id,[]);if(row.shape_pt_lat!=null&&row.shape_pt_lon!=null)shapes.get(row.shape_id).push([Number(row.shape_pt_lat),Number(row.shape_pt_lon)]);}
  res.json({shapes:[...shapes].map(([id,points])=>({id,points}))});
 });
 app.get('/api/supervisors/map-config',(req,res)=>{if(!authorized(req))return res.sendStatus(401);const token=String(process.env.SUPERVISOR_MAPBOX_PUBLIC_TOKEN||'').trim();res.json({token:/^pk\.[A-Za-z0-9._-]+$/.test(token)?token:''})});
 app.get('/api/supervisors/week51',async(req,res)=>{if(!authorized(req))return res.sendStatus(401);const r=await pool.query('SELECT events FROM cloud_event_state WHERE id=1');res.json({events:reviewEvents(r.rows[0]?.events)})});
}
module.exports={register,reviewEvents};
