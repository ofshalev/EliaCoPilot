const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../events.html'), 'utf8');
const fn = html.slice(html.indexOf('function deviationStopSide('), html.indexOf('function deviationArrows('));
const side = vm.runInNewContext(fn+'\ndeviationStopSide');
const lat=32.07, lon=34.78, scale=111320, lonScale=scale*Math.cos(lat*Math.PI/180);
const p=(x,y)=>[lat+y/scale,lon+x/lonScale];
const stop=(x,y)=>({stop_lat:p(x,y)[0],stop_lon:p(x,y)[1]});
const line=[p(0,0),p(100,0)];
const cases=[
 ['eastbound right',stop(50,-8),line,'right'],
 ['eastbound left',stop(50,8),line,'left'],
 ['westbound reversed',stop(50,8),[...line].reverse(),'right'],
 ['westbound opposite',stop(50,-8),[...line].reverse(),'left'],
 ['northbound right',stop(8,50),[p(0,0),p(0,100)],'right'],
 ['southbound right',stop(-8,50),[p(0,100),p(0,0)],'right'],
 ['center uncertainty',stop(50,-1),line,'uncertain'],
 ['out of corridor',stop(50,-36),line,'outside'],
 ['beyond endpoint',stop(112,-8),line,'uncertain'],
 ['duplicate point',stop(50,-8),[line[0],line[0],line[1]],'right'],
 ['turn then north',stop(108,45),[...line,p(100,100)],'right'],
 ['return along close parallel road',stop(50,10),[...line,p(100,20),p(0,20)],'left'],
 ['ambiguous parallel legs',stop(50,-5),[...line,p(100,-10),p(0,-10)],'right'],
 ['opposing nearby paths',stop(50,-8),[...line,p(100,4),p(0,4)],'uncertain'],
];
for(const [name,s,route,expected] of cases)assert.equal(side(s,route),expected,name);
assert.equal(side({stop_lat:null,stop_lon:lon},line),'outside');
console.log(cases.length+1+' direction tests passed');
