/* Elia OSM geometry matcher, shared by event editor and presentation preview. */
(function(global){
'use strict';
 function roadGraph(data){
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('נדרש קובץ OSM GeoJSON מסוג FeatureCollection');
  const nodes=new Map(),edges=[],adj=new Map(),grid=new Map(),cellSize=.002;
  const classes=new Set('motorway trunk primary secondary tertiary unclassified residential service living_street motorway_link trunk_link primary_link secondary_link tertiary_link busway bus_guideway'.split(' '));
  const metric=(p,q)=>Math.hypot((p[0]-q[0])*111320,(p[1]-q[1])*94500);
  const add=(u,v,a,b)=>{const len=metric(a,b);if(len<.1)return;const e={u,v,a,b,len,id:edges.length};edges.push(e);for(let x=Math.floor(Math.min(a[0],b[0])/cellSize);x<=Math.floor(Math.max(a[0],b[0])/cellSize);x++)for(let y=Math.floor(Math.min(a[1],b[1])/cellSize);y<=Math.floor(Math.max(a[1],b[1])/cellSize);y++){const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e)}nodes.set(u,a);nodes.set(v,b);if(!adj.has(u))adj.set(u,[]);adj.get(u).push(e)};
  for(const f of data.features){
   const t=f.properties||{},c=f.geometry?.coordinates,ids=t.node_ids;
   if(f.geometry?.type!=='LineString'||!classes.has(t.highway)||!Array.isArray(ids)||!Array.isArray(c)||ids.length!==c.length)continue;
   if(['no','private'].includes(t.access)||['no','private'].includes(t.vehicle)||['no','private'].includes(t.motor_vehicle)||['no','private'].includes(t.psv)||['no','private'].includes(t.bus))if(!['yes','designated','permissive'].includes(t.bus??t.psv))continue;
   const direction=String(t['oneway:bus']??t['oneway:psv']??t.oneway??'').toLowerCase();
   const reverse=direction==='-1',forward=['yes','1','true'].includes(direction)||(!direction&&(t.highway==='motorway'||t.junction==='roundabout'));
   for(let i=1;i<c.length;i++){const a=[Number(c[i-1]?.[1]),Number(c[i-1]?.[0])],b=[Number(c[i]?.[1]),Number(c[i]?.[0])];if(!a.concat(b).every(Number.isFinite)||ids[i-1]==null||ids[i]==null)continue;const u=String(ids[i-1]),v=String(ids[i]);if(!reverse)add(u,v,a,b);if(!forward)add(v,u,b,a)}
  }
  if(!edges.length)throw Error('לא נמצאה רשת כבישים עם מזהי צמתים בקובץ. יש להשתמש בקובץ osm_streets.geojson של Octobus');
  return {nodes,edges,adj,metric,grid,cellSize};
 }
 function matchRoadPathAttempt(graph,raw,expanded=false){
  const {adj,nodes,metric,grid,cellSize}=graph;
  const path=raw.map(q=>Array.isArray(q)?q.map(Number):[Number(q.lat),Number(q.lng??q.lon)]).filter((p,i,a)=>!i||metric(p,a[i-1])>1);
  if(path.length<2||path.length>100||!path.every(p=>p.length===2&&p.every(Number.isFinite)))throw Error('מסלול השרטוט אינו מתאים להצמדה');
  const projection=(p,a,b)=>{const dx=(b[0]-a[0])*111320,dy=(b[1]-a[1])*94500,px=(p[0]-a[0])*111320,py=(p[1]-a[1])*94500;const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];return {t,q,d:metric(p,q)}};
  const candidates=path.map(p=>{const list=[],nearby=new Set();for(let x=Math.floor((p[0]-.00065)/cellSize);x<=Math.floor((p[0]+.00065)/cellSize);x++)for(let y=Math.floor((p[1]-.0008)/cellSize);y<=Math.floor((p[1]+.0008)/cellSize);y++)for(const e of grid.get(x+','+y)||[])nearby.add(e);for(const e of nearby){if(p[0]<Math.min(e.a[0],e.b[0])-.00065||p[0]>Math.max(e.a[0],e.b[0])+.00065||p[1]<Math.min(e.a[1],e.b[1])-.0008||p[1]>Math.max(e.a[1],e.b[1])+.0008)continue;const v=projection(p,e.a,e.b);if(v.d<=55)list.push({...v,e})}return list.sort((a,b)=>a.d-b.d).slice(0,expanded?28:8)});
  if(candidates.some(a=>!a.length))throw Error('חלק מהשרטוט רחוק מרשת הכבישים או מחוץ לכיסוי הקובץ');
  function connect(a,b,p,q){
   const direct=metric(p,q),limit=Math.max(direct*2.2,direct+100),corridor=expanded?Math.min(145,Math.max(58,direct*.40)):Math.min(110,Math.max(38,direct*.30));
   const costOf=(x,y,len)=>{const mid=[(x[0]+y[0])/2,(x[1]+y[1])/2],gap=projection(mid,p,q).d;if(gap>corridor)return Infinity;return len*(1+gap/35)};
   if(a.e.id===b.e.id&&b.t>=a.t){const len=(b.t-a.t)*a.e.len;return {cost:costOf(a.q,b.q,len),len,points:[a.q,b.q]}}
   const startLen=(1-a.t)*a.e.len,endLen=b.t*b.e.len,startCost=costOf(a.q,a.e.b,startLen),endCost=costOf(b.e.a,b.q,endLen);
   if(!Number.isFinite(startCost+endCost)||startLen+endLen>limit)return null;
   const start=a.e.v,end=b.e.u,heap=[],best=new Map(),prev=new Map();
   const push=v=>{let i=heap.length;heap.push(v);while(i){const j=(i-1)>>1;if(heap[j].f<=v.f)break;heap[i]=heap[j];i=j}heap[i]=v};
   const pop=()=>{const r=heap[0],v=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=v.f)break;heap[i]=heap[j];i=j}heap[i]=v}return r};
   const heuristic=n=>metric(nodes.get(n),b.e.a);
   best.set(start,0);push({n:start,g:0,len:0,f:heuristic(start)});
   let count=0;
   while(heap.length&&count++<1800){const x=pop();if(x.g!==best.get(x.n))continue;if(x.n===end){const chain=[];let n=end;while(n!==start){const e=prev.get(n);if(!e)return null;chain.push(e.b);n=e.u;}return {cost:x.g+startCost+endCost,len:x.len+startLen+endLen,points:[a.q,a.e.b,...chain.reverse(),b.q]}}
    for(const e of adj.get(x.n)||[]){const len=x.len+e.len;if(len+startLen+endLen+heuristic(e.v)>limit)continue;const ec=costOf(e.a,e.b,e.len);if(!Number.isFinite(ec))continue;const g=x.g+ec;if(g>=(best.get(e.v)??Infinity))continue;best.set(e.v,g);prev.set(e.v,e);push({n:e.v,g,len,f:g+heuristic(e.v)})}
   }return null;
  }
  let states=candidates[0].map(a=>({a,cost:a.d*3,parts:[],len:0}));
  for(let i=1;i<path.length;i++){const next=[];for(const b of candidates[i]){let chosen=null;for(const st of states){const leg=connect(st.a,b,path[i-1],path[i]);if(!leg||!Number.isFinite(leg.cost))continue;const cost=st.cost+leg.cost+b.d*3;if(!chosen||cost<chosen.cost)chosen={a:b,cost,parts:[...st.parts,leg.points],len:st.len+leg.len}}if(chosen)next.push(chosen)}if(!next.length){const err=Error('לא נמצא חיבור כבישים רציף הקרוב לשרטוט (מקטע '+i+' מתוך '+(path.length-1)+'); המסלול המקורי נשמר');err.retryable=true;throw err;}states=next}
  const best=states.sort((a,b)=>a.cost-b.cost)[0],out=[];
  for(const p of best.parts.flat())if(!out.length||metric(out.at(-1),p)>.15)out.push(p);
  const original=path.slice(1).reduce((s,p,i)=>s+metric(p,path[i]),0);
  if(out.length<2||best.len>Math.max(original*1.65,original+75)||best.len<original*.55)throw Error('המסלול המוצמד שונה מדי מהשרטוט המקורי');
  return out;
 }


 function matchRoadPath(graph,raw){
  try{return matchRoadPathAttempt(graph,raw);}
  catch(e){if(!e.retryable)throw e;return matchRoadPathAttempt(graph,raw,true);}
 }

 let loading=null;
 function load(){
  if(!loading)loading=(async()=>{
   const response=await fetch('/api/presentation/osm-streets',{signal:AbortSignal.timeout(45000)});
   if(!response.ok)throw Error('רשת הכבישים המובנית אינה זמינה');
   const data=await response.json();
   return {graph:roadGraph(data),snapshot:data.metadata?.osm_timestamp||null};
  })().catch(e=>{loading=null;throw e});
  return loading;
 }
 function connectedDrawing(graph,raw){
  const points=raw.map(q=>Array.isArray(q)?q.map(Number):[Number(q.lat),Number(q.lng??q.lon)]);
  const path=matchRoadPath(graph,points);
  // The original draw endpoints are pinned to the GTFS geometry. Do not
  // move either one; only permit short links from the road centerline.
  const first=points[0],last=points.at(-1),distance=graph.metric;
  if(distance(first,path[0])>25||distance(last,path.at(-1))>25)throw Error('נקודת יציאה או חזרה רחוקה מדי מרשת הכבישים');
  if(distance(first,path[0])>.15)path.unshift(first);else path[0]=first;
  if(distance(last,path.at(-1))>.15)path.push(last);else path[path.length-1]=last;
  return path;
 }
 global.EliaRoadMatcher={roadGraph,matchRoadPath,load,connectedDrawing};
})(globalThis);
