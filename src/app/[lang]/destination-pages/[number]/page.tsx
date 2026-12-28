// The proxy maps the public ?page=N URL here, keeping the first page prerenderable.
export {default, generateMetadata} from '../../places/page';
export function generateStaticParams(){return [{number:'2'}];}
