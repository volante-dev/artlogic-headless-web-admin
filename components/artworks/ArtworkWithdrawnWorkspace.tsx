"use client";
import Link from "next/link";
import {Alert,Button,Typography} from "@mui/material";
import {CatalogThumbnail} from "./ArtworkCatalogGrid";
import {useArtworkCatalogWorkspace,type Workspace} from "./useArtworkCatalogWorkspace";
import styles from "./ArtworkCatalogWorkspace.module.css";

/** Withdrawn source records remain accessible, but never offer publishing or
 * ordering actions. Their pagination is independent of the active catalogue. */
export function ArtworkWithdrawnWorkspace({initial,etag,query,csrfCookie}:{initial:Workspace;etag:string;query:string;csrfCookie:string}){
 const state=useArtworkCatalogWorkspace(initial,etag,query,csrfCookie),reserve=state.data.reserve;
 return <section className={styles.withdrawn} aria-labelledby="withdrawn-title" aria-busy={state.disabled&&state.status==="idle"}>
  <div className={styles.heading}><Typography component="h2" variant="h2" id="withdrawn-title">Retirées d’Artlogic</Typography><span>{reserve?.total??0}</span></div>
  <Typography variant="body2" color="text.secondary">Ces œuvres ne sont plus présentes dans la source Artlogic. Leurs fiches restent consultables, mais elles ne peuvent pas être publiées.</Typography>
  {state.status!=="idle"&&state.status!=="saving"?<Alert severity="warning">{state.message}<Button onClick={()=>void state.reload()}>Relire les œuvres retirées</Button></Alert>:null}
  {reserve?.items.length?<ul className={`${styles.reserveList} ${styles.withdrawnList}`} aria-label="Œuvres retirées d’Artlogic">{reserve.items.map(art=><li key={art.id} data-artwork-id={art.id} className={styles.reserveRow}>
   <CatalogThumbnail art={art}/><div className={styles.reserveIdentity}><Link href={"/artworks/"+art.id} prefetch={false}>{art.title??"Titre non renseigné"}</Link><Typography variant="body2" color="text.secondary">{art.artist??"Artiste non renseigné"}</Typography><Typography variant="body2" color="text.secondary">Retirée d’Artlogic</Typography></div>
  </li>)}</ul>:<p className={styles.empty}>Aucune œuvre retirée ne correspond à cette vue.</p>}
  <p role="status" aria-live="polite" className={styles.status}>{state.status==="idle"?(state.disabled?"Chargement des œuvres retirées…":state.message):""}</p>
  {reserve?.nextCursor&&<Button disabled={state.disabled} onClick={()=>void state.more("reserve")}>Charger les œuvres retirées suivantes</Button>}
 </section>;
}
