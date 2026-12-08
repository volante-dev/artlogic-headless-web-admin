import "./globals.css";
import {Suspense} from "react";
import {AdminNavigationLayout} from "@/components/AdminNavigationLayout";
import {AdminPageLoading} from "@/components/AdminPageLoading";
import {AdminThemeProvider} from "@/components/AdminThemeProvider";
export const metadata={referrer:"strict-origin" as const,...(process.env.DEPLOYMENT_ENV==="test"?{robots:{index:false,follow:false}}:{})};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><head><link rel="stylesheet" href="https://use.typekit.net/mah7tat.css"/></head><body><AdminThemeProvider>{process.env.DEPLOYMENT_ENV==="test"&&process.env.DATA_MODE==="mock"&&<div className="demo-notice" role="note">Démonstration · données fictives</div>}<a className="skip" href="#contenu">Aller au contenu</a><Suspense fallback={<main id="contenu"><AdminPageLoading/></main>}><AdminNavigationLayout>{children}</AdminNavigationLayout></Suspense>{process.env.SSO_DASHBOARD_NOTICE_ENABLED==="true"&&<details className="sso-privacy"><summary>Confidentialité des sessions SSO</summary><p role="note">Les administrateurs habilités peuvent consulter l’état et la durée connue des sessions SSO à des fins opérationnelles. Aucun suivi de navigation ni mesure du temps de travail. Les métadonnées dédiées sont supprimées sous 24 heures après la fin ou le dernier constat positif.</p></details>}</AdminThemeProvider></body></html>;
}
