import type {SyncRun} from "@/lib/bff/sync-runs";
import Link from "next/link";
import {pageLabels,type PageKey} from "./presentation/types";

export function SyncRunReport({report}:Pick<SyncRun,"report">){
  if(!report||report.version!==1)return <p>Le détail des retraits et des sections concernées n’est pas disponible avec cette version du service. Les compteurs de l’import restent consultables ci-dessus.</p>;
  if(!report.withdrawnTotal)return <p>Aucune œuvre retirée lors de cet import.</p>;
  const truncated=report.withdrawnTotal>report.withdrawnArtworks.length;
  return <div className="sync-report">
    <h3>Œuvres retirées lors de cet import · {report.withdrawnTotal}</h3>
    <p>Ces œuvres étaient absentes du flux Artlogic validé lors de cet import. Leur visibilité actuelle peut avoir changé depuis.</p>
    <details><summary>{truncated?`Voir les ${report.withdrawnArtworks.length} premières œuvres retirées`:`Voir les œuvres retirées (${report.withdrawnTotal})`}</summary>
      <ul className="sync-report-artworks">{report.withdrawnArtworks.map(artwork=><li key={artwork.id}><Link prefetch={false} href={"/artworks/"+artwork.id}>{artwork.title||"Œuvre sans titre"}</Link><span>Référence Artlogic : {artwork.sourceId}{artwork.publicVisible?" · À nouveau visible sur le site":" · Non visible sur le site"}</span></li>)}</ul>
      {truncated&&<p>Le bilan affiche les {report.withdrawnArtworks.length} premières œuvres sur {report.withdrawnTotal} retraits. <Link prefetch={false} href="/artworks?availability=withdrawn">Consulter le catalogue des œuvres retirées</Link>.</p>}
    </details>
    <h3>Sections à vérifier</h3>
    <p>État actuel des sélections qui référencent encore ces œuvres indisponibles. Les versions publiées et les brouillons sont distingués.</p>
    {report.sections===null?<p>Le détail des sections n’est pas disponible sur cette installation.</p>:report.sections.length?<ul className="sync-report-sections">{report.sections.map(section=><li key={section.scope+":"+section.pageKey+":"+section.sectionId}>
      <strong>{pageLabels[section.pageKey as PageKey]??section.pageKey} · {section.heading||"Sélection d’œuvres"}</strong>
      <span>{section.scope==="published"?"Version publiée":"Brouillon"}{section.hidden?" · Section masquée":""}</span>
      <p>{section.withdrawnArtworkIds.length} {section.withdrawnArtworkIds.length===1?"œuvre de cet import indisponible":"œuvres de cet import indisponibles"}. {section.visibleCount===0?<strong>Aucune œuvre visible dans cette sélection.</strong>:`${section.visibleCount} ${section.visibleCount===1?"œuvre encore visible":"œuvres encore visibles"} sur ${section.selectedCount} ${section.selectedCount===1?"sélectionnée":"sélectionnées"}.`}</p>
      <Link prefetch={false} href={"/presentation/pages/"+encodeURIComponent(section.pageKey)+"?section="+encodeURIComponent(section.sectionId)}>Ouvrir l’éditeur de la page</Link>
    </li>)}</ul>:<p>Aucune sélection de page ne référence encore ces œuvres indisponibles.</p>}
  </div>;
}
