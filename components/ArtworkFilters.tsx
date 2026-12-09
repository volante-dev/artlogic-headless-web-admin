import Link from "next/link";
import styles from "./Artwork.module.css";
export function ArtworkFilters({query,publication,availability,limit,withdrawnCount}:{query?:string;publication?:string;availability?:string;limit?:string;withdrawnCount?:number}){
 const withdrawn=availability==="withdrawn";
 function viewHref(retired:boolean){const p=new URLSearchParams();if(query)p.set("q",query);if(limit)p.set("limit",limit);if(retired)p.set("availability","withdrawn");return "/artworks"+(p.size?"?"+p:"");}
 return <><nav className={styles.catalogViews} aria-label="Vues du catalogue">
  <Link href={viewHref(false)} prefetch={false} aria-current={!withdrawn?"page":undefined}>Catalogue disponible</Link>
  <Link href={viewHref(true)} prefetch={false} aria-current={withdrawn?"page":undefined}>Retirées d’Artlogic{withdrawnCount!==undefined?` (${withdrawnCount})`:""}</Link>
 </nav><form action="/artworks" className={styles.filters}>
  {withdrawn&&<input type="hidden" name="availability" value="withdrawn"/>}
  <div><label htmlFor="artwork-search">Rechercher par titre ou artiste</label><input id="artwork-search" type="search" name="q" defaultValue={query} maxLength={200}/></div>
  <div><label htmlFor="publication-filter">{withdrawn?"Décision de publication":"Publication"}</label><select id="publication-filter" name="publication" defaultValue={publication??""}><option value="">Toutes</option><option value="hidden">Masquées</option><option value="published">{withdrawn?"Publiées avant retrait":"Publiées"}</option></select></div>
  <button type="submit">Rechercher</button><Link href={withdrawn?"/artworks?availability=withdrawn":"/artworks"} prefetch={false}>Réinitialiser</Link>
 </form></>;
}
