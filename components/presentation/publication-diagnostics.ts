import {pageLabels,reasonLabels,type DraftPage,type PageKey,type Validation} from "./types";
import {sectionLabels} from "./page-editor";
import type {EditorField,Manifest} from "./manifest";
const fieldLabels:Record<string,string>={name:"Nom de la page",slug:"Adresse de la page",metaTitle:"Titre SEO",metaDescription:"Description pour les moteurs de recherche",heading:"Titre",body:"Texte",introduction:"Introduction",alt:"Texte alternatif de l’image",linkLabel:"Libellé du lien",caption:"Légende",title:"Titre",label:"Libellé",description:"Description",address:"Adresse et horaires",credit:"Crédits",street:"Rue et numéro",city:"Ville",country:"Pays",precision:"Repère cartographique",confirmedDestination:"Confirmation de la localisation"};
function editorLabel(fields:EditorField[],parts:string[]):string|undefined{
 for(const field of fields){const path=field.path.split(".");if(!path.every((v,i)=>v===parts[i]))continue;if(field.kind==="list"&&parts.length>path.length)return editorLabel(field.fields??[],parts.slice(path.length+1));if(parts.length===path.length)return field.label.fr;}
}
export function diagnosticPage(field:string):PageKey|undefined{const key=field.split(".")[1];return field.startsWith("pages.")&&Object.hasOwn(pageLabels,key)?key as PageKey:undefined;}
export function describePresentationDiagnostic(d:Validation["diagnostics"][number],options:{locales:readonly {code:string;label:string}[];defaultLocale:string;pages:Partial<Record<PageKey,DraftPage>>;manifest?:Manifest}){
 let field=d.field;
 // Compatibility with the preceding API's late language validation error.
 const oldLocale=options.locales.find(l=>field.startsWith(l.code+"."));
 if(oldLocale&&field.includes(".galerist."))field="pages.galerist.settings."+field.split(".").at(-1)+"."+oldLocale.code;
 const pageKey=diagnosticPage(field),parts=field.split("."),locale=options.locales.find(l=>l.code===parts.at(-1))??oldLocale;
 if(locale&&parts.at(-1)===locale.code)parts.pop();
 const page=pageKey?options.pages[pageKey]?.page:undefined,section=page?.sections.find(s=>s.id===parts[2]);
 const context=[pageKey?(pageKey==="galerist"&&page?.settings?.name[options.defaultLocale]?page.settings.name[options.defaultLocale]+" (Le galeriste)":pageLabels[pageKey]):field.startsWith("footer")?"Footer":field.startsWith("theme")?"Identité visuelle":field.startsWith("team")?"Équipe":field.startsWith("artworks")?"Fiche d’œuvre":"Contenus du site",locale?.label];
 if(section)context.push("Section "+(page!.sections.indexOf(section)+1)+" : "+sectionLabels[section.type]);
 else if(pageKey&&/^[0-9a-f-]{36}$/i.test(parts[2]??""))context.push("Section de la page");
 const definition=section&&options.manifest?.sections.find(s=>s.type===section.type);
 const label=definition?editorLabel(definition.fields,parts.slice(3)):undefined;
 context.push(label??fieldLabels[parts.at(-1)?.split(":").at(-1)??""]??(field.startsWith("theme")?"Réglage du thème":"Contenu à vérifier"));
 const query=new URLSearchParams();if(locale)query.set("locale",locale.code);if(field.startsWith("footer.location"))query.set("field",field);if(section)query.set("section",section.id);
 const path=pageKey?"/presentation/pages/"+pageKey:field.startsWith("footer")?"/presentation/footer":field.startsWith("theme")?"/presentation/identity":field.startsWith("team")?"/presentation/team":undefined;
 return {label:context.filter(Boolean).join(" · "),href:path?path+(query.size?"?"+query:""):undefined,message:field==="footer.location.confirmedDestination"?"Vérifiez puis confirmez le repère cartographique avant la publication.":field==="footer.location.precision"?"Corrigez les coordonnées ou la longueur de l’adresse.":d.reason==="required"?(locale&&locale.code!==options.defaultLocale?"Traduction obligatoire à compléter.":"Champ obligatoire à compléter."):reasonLabels[d.reason]??"Ce contenu doit être corrigé."};
}
