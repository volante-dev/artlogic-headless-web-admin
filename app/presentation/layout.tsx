import {readAdminLanguagePolicy} from "@/lib/bff/site-language-policy";
import {AdminPageLoading} from "@/components/AdminPageLoading";
import {Suspense} from "react";
import {AuthorizedPage} from "@/components/AuthorizedPage";
import {PresentationArea} from "@/components/presentation/PresentationArea";
import {loadConfig,stringValue} from "@/lib/config/env";
export const metadata={referrer:"strict-origin" as const};
export default function PresentationLayout({children}:{children:React.ReactNode}){return <Suspense fallback={<AdminPageLoading/>}><AuthorizedPage render={async({csrfCookie})=>{const config=loadConfig(),policy=(await readAdminLanguagePolicy());return <PresentationArea csrfCookie={csrfCookie} siteOrigin={stringValue(config,"SITE_ORIGIN")} previewSiteOrigin={config.PRESENTATION_PREVIEW_ORIGIN?stringValue(config,"PRESENTATION_PREVIEW_ORIGIN"):undefined} locales={policy.locales} defaultLocale={policy.defaultLocale}>{children}</PresentationArea>;}}/></Suspense>;}
