import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStops,sharedStops,planHash,parseRates } from '../src/lib/trip';
import { contextualLinks,nearby,distance } from '../src/lib/destinations';
import {renderContentHtml} from '../src/lib/contentHtml.server';
import {auditGraph,publicPath} from '../src/app/admin/analytics/siteAudit';
import {sitemapEntries,sitemapPaths} from '../src/lib/sitemap';
import {siteUrl} from '../src/lib/seo';
import {placeSchema} from '../src/lib/contentSchemas';
import place from './fixtures/place.json';

test('relative distance excludes self and hand-selected links',()=>{
  const home=placeSchema.parse({...place,sights:['local']});
  const records=['far','local','close','other'].map((url,i)=>({...home,url,
    region:i===3?'Other':home.region,location:{latitude:i===0?'44':'42.81',longitude:'74.6'}}));
  assert.deepEqual(nearby(home,[...records,home]).map(p=>p.url),['close','far']);
  assert.equal(distance(home.location,home.location),0);
  assert.equal(distance(undefined,home.location),Infinity);
});
test('internal linking protects existing markup, ambiguity and page-level limits',()=>{
  const terms=['North Lake','South Lake','City','City','Valley','Port','Town','Peak','Bridge','Island','Waterfall'];
  const decorate=contextualLinks(terms.map((name,i)=>({name,url:'slug-'+i})),'ru',['slug-1']);
  const html=renderContentHtml('# North Lake\n\n[North Lake](https://example.com) \u0060North Lake\u0060 North Lake, North Lake, South Lake, City. Valley Port Town Peak Bridge.',{decorate});
  assert.equal((html.match(/href="\/ru\/places\//g)||[]).length,5);
  assert.ok(html.includes('<h2>North Lake</h2>'));
  assert.ok(html.includes('<code>North Lake</code>'));
  assert.doesNotMatch(html,/slug-[123]/);
  assert.ok(!renderContentHtml('Island Waterfall',{decorate}).includes('href'));
});
test('share links round trip in day order and ignore unknown stops',()=>{
  const ids=new Set(['places/lake','tours/trek']);
  const stops=parseStops([{id:'tours/trek',day:3},{id:'places/lake',day:1},{id:'bad',day:2}],ids);
  assert.equal(stops[0].id,'places/lake');
  assert.deepEqual(sharedStops(planHash(stops),ids),stops);
  assert.deepEqual(sharedStops('#plan=0:places/lake,1:unknown,900:tours/trek',ids),[]);
});
test('rates honor nominal values and refuse incomplete feeds',()=>{
  const xml='<CurrencyRates Date="29.12.2026"><Currency ISOCode="USD"><Nominal>10</Nominal><Value>870,5000</Value></Currency></CurrencyRates>';
  assert.equal(parseRates(xml).rates.USD,87.05);
  assert.throws(()=>parseRates(''));
});
test('audit is limited to public localized guide links and finds duplicates, 404s and orphan pages',()=>{
  assert.ok(publicPath('/en/places?page=2','en'));
  assert.ok(!publicPath('/admin/users','en'));
  assert.ok(!publicPath('/en/places/../../admin','en'));
  const rows=auditGraph(['/en','/en/tours','/en/places'].map((path,i)=>({
    path,title:'Same',description:'',links:i?[]:['/en/tours'],issues:i===1?['HTTP 404']:[],preview:'',social:'',
  })),'/en');
  assert.equal(rows[1].depth,1);
  assert.ok(rows[0].issues.some(i=>i.includes('Broken link')));
  assert.ok(rows[2].issues.includes('No incoming links found'));
  assert.ok(rows[2].issues.some(i=>i.includes('Duplicate title')));
});
test('image and paginated sitemap URLs are localized and deduplicated',()=>{
  const paths=sitemapPaths({places:Array.from({length:25},(_,i)=>({placeUrl:'lake-'+i,images:['/image.jpg','/image.jpg']})),articles:[],tours:[]});
  const items=sitemapEntries(paths,'en',0);
  assert.equal(items.filter(i=>i.url.includes('?page=')).length,2);
  assert.deepEqual(items.find(i=>i.url.endsWith('/lake-1'))?.images,[siteUrl+'/image.jpg']);
});
