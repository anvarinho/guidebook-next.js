// The cache contains plain text only. No private account HTML, cookies or scripts.
const bucket='gb-trip-text-v1';
export async function keepGuide(lang:string,body:string){
  if(!('serviceWorker' in navigator) || !('caches' in window))return false;
  const scope='/'+lang+'/trip';
  const registration=await navigator.serviceWorker.register('/guidebook-trip-worker.js',{scope});
  const cache=await caches.open(bucket);
  await cache.put(registration.scope,new Response(body,{headers:{
    'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'",
  }}));
  return true;
}
export async function forgetGuide(lang:string){
  if(!('caches' in window))return;
  const scope=location.origin+'/'+lang+'/trip';
  const cache=await caches.open(bucket);
  await cache.delete(scope);
  if('serviceWorker' in navigator){
    const registration=await navigator.serviceWorker.getRegistration(scope);
    if(registration?.scope===scope)await registration.unregister();
  }
}
