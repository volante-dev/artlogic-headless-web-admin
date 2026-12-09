"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {components} from "@/lib/bff/generated";
import {resourceVersion} from "@/lib/resource-version";
import {artworkCatalogView} from "@/lib/artwork-catalog-view";
export type Workspace=components["schemas"]["ArtworkCatalogWorkspace"];
export type CatalogItem=components["schemas"]["ArtworkCatalogWorkspaceItem"];
export type Placement=components["schemas"]["ArtworkCatalogPlacement"];
export type Destination=Placement["destination"];
type PlacementResult=components["schemas"]["ArtworkCatalogPlacementResult"];
type Move={id:string;destination:Destination;action:"move"|"publish"};
type Status="idle"|"saving"|"error"|"conflict"|"uncertain"|"forbidden";
export class CatalogError extends Error{constructor(readonly status:number,readonly code:string){super(code);}}
export async function workspaceFetch(query:string,signal?:AbortSignal){const r=await fetch("/api/artwork-catalog/workspace"+(query?"?"+query:""),{cache:"no-store",signal});const b=await r.json();if(!r.ok)throw new CatalogError(r.status,b.error?.code??"service_unavailable");const etag=resourceVersion(r.headers);if(!etag||!/^"artwork-catalog-[0-9a-f-]{36}-[0-9]+"$/.test(etag)||!Number.isSafeInteger(b.catalogRevision))throw new CatalogError(503,"service_unavailable");return {data:artworkCatalogView(b as Workspace,query),etag};}
// Keep previously loaded pages after a placement. The cursors themselves must be
// refreshed because a successful move changes the catalogue revision.
async function refreshPlacedWindow(query:string,prior:Workspace,signal?:AbortSignal){
 const result=await workspaceFetch(query,signal);
 await Promise.all((["published","reserve"] as const).map(async kind=>{
  const count=prior[kind]?.items.length??0;
  let page=result.data[kind];
  while(page?.nextCursor&&page.items.length<count){
   const q=new URLSearchParams(query);q.set("collection",kind);q.set(kind+"Cursor",page.nextCursor);q.set("limit",String(Math.min(100,count-page.items.length)));
   const next=await workspaceFetch(q.toString(),signal);
   if(next.data.catalogRevision!==result.data.catalogRevision||!next.data[kind]||next.data[kind]!.nextCursor===page.nextCursor||!next.data[kind]!.items.length)throw new CatalogError(409,"catalog_changed");
   page={...next.data[kind]!,items:[...page.items,...next.data[kind]!.items]};
  }
  if(page)result.data[kind]=page;
 }));
 return result;
}
// A drag always uses a visible anchor. "End" is projected into the loaded window;
// the final read replaces that approximation with the canonical paginated order.
function projectMove(data:Workspace,move:Move,updated?:PlacementResult["artwork"],showPublished=true):Workspace|null{
 const page=data.published,d=move.destination;
 if(move.action==="publish"){
  const reserve=data.reserve,art=reserve?.items.find(a=>a.id===move.id);if(!reserve||!art||!art.publishable)return null;
  const next={...data,reserve:{...reserve,items:reserve.items.filter(a=>a.id!==move.id),total:Math.max(0,reserve.total-1),unfilteredTotal:Math.max(0,reserve.unfilteredTotal-1)}};
  if(!page)return next;
  if(!showPublished)return {...next,published:{...page,unfilteredTotal:page.unfilteredTotal+1}};
  const items=page.items.filter(a=>a.id!==move.id),anchor="anchorArtworkId" in d?items.findIndex(a=>a.id===d.anchorArtworkId):-1;
  // Do not pretend that an unloaded end or destination is in the visible grid.
  // The final reread fetches the canonical pages once the batch is drained.
  const index=d.kind==="start"?0:d.kind==="end"?(page.nextCursor?-1:items.length):anchor<0?-1:anchor+(d.kind==="after"?1:0);
  if(index>=0)items.splice(index,0,{...art,publication:"published",effectivePublic:true,publishable:false,blockedReason:null,...updated});
  return {...next,published:{...page,items,total:page.total+1,unfilteredTotal:page.unfilteredTotal+1}};
 }
 const art=page?.items.find(a=>a.id===move.id);if(!page||!art)return null;
 const items=page.items.filter(a=>a.id!==move.id),anchor="anchorArtworkId" in d?items.findIndex(a=>a.id===d.anchorArtworkId):-1;
 if("anchorArtworkId" in d&&anchor<0)return null;
 const index=d.kind==="start"?0:d.kind==="end"?items.length:anchor+(d.kind==="after"?1:0);
 items.splice(index,0,updated?{...art,...updated}:art);
 return {...data,published:{...page,items}};
}
async function writePlacement(id:string,body:Placement,etag:string,csrfCookie:string){
 const csrf=document.cookie.split("; ").find(c=>c.startsWith(csrfCookie+"="))?.slice(csrfCookie.length+1)??"";
 const r=await fetch("/api/artwork-catalog/placements/"+id,{method:"PUT",headers:{"Content-Type":"application/json","X-CSRF-Token":decodeURIComponent(csrf),"If-Match":etag},body:JSON.stringify(body),cache:"no-store"});
 const response=await r.json();if(!r.ok)throw new CatalogError(r.status,response.error?.code??"service_unavailable");
 const revision=response.catalogRevision,nextTag=resourceVersion(r.headers);
 if(!Number.isSafeInteger(revision)||revision<0||nextTag!==etag.replace(/-[0-9]+"$/,"-"+revision+'"')||response.artwork?.id!==id||!Number.isSafeInteger(response.artwork?.publicationVersion)||typeof response.changed!=="boolean")throw new CatalogError(503,"service_unavailable");
 return {data:response as PlacementResult,etag:nextTag};
}
function placementFailure(e:unknown):{status:Status;message:string}{
 const known=e instanceof CatalogError;
 return {status:known&&[401,403].includes(e.status)?"forbidden":known&&e.status===412?"conflict":known&&[400,404,409,413,415,428].includes(e.status)?"error":"uncertain",
 message:known&&[400,404,409,413,415,428].includes(e.status)&&e.code!=="artwork_unavailable"?"L’opération a été refusée. Relisez le catalogue pour choisir une destination valide.":known&&e.status===412?"Le catalogue a changé dans une autre session. Votre opération n’a pas été appliquée. Relisez avant de choisir à nouveau.":known&&e.code==="artwork_unavailable"?"Cette œuvre est retirée d’Artlogic. Elle ne peut pas être publiée. Relisez le catalogue.":known&&[401,403].includes(e.status)?"Votre accès a changé. Reconnectez-vous avant de continuer.":"L’enregistrement n’est pas confirmé. Relisez le catalogue avant toute nouvelle tentative."};
}
export function useArtworkCatalogWorkspace(initial:Workspace,initialEtag:string,query:string,csrfCookie:string){
 const showPublished=new URLSearchParams(query).get("publication")!=="hidden";
 const withdrawn=new URLSearchParams(query).get("availability")==="withdrawn";
 initial=artworkCatalogView(initial,query);
 const [data,setData]=useState(initial),[status,setStatus]=useState<Status>("idle"),[message,setMessage]=useState(""),[exclusive,setExclusive]=useState(false),[queueActive,setQueueActive]=useState(false),[lastPublished,setLastPublished]=useState<CatalogItem|null>(null);
 const current=useRef(initial),confirmed=useRef(initial),etag=useRef(initialEtag),statusRef=useRef<Status>("idle"),pending=useRef(false),live=useRef(true);
 const warnBeforeUnload=useRef((event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";});
 const queue=useRef<Move[]>([]),completed=useRef({publish:0,move:0}),writing=useRef(false),batch=useRef(false),interacting=useRef(false),reconcile=useRef<AbortController|null>(null);
 useEffect(()=>{live.current=true;return()=>{live.current=false;reconcile.current?.abort();};},[]);
 const display=useCallback((next:Workspace)=>{current.current=next;if(live.current)setData(next);},[]);
 const updateStatus=useCallback((next:Status,text:string)=>{statusRef.current=next;if(live.current){setStatus(next);setMessage(text);}},[]);
 const acceptSnapshot=useCallback((next:{data:Workspace;etag:string})=>{confirmed.current=next.data;etag.current=next.etag;display(next.data);},[display]);
 function exclusiveLock(value:boolean){pending.current=value;if(live.current)setExclusive(value);}
 function finishBatch(){batch.current=false;window.removeEventListener("beforeunload",warnBeforeUnload.current);if(live.current)setQueueActive(false);}
 function pendingMessage(){const n=queue.current.length,pubs=queue.current.filter(item=>item.action==="publish").length;const label=pubs===n&&pubs>0?"publication":pubs>0?"opération":"déplacement";updateStatus("saving",n?"Enregistrement en arrière-plan · "+n+" "+label+(n>1?"s":"")+" à enregistrer.":"Vérification des modifications enregistrées…");}
 function successMessage(){const n=completed.current.publish;return n===0?"Position enregistrée.":n===1?"Œuvre publiée à l’emplacement choisi.":n+" œuvres publiées.";}

 // Only one PUT is ever in flight. Its confirmed ETag becomes the precondition
 // of the next PUT; the list is reread only when the queue is empty.
 async function drain(){
  if(writing.current||!batch.current)return;writing.current=true;
  try{
   while(batch.current){
    const move=queue.current[0];
    if(move){
     const art=(move.action==="publish"?confirmed.current.reserve:confirmed.current.published)?.items.find(a=>a.id===move.id);
     if(!art)throw new CatalogError(409,"catalog_changed");
     const result=await writePlacement(move.id,{action:move.action,publicationVersion:art.publicationVersion,destination:move.destination},etag.current,csrfCookie);
     const projection=projectMove(confirmed.current,move,result.data.artwork,showPublished);if(!projection)throw new CatalogError(503,"service_unavailable");
     confirmed.current={...projection,catalogRevision:result.data.catalogRevision};etag.current=result.etag;queue.current.shift();completed.current[move.action]++;if(move.action==="publish"&&live.current)setLastPublished({...art,...result.data.artwork});pendingMessage();continue;
    }
    if(!live.current){finishBatch();return;}
    // Do not replace a grid while another gesture is still manipulating it.
    if(interacting.current)return;
    const controller=new AbortController();reconcile.current=controller;
    try{
     const result=await refreshPlacedWindow(query,current.current,controller.signal);
     if(controller.signal.aborted||queue.current.length||interacting.current)continue;
     acceptSnapshot(result);finishBatch();updateStatus("idle",successMessage());return;
    }catch{
     if(controller.signal.aborted)continue;
     display(confirmed.current);finishBatch();updateStatus("uncertain","Les opérations ont été enregistrées, mais la relecture du catalogue a échoué. Relisez-le avant de poursuivre.");return;
    }finally{if(reconcile.current===controller)reconcile.current=null;}
   }
  }catch(error){
   // Retain acknowledged moves, never guess the outcome of a lost response or
   // send subsequent intentions against a stale catalogue revision.
   const remaining=queue.current.length,hasPublications=queue.current.some(item=>item.action==="publish");
   queue.current=[];display(confirmed.current);finishBatch();
   const failure=placementFailure(error);const published=completed.current.publish;updateStatus(failure.status,(published?`${published} œuvre${published>1?"s":""} publiée${published>1?"s":""}. `:"")+failure.message+(remaining>1?(hasPublications?" Les opérations suivantes non confirmées ont été écartées.":" Les déplacements suivants non confirmés ont été écartés."):""));
  }finally{writing.current=false;}
 }
 function enqueuePlacement(art:CatalogItem,destination:Destination,action:Move["action"]){
  if(pending.current||(!batch.current&&statusRef.current!=="idle")||action==="move"&&(!art.effectivePublic||!current.current.orderingAllowed)||action==="publish"&&(!art.publishable||art.effectivePublic))return false;
  const move={id:art.id,destination,action},projection=projectMove(current.current,move,undefined,showPublished);if(!projection)return false;
  if(!batch.current){batch.current=true;completed.current={publish:0,move:0};setQueueActive(true);window.addEventListener("beforeunload",warnBeforeUnload.current);}
  queue.current.push(move);display(projection);pendingMessage();
  reconcile.current?.abort();void drain();return true;
 }
 const enqueueMove=(art:CatalogItem,destination:Destination)=>enqueuePlacement(art,destination,"move");
 const enqueuePublish=(art:CatalogItem,destination:Destination)=>enqueuePlacement(art,destination,"publish");
 function setInteracting(active:boolean){
  interacting.current=active;
  if(active)reconcile.current?.abort();else if(batch.current)void drain();
 }
 const load=useCallback(async(layoutOnly=false)=>{if(pending.current||batch.current)return;pending.current=true;setExclusive(true);try{const result=await workspaceFetch(query);if(!live.current)return;const next=layoutOnly&&current.current.catalogRevision===result.data.catalogRevision?{...current.current,layout:result.data.layout}:result.data;acceptSnapshot({...result,data:next});updateStatus("idle",withdrawn?"Œuvres retirées relues.":"Catalogue relu. Vous pouvez choisir un nouvel emplacement.");}catch{if(live.current)updateStatus("uncertain","La lecture du catalogue a échoué. Réessayez avant de modifier son ordre.");}finally{pending.current=false;if(live.current)setExclusive(false);}},[query,withdrawn,acceptSnapshot,updateStatus]);
 async function more(kind:"published"|"reserve"){if(pending.current||batch.current)return;const prior=current.current,cursor=prior[kind]?.nextCursor;if(!cursor)return;exclusiveLock(true);try{const q=new URLSearchParams(query);q.set("collection",kind);q.set(kind+"Cursor",cursor);const result=await workspaceFetch(q.toString());if(!live.current)return;
  if(result.data.catalogRevision!==prior.catalogRevision)throw new CatalogError(409,"catalog_changed");acceptSnapshot({...result,data:{...prior,[kind]:{...result.data[kind]!,items:[...prior[kind]!.items,...result.data[kind]!.items]}}});updateStatus("idle","Œuvres supplémentaires chargées.");
 }catch(e){if(live.current)updateStatus("uncertain",e instanceof CatalogError&&e.code==="catalog_changed"?"Le catalogue a changé. Relisez-le pour reprendre à la première page.":"Le chargement a échoué. Réessayez.");}finally{exclusiveLock(false);}}
 async function place(art:CatalogItem,destination:Destination,skipCommitMotion=false){
  if(pending.current||batch.current||statusRef.current!=="idle")return false;exclusiveLock(true);updateStatus("saving","Enregistrement…");
  try{
   await writePlacement(art.id,{action:art.effectivePublic?"move":"publish",publicationVersion:art.publicationVersion,destination},etag.current,csrfCookie);
   const result=await refreshPlacedWindow(query,current.current);if(!live.current)return false;
   if(!skipCommitMotion)window.dispatchEvent(new CustomEvent("artwork-catalog-before-commit"));acceptSnapshot(result);updateStatus("idle",art.effectivePublic?"Position enregistrée.":"");return true;
  }catch(e){if(!live.current)return false;const failure=placementFailure(e);updateStatus(failure.status,failure.message);return false;}finally{exclusiveLock(false);}
 }
 return {data,status,message,lastPublished,enqueuePublish,disabled:exclusive||status!=="idle",moveDisabled:exclusive||(!queueActive&&status!=="idle"),queueActive,enqueueMove,setInteracting,place,more,reload:load,refreshLayout:()=>load(true)};
}
