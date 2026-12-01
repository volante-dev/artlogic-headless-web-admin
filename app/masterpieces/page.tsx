import { Suspense } from "react";
import { AuthorizedPage } from "@/components/AuthorizedPage";
import { PublicationFeedbackProvider } from "@/components/PublicationFeedback";
import { MasterpiecesManager } from "@/components/masterpieces/MasterpiecesManager";
import { readAdminLanguagePolicy } from "@/lib/bff/site-language-policy";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <AuthorizedPage
        render={async ({ csrfCookie }) => {
          const policy = await readAdminLanguagePolicy();
          return (
            <>
              <h1>Masterpieces</h1>
              <PublicationFeedbackProvider>
                <MasterpiecesManager
                  csrfCookie={csrfCookie}
                  locales={policy.locales}
                  defaultLocale={policy.defaultLocale}
                />
              </PublicationFeedbackProvider>
            </>
          );
        }}
      />
    </Suspense>
  );
}
