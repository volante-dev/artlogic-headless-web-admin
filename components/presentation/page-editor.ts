import type {Page,Section} from "./types";
import type {EditorField,SectionDefinition} from "./manifest";
export const sectionLabels:Record<Section["type"],string>={form:"Formulaire",formImage:"Formulaire et image",heroMedia:"Hero vidéo",text:"Texte",textImage:"Texte et image",artworkSelection:"Sélection d’œuvres",articleSelection:"Sélection d’articles",editorialCards:"Cartes éditoriales",imageGallery:"Galerie d’images",contact:"Contact",artworkCatalog:"Catalogue d’œuvres",artworkDetails:"Fiche d’œuvre"};
export const variantLabels:Record<string,string>={default:"Standard",immersive:"Immersive",centered:"Centrée",standard:"Standard",narrow:"Colonne étroite",imageLeft:"Image à gauche",imageRight:"Image à droite",grid:"Grille",strip:"Bandeau",list:"Liste",compact:"Compacte",split:"Deux colonnes"};
export function getField(props:Record<string,unknown>,path:string):unknown{return path.split(".").reduce<unknown>((v,key)=>v&&typeof v==="object"?(v as Record<string,unknown>)[key]:undefined,props);}
export function setField(props:Record<string,unknown>,path:string,value:unknown){const next=structuredClone(props),parts=path.split(".");let cursor=next;for(const part of parts.slice(0,-1)){cursor[part]??=part==="focalPoint"?{x:.5,y:.5}:{};cursor=cursor[part] as Record<string,unknown>;}if(value===undefined)delete cursor[parts.at(-1)!];else cursor[parts.at(-1)!]=value;return next;}
export function createSection(definition:SectionDefinition):Section{return {id:crypto.randomUUID(),type:definition.type,schemaVersion:1,variant:definition.variants[0],hidden:false,props:definition.type==="form"?{formId:""}:definition.type==="formImage"?{formId:"",imageSide:"right",imageId:null,alt:{},focalPoint:{x:.5,y:.5}}:definition.type==="articleSelection"?{mode:"manual",kinds:["publication","news"],articleIds:[],taxonomyAssignments:[],limit:3}:{}} as Section;}
/** Copy active contributions only; archived locales remain immutable on the original identity. */
export function duplicateProps(props:Record<string,unknown>,fields:EditorField[],active:string[]):Record<string,unknown>{const copy=structuredClone(props);if(typeof copy.id==="string")copy.id=crypto.randomUUID();for(const field of fields){if(field.kind==="localizedText"&&copy[field.path])copy[field.path]=Object.fromEntries(Object.entries(copy[field.path] as object).filter(([locale])=>active.includes(locale)));if(field.kind==="list"&&Array.isArray(copy[field.path]))copy[field.path]=(copy[field.path] as Record<string,unknown>[]).map(item=>duplicateProps(item,field.fields??[],active));}return copy;}
export function duplicateSection(section:Section,definition:SectionDefinition,active:string[]):Section{return {...section,id:crypto.randomUUID(),props:duplicateProps(section.props,definition.fields,active)} as Section;}
export function moveSection(page:Page,index:number,offset:number):Page{const sections=[...page.sections],target=index+offset;if(target<0||target>=sections.length)return page;[sections[index],sections[target]]=[sections[target],sections[index]];return {...page,sections};}

type ComposedPage=Page&{teamPlacement?:import("@/lib/presentation/team-client").TeamPlacement|null;instagramPlacements?:import("@/lib/presentation/instagram-client").InstagramPlacement[]};
const placementOrder=(a:NonNullable<ComposedPage["instagramPlacements"]>[number],b:NonNullable<ComposedPage["instagramPlacements"]>[number])=>a.order-b.order||a.id.localeCompare(b.id);
export function composedSectionIds(page:ComposedPage){
 const core=page.sections.map(s=>s.id),team=page.teamPlacement,ig=page.instagramPlacements??[];
 if(!ig.length){if(!team)return core;const at=team.afterSectionId===null?0:core.includes(team.afterSectionId)?core.indexOf(team.afterSectionId)+1:core.length;core.splice(at,0,team.id);return core;}
 const orphan=[...new Set([...ig.map(p=>p.afterSectionId),...(team?[team.afterSectionId]:[])].filter((a):a is string=>a!==null&&!core.includes(a)))].sort();
 const slot=(anchor:string|null)=>{const items=ig.filter(p=>p.afterSectionId===anchor),before=items.filter(p=>p.side==="beforeTeam").sort(placementOrder).map(p=>p.id),after=items.filter(p=>p.side==="afterTeam").sort(placementOrder).map(p=>p.id);return [...before,...(team&&team.afterSectionId===anchor?[team.id]:[]),...after];};
 const first=slot(null);return page.pageKey==='artworkDetail'&&core.length?[core[0]!,...first,...slot(core[0]!),...core.slice(1).flatMap(id=>[id,...slot(id)]),...orphan.flatMap(slot)]:[...first,...core.flatMap(id=>[id,...slot(id)]),...orphan.flatMap(slot)];
}
/** Decompose a new composed order into core anchors and per-side ranks. No writes happen on reads. */
export function recomposeSections<T extends ComposedPage>(page:T,ids:string[]):T{
 const sections=[...page.sections].sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)),coreIds=new Set(sections.map(s=>s.id)),ig=page.instagramPlacements??[],team=page.teamPlacement;
 const anchorFor=(id:string)=>{const at=ids.indexOf(id);for(let i=at-1;i>=0;i--)if(coreIds.has(ids[i]!))return ids[i]!;return null;};
 const teamAnchor=team?anchorFor(team.id):null,teamIndex=team?ids.indexOf(team.id):-1;
 const orders=new Map<string,number>();const placements=ig.map(p=>{const anchor=anchorFor(p.id),side=team&&teamAnchor===anchor&&ids.indexOf(p.id)<teamIndex?'beforeTeam' as const:'afterTeam' as const;return {...p,afterSectionId:anchor,side};}).sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)).map(p=>{const key=JSON.stringify([p.afterSectionId,p.side]),order=orders.get(key)??0;orders.set(key,order+1);return {...p,order};});
 return {...page,sections,...(team?{teamPlacement:{...team,afterSectionId:teamAnchor}}:{}),...(page.instagramPlacements!==undefined?{instagramPlacements:placements}:{})};
}
export function moveComposedSection<T extends ComposedPage>(page:T,id:string,delta:number):T{
 const ids=composedSectionIds(page),index=ids.indexOf(id),target=index+delta;if(index<0||target<0||target>=ids.length)return page;
 [ids[index],ids[target]]=[ids[target],ids[index]];
 if(page.pageKey==="artworkDetail"&&ids[0]!==page.sections.find(s=>s.type==="artworkDetails")?.id)return page;
 return recomposeSections(page,ids);
}
