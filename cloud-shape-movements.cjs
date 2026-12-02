const crypto=require('node:crypto');
function geometry(ring){
 const lat=ring.reduce((a,p)=>a+p[1],0)/ring.length,scale=111320,lonScale=scale*Math.cos(lat*Math.PI/180),origin=ring[0];
 const project=p=>[(p[0]-origin[0])*lonScale,(p[1]-origin[1])*scale],unproject=p=>[p[0]/lonScale+origin[0],p[1]/scale+origin[1]],poly=ring.map(project);
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function inside(p){let hit=false;for(let i=1;i<poly.length;i++){const a=poly[i-1],b=poly[i],v=sub(b,a),w=sub(p,a);if(dist(a,b)>1e-7&&Math.abs(cross(v,w))<1e-6&&p[0]>=Math.min(a[0],b[0])-1e-7&&p[0]<=Math.max(a[0],b[0])+1e-7&&p[1]>=Math.min(a[1],b[1])-1e-7&&p[1]<=Math.max(a[1],b[1])+1e-7)return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit}
 function intervals(a,b){const v=sub(b,a),cuts=[0,1];for(let i=1;i<poly.length;i++){const c=poly[i-1],w=sub(poly[i],c),d=cross(v,w);if(Math.abs(d)<1e-9)continue;const q=sub(c,a),t=cross(q,w)/d,u=cross(q,v)/d;if(t>0&&t<1&&u>=0&&u<=1)cuts.push(t)}cuts.sort((a,b)=>a-b);const out=[];for(let i=1;i<cuts.length;i++){const l=cuts[i-1],r=cuts[i],m=(l+r)/2;if(r-l>1e-9&&inside([a[0]+v[0]*m,a[1]+v[1]*m]))out.push([l,r])}return out}
 function clips(coords){const pts=coords.map(project),cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+dist(pts[i],pts[i-1]));const ranges=[];for(let i=1;i<pts.length;i++){const len=cum[i]-cum[i-1];if(len<.001)continue;for(const [a,b] of intervals(pts[i-1],pts[i])){const l=cum[i-1]+a*len,r=cum[i-1]+b*len,last=ranges.at(-1);if(last&&l-last[1]<.05)last[1]=r;else ranges.push([l,r])}}
 function at(d){let i=1;while(i<cum.length-1&&cum[i]<d)i++;const len=cum[i]-cum[i-1],t=len?(d-cum[i-1])/len:0;return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*t,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*t]}
 return ranges.filter(([a,b])=>b-a>.05).map(([a,b])=>{const start=Math.max(0,a-100),end=Math.min(cum.at(-1),b+100),path=[at(start),...pts.filter((p,i)=>cum[i]>start&&cum[i]<end),at(end)];const samples=Array.from({length:9},(_,i)=>at(start+(end-start)*i/8));return {path:path.map(unproject),samples,insideLength:b-a,entryDistance:a,exitDistance:b}})}
 return {clips};
}
function register(app,pool,user){
 let boundsCache=null,boundsPromise=null;
 async function getBounds(snapshot,client){
  if(boundsCache?.snapshot===snapshot)return boundsCache.rows;
  if(boundsPromise?.snapshot===snapshot)return boundsPromise.promise;
  const promise=client.query({text:'SELECT shape_id,min(shape_pt_lon) AS west,max(shape_pt_lon) AS east,min(shape_pt_lat) AS south,max(shape_pt_lat) AS north FROM elia_gtfs.shapes GROUP BY shape_id',query_timeout:60000}).then(r=>{boundsCache={snapshot,rows:r.rows};return r.rows});
  boundsPromise={snapshot,promise};try{return await promise}finally{if(boundsPromise?.promise===promise)boundsPromise=null}
 }
 app.post('/api/gtfs/polygon-shapes',async(req,res)=>{
 if(!await user(req))return res.sendStatus(401);
 const ring=req.body?.ring;
 if(!Array.isArray(ring)||ring.length<4||ring.length>501||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)||ring[0].join(',')!==ring.at(-1).join(','))return res.sendStatus(400);
 const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 if(bounds[2]-bounds[0]>.03||bounds[3]-bounds[1]>.03)return res.status(422).json({error:'polygon_too_large'});
 const client=await pool.connect();try{
 await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await client.query("SET LOCAL statement_timeout='55s'");
 const found=await client.query("SELECT to_regclass('elia_gtfs.snapshot') AS name");if(!found.rows[0].name){await client.query('COMMIT');return res.json({status:'not_imported'})}
 const snapshot=await client.query("SELECT sha256,imported_at FROM elia_gtfs.snapshot WHERE singleton=true");
 if(!snapshot.rows.length){await client.query('COMMIT');return res.json({status:'not_imported'})}
 const key=String(snapshot.rows[0].sha256)+'/'+String(snapshot.rows[0].imported_at);
 const boxes=await getBounds(key,client);
 const ids=boxes.filter(r=>Number(r.west)<=bounds[2]&&Number(r.east)>=bounds[0]&&Number(r.south)<=bounds[3]&&Number(r.north)>=bounds[1]).map(r=>r.shape_id);
 if(ids.length>5000){await client.query('ROLLBACK');return res.status(422).json({error:'too_many_shapes'})}
 const rows=await client.query({text:`WITH points AS (
 SELECT shape_id,shape_pt_sequence,shape_pt_lon x,shape_pt_lat y,
 lag(shape_pt_lon) OVER w px,lag(shape_pt_lat) OVER w py,
 lead(shape_pt_lon) OVER w nx,lead(shape_pt_lat) OVER w ny
 FROM elia_gtfs.shapes WHERE shape_id=ANY($1::text[])
 WINDOW w AS (PARTITION BY shape_id ORDER BY shape_pt_sequence)
 ), flags AS (
 SELECT *, CASE WHEN (least(x,px)<= $4 AND greatest(x,px)>= $2 AND least(y,py)<= $5 AND greatest(y,py)>= $3)
 OR (least(x,nx)<= $4 AND greatest(x,nx)>= $2 AND least(y,ny)<= $5 AND greatest(y,ny)>= $3) THEN 1 ELSE 0 END keep FROM points
 ), runs AS (
 SELECT *, sum(CASE WHEN keep=0 THEN 1 ELSE 0 END) OVER (PARTITION BY shape_id ORDER BY shape_pt_sequence) AS run FROM flags
 )
 SELECT shape_id,run,x,y FROM runs WHERE keep=1 ORDER BY shape_id,shape_pt_sequence LIMIT 400001`,values:[ids,bounds[0]-.003,bounds[1]-.003,bounds[2]+.003,bounds[3]+.003],query_timeout:60000});
 await client.query('COMMIT');if(rows.rows.length>400000)return res.status(422).json({error:'too_many_points'});
 const shapes=new Map();for(const r of rows.rows){const key=JSON.stringify([r.shape_id,r.run]);if(!shapes.has(key))shapes.set(key,{id:r.shape_id,coords:[]});if(r.x!=null&&r.y!=null)shapes.get(key).coords.push([Number(r.x),Number(r.y)])}
 const geo=geometry(ring),groups=[];
 for(const {id,coords} of shapes.values()){if(coords.length<2)continue;for(const c of geo.clips(coords)){let g=groups.find(g=>g.samples.every((p,i)=>Math.hypot(p[0]-c.samples[i][0],p[1]-c.samples[i][1])<=12));if(!g){g={samples:c.samples,path:c.path,shapeIds:new Set(),insideLength:c.insideLength};groups.push(g)}g.shapeIds.add(id)}}
 if(groups.length>200)return res.status(422).json({error:'too_many_movements'});
 return res.json({status:'ready',movements:groups.map(g=>({id:crypto.createHash('sha256').update(JSON.stringify([...g.shapeIds].sort())+JSON.stringify(g.path)).digest('hex').slice(0,20),path:g.path,shapeIds:[...g.shapeIds].sort(),insideLength:Math.round(g.insideLength)}))});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error('polygon shapes',e.code||e.message);return res.status(503).json({status:'error',error:e.code==='57014'||/timeout/i.test(e.message)?'query_timeout':'analysis_failed'})}finally{client.release()}
 });
}

// Conservative passage intervals: project each ordered stop onto the route geometry.
// Missing or ambiguous matches are retained for manual verification, not silently excluded.
function passageRanges(coords,stops,ring){
 const geo=geometry(ring),clips=geo.clips(coords);if(!clips.length)return null;
 const lat=ring.reduce((a,p)=>a+p[1],0)/ring.length,sx=111320*Math.cos(lat*Math.PI/180),sy=111320,origin=coords[0];
 const project=p=>[(p[0]-origin[0])*sx,(p[1]-origin[1])*sy],pts=coords.map(project),cum=[0];
 for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 let prev=0;const positions=[];
 for(const st of stops){
  if(st.lon==null||st.lat==null)return null;
  const p=project([Number(st.lon),Number(st.lat)]);let best=null;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(!l)continue;const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)),pos=cum[i-1]+t*Math.sqrt(l);if(pos<prev-5)continue;const err=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);if(!best||err<best.err)best={pos,err}}
  if(!best||best.err>100)return null;prev=Math.max(prev,best.pos);positions.push(prev);
 }
 // Geometry uses mean polygon latitude; rescale via same projection for crossing distances.
 // Difference in local projection is negligible, but use the identical scale above.
 const ranges=[];
 for(const clip of clips){let a=-1,b=-1;for(let i=0;i<positions.length;i++){if(positions[i]<=clip.entryDistance+1)a=i;if(b<0&&positions[i]>=clip.exitDistance-1)b=i}
  if(a<0||b<0||a>b)return null;ranges.push([a,b,clip.entryDistance,clip.exitDistance,positions.slice(a,b+1)]);
 }
 return ranges;
}
module.exports={register,geometry,passageRanges};
