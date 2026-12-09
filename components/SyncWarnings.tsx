import Link from "next/link";
import type {SyncRun} from "@/lib/bff/sync-runs";

const warningLabels:Record<string,string>={
 media_source_unavailable:"Une ou plusieurs images n'ont pas pu être téléchargées ou traitées.",
 duplicate_identical:"Une œuvre identique figurait plusieurs fois dans le flux Artlogic. Le doublon a été ignoré.",
 stock_number_unsupported:"Un numéro de stock Artlogic n'a pas pu être interprété.",
 secondary_images_unsupported:"La liste des images secondaires était dans un format non reconnu.",
 image_identity_unproven:"L'identité de l'image principale n'a pas pu être confirmée.",
};
const imageCauses:Record<string,string>={
 source_invalid:"Adresse ou réponse de la source non valide",
 source_unavailable:"Connexion à la source impossible ou délai dépassé",
 media_invalid:"Fichier image invalide ou non traitable",
 media_unavailable:"Image indisponible auprès de la source",
 http_not_found:"Image introuvable sur la source (404 ou 410)",
 http_forbidden:"Accès à l'image refusé (401 ou 403)",
 http_rate_limited:"Trop de requêtes auprès de la source (429)",
 http_server_error:"Erreur du serveur d'images (5xx)",
 http_error:"Réponse HTTP inattendue",
 empty_image:"Fichier vide",
 unsupported_image_type:"Type de fichier non pris en charge",
};
export function syncWarningMessage(code:string){
 if(warningLabels[code])return warningLabels[code];
 const field=/^source_(description|provenance)_(invalid|too_large|locale_ambiguous)$/.exec(code);
 if(field){
  const label=field[1]==="description"?"Description":"Provenance";
  return field[2]==="locale_ambiguous"?label+" : langue ambiguë, contenu conservé dans la langue source.":label+(field[2]==="too_large"?" : contenu trop volumineux, ancienne valeur conservée.":" : contenu invalide, ancienne valeur conservée.");
 }
 return /^[a-z0-9_]{1,80}$/.test(code)?"Avertissement signalé par l'import ("+code+").":"Avertissement non identifié.";
}
export function SyncWarnings({run}:{run:SyncRun}){
 const count=run.counts.mediaWarnings,details=run.report?.imageWarnings;
 if(!count&&!run.warnings.length)return null;
 return <section className="sync-report" aria-label="Détail des avertissements">
  <h3>Avertissements de synchronisation</h3>
  {count>0&&<><p><strong>{count} {count===1?"image n'a pas pu être récupérée ou traitée.":"images n'ont pas pu être récupérées ou traitées."}</strong> Cela ne signifie pas que les œuvres ont été retirées. Une copie locale valide est conservée si elle existe ; sinon l'image peut manquer. Le prochain import retentera son téléchargement.</p>
   {details&&details.total===count?<><ul>
    <li>{details.retained} {details.retained===1?"image conservée":"images conservées"} grâce à une copie locale.</li>
    <li>{details.missing} {details.missing===1?"image manquante":"images manquantes"} à l'issue de cet import.</li>
    {details.unknown>0&&<li>{details.unknown} {details.unknown===1?"image sans détail enregistré":"images sans détail enregistré"}.</li>}
   </ul>
    {details.items.length>0&&<details open><summary>Images concernées et causes ({details.items.length}{details.items.length<count?" sur "+count:""})</summary>
     <ul className="sync-report-artworks">{details.items.map(item=><li key={item.artworkId+":"+item.position}>
      <Link prefetch={false} href={"/artworks/"+item.artworkId}>{item.title||"Œuvre sans titre"}</Link>
      <span>Référence Artlogic : {item.sourceId} · Image {item.position+1}</span>
      <span>{imageCauses[item.cause]||"Cause non renseignée"} · <strong>{item.outcome==="retained"?"Copie locale conservée":"Image manquante"}</strong></span>
     </li>)}</ul>
    </details>}
   </>:<p>La cause précise et les œuvres concernées n'ont pas été enregistrées pour cet ancien import. Les prochaines synchronisations fourniront ce détail.</p>}
  </>}
  {run.warnings.filter(code=>code!=="media_source_unavailable"||!count).length>0&&<ul>{run.warnings.filter(code=>code!=="media_source_unavailable"||!count).map(code=><li key={code}>{syncWarningMessage(code)}</li>)}</ul>}
 </section>;
}
