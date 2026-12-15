import { test } from 'node:test';
import assert from 'node:assert/strict';
import {fixture,loadEngine} from './harness.mjs';
for (const method of ['analyse','apply']) test(method+' reports real slide numbers and totals',()=>{
 const {call,sandbox}=loadEngine();
 const seen=new Set();
 sandbox.reportSlide=(slide,total,pass)=>{
  assert.equal(total,5);
  assert.ok(slide>=1 && slide<=total && pass);
  seen.add(slide);
 };
 call(method,fixture('problem-deck.pptx').toString('base64'),'{}',JSON.stringify({fileName:'test.pptx',outputName:'copy.pptx',date:'today'}));
 assert.deepEqual([...seen],[1,2,3,4,5]);
});
