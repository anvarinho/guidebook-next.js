import type { Crumb } from '@/lib/breadcrumbs';
import styles from './Breadcrumbs.module.css';

export default function Breadcrumbs({items, label}: {items:Crumb[]; label?:string}) {
  return <nav data-breadcrumbs="" aria-label={label || items.map(item=>item.name).join(' / ')} className={styles.trail}>
    <ol>{items.map(({name,href},index)=><li key={href}>
      {index>0 && <span aria-hidden="true" className={styles.separator}>›</span>}
      {index===items.length-1 ? <bdi aria-current="page">{name}</bdi> : <a href={href}><bdi>{name}</bdi></a>}
    </li>)}</ol>
  </nav>;
}
