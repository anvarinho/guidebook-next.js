import { readTraffic } from '../lib/data';
import TrafficDashboard from '../ui/TrafficDashboard';
export const metadata = { title: 'Traffic | GuideBook administration' };
export default async function Traffic() {
  const data = await readTraffic();
  return <TrafficDashboard history={data.history} live={data.live}/>;
}
