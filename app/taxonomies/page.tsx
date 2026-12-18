import {Suspense} from "react";
import {AuthorizedPage} from "@/components/AuthorizedPage";
import {TaxonomyManager} from "@/components/editorial/TaxonomyManager";
import {ArtworkTypeFilterSettings} from "@/components/editorial/ArtworkTypeFilterSettings";
export default function Page(){return <Suspense fallback={<div aria-busy="true" aria-label="Administration"/>}><AuthorizedPage render={async({csrfCookie})=><><TaxonomyManager csrfCookie={csrfCookie}/><ArtworkTypeFilterSettings csrfCookie={csrfCookie}/></>}/></Suspense>;}
