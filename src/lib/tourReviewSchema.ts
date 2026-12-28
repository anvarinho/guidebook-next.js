type PublicReviews = {
  count:number; average:number;
  items:{name:string;review:string;date:string;rating:number}[];
};

// Only serialize the public fields that the review panel is currently displaying.
export function reviewSchema(url:string, name:string, data:PublicReviews) {
  if (!Number.isSafeInteger(data.count) || data.count<1 || !data.items.length ||
      !Number.isFinite(data.average) || data.average<1 || data.average>5) return null;
  return {
    '@context':'https://schema.org','@type':'Service','@id':url+'#trip',name,url,
    aggregateRating:{'@type':'AggregateRating',ratingValue:Number(data.average.toFixed(1)),
      bestRating:5,worstRating:1,reviewCount:data.count},
    review:data.items.map(item=>({
      '@type':'Review',author:{'@type':'Person',name:item.name},reviewBody:item.review,
      datePublished:item.date,reviewRating:{'@type':'Rating',ratingValue:item.rating,bestRating:5,worstRating:1},
    })),
  };
}
