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
const route=r=>pick(r,['route_id','route_short_name','agency_id','agency_name','direction_id','route_desc','shape_id','trip_count']);
const plan=p=>({...pick(p,['routeId','shapeId','planType','planDates','passOrder','needsReview','path','drivingInstructions']),exitStop:stop(p.exitStop),reentryStop:stop(p.reentryStop),firstStop:stop(p.firstStop),...(Array.isArray(p.cancelledStops)?{cancelledStops:p.cancelledStops.filter(Boolean).map(s=>({...stop(s),alternative:stop(s.alternative)}))}:{})});
function block(b){return {...pick(b,['sourceSegment','workType','selectedDates','dateFrom','dateTo','timeFrom','timeTo','dailyHours','street','fromStreet','toStreet','crossStreets','bothDirections','direction','sitePolygon']),routeDeviations:list(b.routeDeviations).filter(Boolean).map(plan),affectedRouteAnalysis:b.affectedRouteAnalysis?{data:{variants:list(b.affectedRouteAnalysis.data?.variants).filter(Boolean).map(route)}}:null}}
function reviewEvents(events){return list(events).filter(Boolean).flatMap(e=>{const blocks=(list(e.blockages).length?e.blockages:[e]).filter(Boolean).map(b=>({...pick(e,['workType','selectedDates','dateFrom','dateTo','timeFrom','timeTo','dailyHours','street','fromStreet','toStreet','crossStreets','bothDirections','direction']),...b})).filter(match);if(!blocks.length)return [];const a=e.eventImpactAnalysis;return [{...pick(e,['eventTitle','railLine','segment','city','eventStatus','description','noTransitImpact','cancellationComment']),blockages:blocks.map(block),eventImpactAnalysis:a?{...pick(a,['calendarFiltered','hourFiltered','missing','tripCounts']),routes:list(a.routes).filter(Boolean).map(route)}:null}]})}
function authorized(req){const t=req.get('authorization')||'';if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(t))return false;return crypto.timingSafeEqual(crypto.createHash('sha256').update(t.slice(7)).digest(),TOKEN_HASH)&&Date.now()<Date.parse('2026-12-21T00:00:00+02:00')}
function register(app,pool,user){
 app.get('/supervisors',(req,res)=>{res.set('X-Robots-Tag','noindex, nofollow');res.set('Referrer-Policy','no-referrer');res.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.js; style-src 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: https://tile.openstreetmap.org https://unpkg.com/leaflet@1.9.4/dist/images/; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.sendFile(path.join(__dirname,'supervisors.html'))});
 app.get('/api/supervisors/week51',async(req,res)=>{if(!authorized(req))return res.sendStatus(401);const r=await pool.query('SELECT events FROM cloud_event_state WHERE id=1');res.json({events:reviewEvents(r.rows[0]?.events)})});
}
module.exports={register,reviewEvents};
