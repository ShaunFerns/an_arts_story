import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activityPaths,samplePath,advancePath,permitted} from '../geo/assets/world/campus-activity-logic.mjs';
import {findCampusRoute,routeRemaining} from '../geo/assets/world/city-route.mjs';
const way=(id,coords,tags={highway:'footway'})=>({id,kind:'road',coords,tags});
test('ambient paths remain within clear traversable sampled segments',()=>{
 const path=way('a',[[0,0],[40,0]],{highway:'footway'});
 const r=activityPaths([path],20,0,(x,n)=>x<16||x>24,'walk',100);
 assert.equal(r.length,2);assert(r.every(p=>p.points.every(q=>q[0]<16||q[0]>24)));
 assert.equal(samplePath(r[0],4).point[1],0);assert.deepEqual(advancePath(9,1,10,3),{distance:8,dir:-1});
 assert.equal(permitted(path,'cycle'),false);assert.equal(permitted(way('b',[[0,0],[30,0]],{highway:'cycleway'}),'cycle'),true);
});
test('route follows connected mapped segments instead of crossing a block',()=>{
 const features=[way('a',[[0,0],[0,60]],{highway:'cycleway'}),way('b',[[0,60],[60,60]],{highway:'cycleway'}),way('c',[[60,60],[60,0]],{highway:'cycleway'})];
 const route=findCampusRoute(features,[0,0],[60,0],'cycle');assert.ok(route);assert.ok(route.metres>150);assert.ok(route.points.some(p=>p[1]===60));
 const remain=routeRemaining(route,[0,40]);assert.ok(remain.metres<route.metres);assert.ok(remain.offRoute<1);
});
test('reject disconnected distant paths and motorways',()=>{
 assert.equal(findCampusRoute([way('a',[[0,0],[20,0]]),way('b',[[180,0],[200,0]])],[0,0],[200,0],'walk'),null);
 assert.equal(findCampusRoute([way('a',[[0,0],[200,0]],{highway:'motorway'})],[0,0],[200,0],'cycle'),null);
});
