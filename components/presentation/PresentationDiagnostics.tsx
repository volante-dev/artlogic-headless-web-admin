"use client";
import {useEffect,useRef,useState} from "react";
import {Alert,Box,Link,Typography} from "@mui/material";
import {presentationFetch,usePresentationDraft} from "./usePresentationDraft";
import {editorManifest} from "./manifest";
import {diagnosticPage,describePresentationDiagnostic} from "./publication-diagnostics";
import type {DraftPage,PageKey} from "./types";
export function PresentationDiagnostics(){
 const heading=useRef<HTMLHeadingElement>(null),state=usePresentationDraft(),validation=state.validation,[pages,setPages]=useState<Partial<Record<PageKey,DraftPage>>>({});
 const pageKeys=[...new Set(validation?.diagnostics.map(d=>diagnosticPage(d.field)).filter((key):key is PageKey=>Boolean(key)))].sort().join(",");
 useEffect(()=>{if(!pageKeys)return;const c=new AbortController();for(const key of pageKeys.split(",") as PageKey[])void presentationFetch<DraftPage>("/pages/"+key,{signal:c.signal}).then(result=>setPages(value=>({...value,[key]:result.data}))).catch(()=>{});return()=>c.abort();},[pageKeys,validation?.revision]);
 useEffect(()=>{if(validation&&!validation.publishable){heading.current?.focus({preventScroll:true});heading.current?.scrollIntoView({block:"start"});}},[validation]);
 if(!validation||validation.publishable)return null;
 const errors=validation.diagnostics.filter(d=>d.severity==="error"),warnings=validation.diagnostics.filter(d=>d.severity!=="error");
 const options={pages,locales:state.locales,defaultLocale:state.defaultLocale,manifest:state.capabilities?editorManifest(state.capabilities):undefined};
 return <Alert severity="error" sx={{alignItems:"start"}}><Typography ref={heading} tabIndex={-1} component="h2" variant="h3" sx={{scrollMarginTop:24}}>Publication bloquée{errors.length?" : "+errors.length+" "+(errors.length>1?"points à corriger":"point à corriger"):""}</Typography><Typography>Complétez les champs dans les langues indiquées, enregistrez les pages, puis vérifiez à nouveau le brouillon.</Typography><Box component="ul" sx={{pl:2.5,mb:0,overflowWrap:"anywhere"}}>{[...errors,...warnings].map((d,i)=>{const item=describePresentationDiagnostic(d,options);return <Box component="li" key={d.field+":"+d.reason+":"+i} sx={{mt:1}}>{item.href?<Link href={item.href} color="inherit" sx={{fontWeight:600}}>{item.label}</Link>:<strong>{item.label}</strong>}<Typography component="span"> : {item.message}{d.severity!=="error"?" (Avertissement)":""}</Typography></Box>;})}</Box>{!validation.diagnostics.length&&<Typography>La vérification détaillée n’est pas disponible. Ouvrez « Publication », puis « Vérifier le brouillon » pour actualiser la liste.</Typography>}</Alert>;
}
