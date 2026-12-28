import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { i18n } from '../src/lib/i18n.config';
import { contentTrail, breadcrumbList, regionId } from '../src/lib/breadcrumbs';
import { articleExtras, collectionGraph, coordinates, placeRefs } from '../src/lib/structuredData';
import { reviewSchema } from '../src/lib/tourReviewSchema';
import { siteUrl, safeJsonLd } from '../src/lib/seo';
import tour from './fixtures/tour.json';
import article from './fixtures/article.json';

test('all language bundles provide visible and structured navigation labels',()=>{
  for(const lang of i18n.locales){
    const {page}=JSON.parse(readFileSync('src/dictionaries/'+lang+'.json','utf8'));
    assert.ok(page.sights['must-see'].subtitle.trim());
    for(const section of ['places','articles','tours'] as const){
      const crumbs=contentTrail(lang,page,section);
      const {itemListElement:items}=breadcrumbList(crumbs);
      assert.equal(items.length,2);
      assert.equal(items[0].item,siteUrl+'/'+lang);
      assert.equal(items[1].item,siteUrl+'/'+lang+'/'+section);
      assert.ok(items.every((item,i)=>item.position===i+1 && item.name.trim()));
    }
    const destination=contentTrail(lang,page,'places',{url:'test-lake',name:'Lake',region:' Чүй облусу '});
    assert.equal(decodeURIComponent(destination[2].href),'/'+lang+'/regions#'+regionId('Чүй облусу'));
    assert.equal(breadcrumbList(destination).itemListElement[3].item,siteUrl+'/'+lang+'/places/test-lake');
  }
});

test('tour listings use the visible price and a consistent trip ID without invented stock',()=>{
  const data=collectionGraph('en','tours',[{name:'Home',href:'/en'},{name:'Tours',href:'/en/tours'}],
    {title:'Tours',description:'Trips'},[tour]);
  const nodes=JSON.parse(safeJsonLd(data))['@graph'];
  const item=nodes[1].itemListElement[0].item;
  assert.equal(item['@id'],siteUrl+'/en/tours/fixture-tour#trip');
  assert.equal(item.offers.price,tour.lastPrice);
  assert.equal(item.offers.priceValidUntil,'2026-12-31');
  assert.equal(item.offers.availability,undefined);
  assert.equal(nodes[0].breadcrumb['@id'],nodes[2]['@id']);
});

test('only explicit destination links become article references',()=>{
  const extras=articleExtras({...article,paragraphs:article.paragraphs.map(p=>({...p,title:'Lake',link:'places/fixture-lake'}))},'en');
  assert.ok(extras.wordCount);
  assert.equal(extras.image.length,1);
  assert.deepEqual(extras.mentions,placeRefs('en',['fixture-lake']));
  assert.deepEqual(placeRefs('en',['../example','', 'bad/slug']),[]);
  assert.equal(coordinates({latitude:' ',longitude:'1'}),undefined);
  assert.equal(coordinates({latitude:'91',longitude:'-180'}),undefined);
  assert.equal(coordinates({latitude:'42.5',longitude:'75'})?.latitude,42.5);
});

test('review markup uses only visible public fields and excludes empty summaries',()=>{
  assert.equal(reviewSchema('https://example.org','Tour',{items:[],average:0,count:0}),null);
  const page={count:7,average:4.57,signedIn:true,items:[{date:'2026-11-01',rating:5,name:'Guest',review:'</script>'}]};
  const result=reviewSchema('https://example.org','Tour',page)!;
  assert.equal(result.aggregateRating.ratingValue,4.6);
  assert.equal(result.aggregateRating.reviewCount,7);
  assert.doesNotMatch(safeJsonLd(result),/signedIn|<\/script>/);
});
