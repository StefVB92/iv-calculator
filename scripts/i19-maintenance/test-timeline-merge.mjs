import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergePublicTimeline} from './timeline-merge.mjs';
const base=JSON.parse(readFileSync('timeline/timeline-data.json')),feed=JSON.parse(readFileSync('timeline-catchup-check.json'));
test('original 215 events preserved, exactly two historical IV revisions added, replay idempotent',()=>{
 const merged=mergePublicTimeline(base,feed);assert.equal(base.events.length,215);assert.equal(merged.events.length,217);for(const original of base.events)assert.deepEqual(merged.events.find(e=>e.id===original.id),original);assert.equal(mergePublicTimeline(merged,feed).events.length,217);assert.deepEqual(merged.events.filter(e=>e.id.startsWith('db-iv-rev-')).map(e=>e.revision),[4,5]);
});
test('historical alias and private extra field cannot add duplicate or leak detail',()=>{
 const old={...feed.events[0],id:'db-iv-rev-3',revision:3,title:'IV database — revision 3'},newEvent={...feed.events[0],privateReport:'synthetic detail'};const merged=mergePublicTimeline(base,{schema:1,events:[old,newEvent]});assert.equal(merged.events.length,216);assert.ok(!JSON.stringify(merged).includes('synthetic detail'));
});
