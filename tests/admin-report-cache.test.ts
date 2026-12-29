import {test} from 'node:test';
import assert from 'node:assert/strict';
import {report,expireReports} from '../src/app/admin/lib/reportCache';

test('reports share in-flight work, expire after one minute and clear on edits',async()=>{
  let calls=0;
  const read=async()=>++calls;
  const first=report('overview',read,0);
  assert.equal(report('overview',read,1),first);
  assert.equal(await report('overview',read,59999),1);
  assert.equal(await report('overview',read,60000),2);
  assert.equal(await report('audit:places:ru',read,60001),3);
  expireReports();
  assert.equal(await report('overview',read,60002),4);
  await assert.rejects(report('failed',async()=>{throw Error('offline');}));
  assert.equal(await report('failed',read),5);
});
