import JsonLd from '@/components/JsonLd';
import { graph, organization, website, publisherName } from '@/lib/structuredData';
import { siteUrl } from '@/lib/seo';

export default function Meta() {
  return <JsonLd data={graph(
    {'@type':'Organization',...organization,name:publisherName,url:siteUrl},
    {'@type':'WebSite',...website,name:publisherName,url:siteUrl,publisher:organization},
  )}/>;
}
