"use client";

import {useEffect,useState} from "react";
import {Alert,Button,FormControlLabel,Skeleton,Stack,Switch,Typography} from "@mui/material";
import {csrfValue} from "../presentation/usePresentationDraft";

interface ArtworkType {id:number;name:string;hidden:boolean}
interface TypePage {available:boolean;catalogRevision:string;items:ArtworkType[];nextTypeId:number|null}
const path="/api/artwork-catalog/type-filters";

async function request<T>(init?:RequestInit,query?:URLSearchParams):Promise<T>{
 const response=await fetch(path+(query?.size?"?"+query:""),{...init,cache:"no-store"});
 if(!response.ok)throw Object.assign(new Error("artwork_type_filters_unavailable"),{status:response.status});
 return response.json();
}

export function ArtworkTypeFilterSettings({csrfCookie}:{csrfCookie:string}){
 const [page,setPage]=useState<TypePage>(),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  void request<TypePage>({signal:controller.signal}).then(result=>{
   if(!controller.signal.aborted){setPage(result);setError("");}
  }).catch((failure:{status?:number})=>{
   if(controller.signal.aborted)return;
   if(failure.status===404){setPage({available:false,catalogRevision:"0",items:[],nextTypeId:null});setError("");}
   else setError("Impossible de charger les types d’œuvres.");
  });
  return()=>controller.abort();
 },[reload]);

 async function setHidden(type:ArtworkType,hidden:boolean){
  if(!page||busy)return;
  setBusy(true);setError("");setNotice("");
  try{
   const result=await request<{catalogRevision:string;type:ArtworkType}>({method:"PUT",headers:{"Content-Type":"application/json","X-CSRF-Token":csrfValue(csrfCookie)},
    body:JSON.stringify({typeId:type.id,hidden,expectedRevision:page.catalogRevision})});
   setPage({...page,catalogRevision:result.catalogRevision,items:page.items.map(item=>item.id===type.id?result.type:item)});
   setNotice(result.type.hidden?"Filtre masqué sur la grille publique.":"Filtre affiché sur la grille publique.");
  }catch(failure){
   if((failure as {status?:number}).status===412){setReload(n=>n+1);setNotice("Le catalogue a changé. La liste est actualisée, vérifiez le filtre avant de réessayer.");}
   else setError("Impossible d’enregistrer ce filtre.");
  }finally{setBusy(false);}
 }

 async function nextPage(){
  if(!page?.nextTypeId||busy)return;
  setBusy(true);setError("");
  try{
   const next=await request<TypePage>(undefined,new URLSearchParams({afterTypeId:String(page.nextTypeId),expectedRevision:page.catalogRevision}));
   setPage({...next,items:[...page.items,...next.items]});
  }catch(failure){
   if((failure as {status?:number}).status===412){setReload(n=>n+1);setNotice("Le catalogue a changé. La liste a été rechargée.");}
   else setError("Impossible de charger les types suivants.");
  }finally{setBusy(false);}
 }

 return <section aria-labelledby="artwork-type-filters-title">
  <Typography component="h2" variant="h3" id="artwork-type-filters-title">Filtres des œuvres</Typography>
  <p>Choisissez les types Artlogic affichés comme filtres sur la page Objets. Les œuvres restent visibles dans la grille.</p>
  {error&&<Alert severity="error" action={<Button onClick={()=>setReload(n=>n+1)}>Recharger</Button>}>{error}</Alert>}
  {notice&&<p role="status">{notice}</p>}
  {!page&&!error&&<Skeleton height={80}/>}
  {page&&!page.available&&<p>Les réglages seront disponibles après l’import des types Artlogic et l’activation du service.</p>}
  {page?.available&&<Stack component="ul" sx={{listStyle:"none",p:0,m:0}}>
   {page.items.map(type=><li key={type.id}>
    <FormControlLabel label={type.name} control={<Switch checked={!type.hidden} disabled={busy} onChange={e=>void setHidden(type,!e.target.checked)} slotProps={{input:{"aria-label":"Afficher le filtre "+type.name}}}/>}/>
   </li>)}
  </Stack>}
  {page?.nextTypeId&&<Button disabled={busy} onClick={()=>void nextPage()}>Types suivants</Button>}
 </section>;
}
