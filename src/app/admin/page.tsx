import { readOverview, readTrafficSummary } from './lib/data';
import OverviewDashboard from './ui/OverviewDashboard';
export default async function Overview() {
  const [data, traffic] = await Promise.all([readOverview(), readTrafficSummary()]);
  return <OverviewDashboard data={data} traffic={traffic}/>;
}
