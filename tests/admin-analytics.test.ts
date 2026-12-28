import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { history } from '../src/app/admin/lib/analytics';

test('analytics separates daily conversion, monthly totals and ranked place pages',()=>{
  const db=new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE days(date, visitors, contact_visitors, views);
      CREATE TABLE events(date,event,clicks);
      CREATE TABLE vitals(date,device,metric,n,p75);
      CREATE TABLE pages(date,page,views);`);
    assert.equal(history(db),null);
    db.exec(`INSERT INTO days VALUES('2026-12-01',8,2,40),('2026-11-30',7,1,10);
      INSERT INTO events VALUES('2026-12-01','form',3);
      INSERT INTO vitals VALUES('2026-12-01','all','cls_x1000',12,43);
      INSERT INTO pages VALUES('2026-12-01','/en/places/osh',4),('2026-10-01','/en/places/osh',18),('2026-12-01','/en/tours/example',6);`);
    const stats=history(db)!;
    assert.equal(stats.forms,3);
    assert.equal(stats.rate,'25.0%');
    assert.equal(stats.vitals[0].p75,43);
    assert.equal(stats.places.length,1);
    assert.equal(stats.places[0].views,4);
    assert.equal(stats.months.length,2);
    db.exec("INSERT INTO days VALUES('2026-12-02',0,NULL,NULL)");
    assert.equal(history(db)?.rate,null);
    assert.equal(history(db)?.forms,null);
  } finally {db.close();}
});
