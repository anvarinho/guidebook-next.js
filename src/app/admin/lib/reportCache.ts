// Only aggregate reports are shared. Authorization runs for every request.
// Bound keys to the overview and supported locale/collection combinations.
type Entry = { until:number; result:Promise<unknown> };
const state = globalThis as typeof globalThis & { guidebookReports?:Map<string,Entry> };
const reports = state.guidebookReports ??= new Map<string,Entry>();

export function report<T>(key:string, read:()=>Promise<T>, now=Date.now()):Promise<T> {
  const existing=reports.get(key);
  if (existing && now < existing.until) return existing.result as Promise<T>;
  const result=Promise.resolve().then(read);
  reports.set(key,{until:now+60000,result});
  void result.catch(()=>{
    if (reports.get(key)?.result===result) reports.delete(key);
  });
  return result;
}

export function expireReports() {
  reports.clear();
}
