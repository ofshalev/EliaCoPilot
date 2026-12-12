function calendarDatesForSchedule(a){
 const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 const next=d=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10)};
 const dates=new Set();
 if(a.workType==='עבודות רצופות'){if(!valid(a.dateFrom)||!valid(a.dateTo)||a.dateTo<a.dateFrom)return null;for(let d=a.dateFrom;d<=a.dateTo;d=next(d)){if(d!==a.dateTo||a.timeTo!=='00:00'||d===a.dateFrom)dates.add(d);if(dates.size>93)return null}}
 else{for(const d of a.selectedDates||[]){if(!valid(d))return null;const h=a.dailyHours?.[d]||a;const from=h.timeFrom||a.timeFrom,to=h.timeTo||a.timeTo;if(!from||!to)return null;dates.add(d);if(to<=from&&to!=='00:00')dates.add(next(d));}}
 return dates.size&&dates.size<=93?[...dates].sort():null;
}
function planHasGeometry(p){return !!(p&&(p.planType==='shortening'?(p.exitStop||p.firstStop)&&Array.isArray(p.cancelledStops)&&p.cancelledStops.length>0:p.exitStop&&p.reentryStop&&Array.isArray(p.path)&&p.path.length>1));}
function eventSignRows(event){
 const dailyInstructions=[];
 const groups=new Map(),warnings=new Set(),excluded=new Set((event.presentationExcludedRouteIds||[]).map(String)),blocks=event.blockages?.length?event.blockages:[event];
 const src=[event.segment,event.eventTitle].filter(Boolean).join(' · ')||'אירוע';
 const dateLabel=d=>d.split('-').reverse().join('.');
 for(const [index,b] of blocks.entries()){
  const allCandidates=b.affectedRouteAnalysis?.data?.variants||[],allSummaries=event.eventImpactAnalysis?.routes||[],excludedRail=new Set([...allCandidates,...allSummaries].filter(v=>!(v=>!String(v?.agency_name||'').includes('תבל'))(v)).map(v=>String(v.route_id))),candidates=allCandidates.filter(v=>!String(v?.agency_name||'').includes('תבל')),summaries=allSummaries.filter(v=>!String(v?.agency_name||'').includes('תבל')),plans=(b.routeDeviations||[]).filter(p=>!excludedRail.has(String(p.routeId)));
  const info=new Map([...summaries,...candidates].map(v=>[String(v.route_id),v]));const dayAllowed=(id,day)=>!(event.routeDateOverrides||[]).some(x=>String(x.routeId)===String(id)&&(x.dates||[]).includes(day));
  const dates=[...new Set(b.selectedDates||event.selectedDates||[])].sort();
  const continuous=(b.workType||event.workType)==='עבודות רצופות';
  if(continuous){warnings.add('חסימה '+(index+1)+': עבודות ברצף דורשות בדיקה והזנה ידנית של תקופת השילוט.');continue}
  const analysis=b.affectedRouteAnalysis?.data,datesMatch=analysis?.calendarFiltered&&JSON.stringify(analysis.serviceDates)===JSON.stringify(calendarDatesForSchedule({...event,...b}));if(!datesMatch)warnings.add('חסימה '+(index+1)+': סינון תאריכים לא אומת. יש לזהות קווים מחדש באירוע.');const usable=plans.filter(d=>!excluded.has(String(d.routeId))&&(!datesMatch||candidates.some(v=>String(v.route_id)===String(d.routeId))));
  const expected=[...new Set([...candidates.map(v=>String(v.route_id)),...summaries.filter(v=>v.blockages?.includes(index+1)).map(v=>String(v.route_id))])].filter(id=>!excluded.has(id));
  if(!expected.length&&!usable.length&&!excludedRail.size)warnings.add('חסימה '+(index+1)+': אין זיהוי קווים או הסטות שמורות.');
  if(b.affectedRouteAnalysis?.data?.status!=='ready')warnings.add('חסימה '+(index+1)+': יש לוודא שזיהוי הקווים הושלם.');for(const id of expected){const matching=usable.filter(d=>String(d.routeId)===id&&!d.needsReview&&planHasGeometry(d)&&Array.isArray(d.cancelledStops));if(!dates.length||!dates.filter(day=>dayAllowed(id,day)).every(day=>matching.some(d=>d.planDates==null||d.planDates.includes(day))))warnings.add('חסימה '+(index+1)+': חסרה הסטה מלאה למזהה קו '+id+' בחלק מהימים.')}
  for(const d of usable){
   // The event editor creates empty draft records when opening a pattern.
   // They are not operational plans. Ignore only genuinely empty drafts whose
   // entire applicable day coverage is already supplied by complete plans.
   const material=d.path?.length>1||d.firstStop||d.exitStop||d.reentryStop||d.drivingInstructions||d.exit!=null||d.reentry!=null||d.cancelledStops?.length;
   if(!material&&!d.needsReview){
    const applicable=dates.filter(day=>dayAllowed(d.routeId,day)&&(d.planDates==null||d.planDates.includes(day)));
    const complete=usable.filter(p=>p!==d&&String(p.routeId)===String(d.routeId)&&!p.needsReview&&planHasGeometry(p)&&Array.isArray(p.cancelledStops)&&p.cancelledStops.every(st=>st.alternative?.none===true||!!st.alternative?.stop_code));
    if(applicable.every(day=>complete.some(p=>p.planDates==null||p.planDates.includes(day))))continue;
   }
   const route=String(info.get(String(d.routeId))?.route_short_name||d.routeShortName||d.route_short_name||'').trim();
   if(!route||!/^\d{1,3}[א-תa-zA-Z]?$/.test(route)){warnings.add('מזהה קו '+d.routeId+': חסר מספר קו תקין.');continue}
   if(d.needsReview||!planHasGeometry(d)||!Array.isArray(d.cancelledStops)){const reasons=[];if(d.needsReview)reasons.push('סומן לבדיקה מחדש');if(!planHasGeometry(d)){if(!(d.exitStop||d.planType==='shortening'&&d.firstStop))reasons.push('חסרה תחנת יציאה');if(d.planType!=='shortening'){if(!d.reentryStop)reasons.push('חסרה תחנת חזרה');if(!Array.isArray(d.path)||d.path.length<2)reasons.push('חסר תוואי הסטה')}else if(!d.cancelledStops?.length)reasons.push('אין תחנות מבוטלות בקיצור')}if(!Array.isArray(d.cancelledStops))reasons.push('חסרה רשימת תחנות מבוטלות');const v=info.get(String(d.routeId))||{};warnings.add('חסימה '+(index+1)+' · קו '+route+' · '+[v.agency_name,String(v.route_desc||'').match(/^\d{5}-([123])-/)?.[1]?'כיוון '+String(v.route_desc).match(/^\d{5}-([123])-/)[1]:v.direction_id!=null?'GTFS direction_id '+v.direction_id:'','מזהה '+d.routeId].filter(Boolean).join(' · ')+' — '+reasons.join(', ')+'; תחנות שמורות: '+(Array.isArray(d.cancelledStops)?d.cancelledStops.map(s=>s.stop_code).filter(Boolean).join(', ')||'אין':'לא ידוע'));continue}
   for(const day of dates.filter(day=>dayAllowed(d.routeId,day)&&(d.planDates==null||d.planDates.includes(day)))){
    const h=b.dailyHours?.[day]||b,start=h.timeFrom||event.timeFrom,end=h.timeTo||event.timeTo;
    if(!/^\d{2}:\d{2}$/.test(start||'')||!/^\d{2}:\d{2}$/.test(end||'')){warnings.add('קו '+route+': חסרות שעות.');continue}
    for(const stop of d.cancelledStops){const code=String(stop.stop_code||'').trim(),alt=stop.alternative;
     if(!/^\d{4,5}$/.test(code)){warnings.add('קו '+route+': חסר קוד תחנה מבוטלת.');continue}
     if(!alt||(!alt.none&&!/^\d{4,5}$/.test(String(alt.stop_code||'')))){warnings.add('תחנה '+code+' · קו '+route+': לא הוגדרה חלופה או אין חלופה.');continue}
     dailyInstructions.push({code,name:stop.stop_name||'',date:day,start,end,routeId:String(d.routeId),route,shapeId:String(d.shapeId||d.shape_id||''),alt:alt.none?'':String(alt.stop_code),altName:alt.stop_name||'',source:src,section:String(event.segment||''),stopCity:String(event.city||'')});
     const altCode=alt.none?'none':String(alt.stop_code),key=JSON.stringify([code,day,start,end]);
     if(!groups.has(key))groups.set(key,{code,name:stop.stop_name||'',day,start,end,mappings:new Map()});
     const g=groups.get(key);if(!g.mappings.has(altCode))g.mappings.set(altCode,{name:alt.stop_name||'',routes:new Set()});g.mappings.get(altCode).routes.add(route);
    }
   }
  }
 }
 return {dailyInstructions,warnings:[...warnings]};
}
function tableAddress(value){const raw=String(value||'').trim(),street=raw.match(/(?:^|\s)רחוב\s*:\s*(.*?)(?=\s+(?:עיר|רציף|קומה)\s*:|$)/),city=raw.match(/(?:^|\s)עיר\s*:\s*(.*?)(?=\s+(?:רחוב|רציף|קומה)\s*:|$)/);return {street:street?.[1]?.trim()||'',city:city?.[1]?.trim()||'',full:street||city?[street?.[1]?.trim(),city?.[1]?.trim()].filter(Boolean).join(', '):raw}}

exports.generate=async function(pool,day,events){
 const active=events.filter(e=>e.eventStatus==='מאושר'&&!e.noTransitImpact&&/סגול/.test(e.railLine||'')&&(e.selectedDates?.includes(day)||e.blockages?.some(b=>b.selectedDates?.includes(day))));
 const records=[],warnings=[];for(const e of active){const result=eventSignRows(e);if(result.warnings.length)warnings.push(...result.warnings.map(w=>[e.segment,e.eventTitle,w].join(' · ')));records.push(...result.dailyInstructions.filter(x=>x.date===day))}
 if(warnings.length||!records.length)return {signs:[],warnings};
 const ids=[...new Set(records.map(r=>r.routeId))],codes=[...new Set(records.flatMap(r=>[r.code,r.alt]).filter(Boolean))];
 const routes=(await pool.query("SELECT r.route_id,r.route_short_name,a.agency_name FROM elia_gtfs.routes r LEFT JOIN elia_gtfs.agency a USING(agency_id) WHERE r.route_id=ANY($1::text[])",[ids])).rows;
 const stops=(await pool.query("SELECT stop_code,stop_name,to_jsonb(s)->>'stop_desc' AS address FROM elia_gtfs.stops s WHERE stop_code=ANY($1::text[])",[codes])).rows;
 const terminals=(await pool.query(`WITH patterns AS (SELECT DISTINCT ON (route_id,shape_id,direction_id,trip_headsign) route_id,trip_id,shape_id,direction_id,trip_headsign FROM elia_gtfs.trips WHERE route_id=ANY($1::text[]) ORDER BY route_id,shape_id,direction_id,trip_headsign,trip_id) SELECT DISTINCT p.route_id,p.shape_id,p.direction_id,p.trip_headsign,s.stop_name,s.stop_code,to_jsonb(s)->>'stop_desc' AS address FROM patterns p JOIN LATERAL (SELECT stop_id FROM elia_gtfs.stop_times WHERE trip_id=p.trip_id ORDER BY stop_sequence DESC LIMIT 1) last ON true JOIN elia_gtfs.stops s USING(stop_id) LIMIT 5001`,[ids])).rows;
 if(terminals.length>5000)throw Error('terminal limit');
 const meta={routes,stops,terminals},routeMap=new Map(routes.map(r=>[String(r.route_id),r])),groups=new Map();
 for(const r of records){const route=routeMap.get(r.routeId),routeTerminals=meta.terminals.filter(t=>String(t.route_id)===r.routeId),exact=routeTerminals.filter(t=>!r.shapeId||String(t.shape_id)===r.shapeId),term=exact.length?exact:routeTerminals;const terminals=[...new Map(term.map(t=>[JSON.stringify([t.stop_name,tableAddress(t.address).city]),t])).values()];const terminal=terminals.length===1?terminals[0]:null;const altCandidates=meta.stops.filter(s=>String(s.stop_code)===r.alt),addresses=[...new Set(altCandidates.map(s=>tableAddress(s.address).full).filter(Boolean))];const altAddress=addresses.length===1?addresses[0]:'';
 const key=JSON.stringify([r.code,r.date,r.start,r.end]);if(!groups.has(key))groups.set(key,{...r,instructions:new Map(),sources:new Set(),sections:new Set()});const g=groups.get(key);g.sources.add(r.source);for(const section of r.section.match(/PL[WE]\d+(?:\.\d+)*/g)||[])g.sections.add(section);const id=JSON.stringify([r.routeId,r.shapeId,r.alt]);if(g.instructions.has(id))continue;
 const item={...r,operator:route?.agency_name||'מפעיל לא זמין',terminal:terminal?.stop_name||'',city:tableAddress(terminal?.address).city,altAddress};g.instructions.set(id,item);
 if(!terminal||!item.city||!route?.agency_name||(r.alt&&!altAddress))warnings.push('תחנה '+r.code+' · קו '+r.route+': חסרים פרטי GTFS או יעד לא חד-משמעי — נדרשת בדיקה');
 }

 const signs=[];
 for(const g of [...groups.values()].sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true})||a.start.localeCompare(b.start))){
 const rows=[...g.instructions.values()].sort((a,b)=>a.route.localeCompare(b.route,'he',{numeric:true}));
 for(let i=0;i<rows.length;i+=5)signs.push({code:g.code,name:g.name,dates:day.split('-').reverse().join('.'),start:g.start,end:g.end,sections:[...g.sections],sources:[...g.sources],stopCity:g.stopCity,instructions:rows.slice(i,i+5).map(({routeId,route,operator,city,terminal,alt,altName,altAddress})=>({routeId,route,operator,city,terminal,alt,altName,altAddress}))});
 }
 return {signs:warnings.length?[]:signs,warnings};
};
