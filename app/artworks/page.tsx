import {readAdminLanguagePolicy} from "@/lib/bff/site-language-policy";
import {NativeInventoryCatalog} from "@/components/inventory/InventoryServer";
import {loadConfig} from "@/lib/config/env";
import {Suspense} from "react";
import {AuthorizedPage} from "@/components/AuthorizedPage";
import {ArtworkFilters} from "@/components/ArtworkFilters";
import {ArtworkWithdrawnWorkspace} from "@/components/artworks/ArtworkWithdrawnWorkspace";
import {artworkCatalogViewQuery,withdrawnArtworkCount} from "@/lib/artwork-catalog-view";
import {ArtworkCatalogWorkspace} from "@/components/artworks/ArtworkCatalogWorkspace";
import type {Workspace} from "@/components/artworks/useArtworkCatalogWorkspace";
import {backendRequest,BffError} from "@/lib/bff/client";
import {requiredSession} from "@/lib/bff/sync-runs";
import {resourceVersion} from "@/lib/resource-version";
export default function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){return <Suspense fallback={<div><p role="status">Chargement des œuvres…</p></div>}><AuthorizedPage render={async({csrfCookie})=>{
 const input=await searchParams,config=loadConfig();if(config.CATALOG_SOURCE==="standalone")return <NativeInventoryCatalog input={input} defaultLocale={(await readAdminLanguagePolicy()).defaultLocale}/>;const query=new URLSearchParams();for(const [key,value]of Object.entries(input)){if(Array.isArray(value)||!["q","publication","availability","limit","cursor"].includes(key))throw new BffError(400,"invalid_request");if(value&&key!=="cursor")query.set(key,value);}
 const viewQuery=artworkCatalogViewQuery(query),result=await backendRequest<Workspace>("catalogWorkspace",{session:await requiredSession(),query:viewQuery}),etag=resourceVersion(result.headers);if(!etag)throw new BffError(503,"service_unavailable");
 const withdrawn=viewQuery.get("availability")==="withdrawn",View=withdrawn?ArtworkWithdrawnWorkspace:ArtworkCatalogWorkspace;
 return <><h1>Œuvres</h1><p>Composez le catalogue et choisissez les œuvres à présenter sur le site.</p><ArtworkFilters query={query.get("q")??undefined} publication={query.get("publication")??undefined} availability={viewQuery.get("availability")??undefined} limit={query.get("limit")??undefined} withdrawnCount={withdrawnArtworkCount(result.body,viewQuery)}/><View key={viewQuery.toString()} initial={result.body} etag={etag} query={viewQuery.toString()} csrfCookie={csrfCookie}/></>;
 }}/></Suspense>;}
