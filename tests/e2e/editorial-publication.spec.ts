import {test,expect,type Page} from "@playwright/test";
import {readFile} from "node:fs/promises";
test.skip(!process.env.E2E_EDITORIAL_FIXTURE,"Requires the isolated editorial harness.");
test.setTimeout(120000);
test.use({actionTimeout:15000});
async function saved(page:Page){await expect(page.locator(".editorial-save-status")).toContainText("Enregistré");}
async function article(page:Page){
 page.on("dialog",dialog=>dialog.accept());await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();
 await page.goto("/publications/new");await page.getByLabel("Titre",{exact:true}).fill("Article de recette des versions");await page.getByRole("button",{name:"Créer le brouillon",exact:true}).click();await page.waitForURL(/\/publications\/[a-f0-9-]{36}$/);await saved(page);const id=page.url().split("/").at(-1)!;
 await page.getByLabel("Adresse — FR",{exact:true}).fill("article-versions-"+id);await page.getByLabel("Date de l’article",{exact:true}).fill("2026-10-30");await page.getByRole("button",{name:"Ajouter un bloc texte",exact:true}).click();await page.getByRole("textbox",{name:"Texte du bloc 1 — FR",exact:true}).fill("Le texte français enregistré.");await saved(page);return id;
}
test('adjusts editorial cover framing in the editor and displays it on desktop and mobile after publishing',async({page,context})=>{
 test.skip(!process.env.E2E_PUBLIC_URL,'Requires --frontend.');
 const fixture=JSON.parse(await readFile(process.env.E2E_EDITORIAL_FIXTURE+'/fixture.json','utf8'));
 const draftPath='/publications/'+fixture.previewArticleId;
 await page.goto('/auth/login?next='+encodeURIComponent(draftPath));
 await page.getByRole('button',{name:/continuer avec le compte de test/i}).click();
 await page.waitForURL('**'+draftPath);
 const controls=page.getByRole('group',{name:'Cadrage de la couverture'});
 const horizontal=controls.getByRole('slider',{name:'Position horizontale'});
 const vertical=controls.getByRole('slider',{name:'Position verticale'});
 await expect(horizontal).toHaveValue('50');
 await horizontal.press('Home');
 await vertical.press('End');
 await expect(controls.locator('figure img').first()).toHaveCSS('object-position','0% 100%');
 await saved(page);
 await page.reload();
 await expect(horizontal).toHaveValue('0');
 await expect(vertical).toHaveValue('100');

 const panel=page.getByRole('region',{name:'Publication et versions'});
 page.once('dialog',dialog=>dialog.accept());
 await panel.getByRole('button',{name:'Publier le brouillon',exact:true}).click();
 await expect(page.locator('[data-publication-notification]')).toContainText('Cette version est publique dans toutes les langues du site.');
 const publicPage=await context.newPage();
 await publicPage.goto(process.env.E2E_PUBLIC_URL+'/publications');
 const card=publicPage.getByRole('link',{name:'Étude éditoriale 1',exact:true});
 await expect(card.locator('img')).toHaveCSS('object-position','0% 100%');
 await publicPage.setViewportSize({width:390,height:844});
 await expect(card.locator('img')).toHaveCSS('object-position','0% 100%');
 await card.click();
 await expect(publicPage.locator('[data-editorial-document] header img').first()).toHaveCSS('object-position','0% 100%');

 await controls.getByRole('button',{name:'Recentrer la couverture'}).click();
 await expect(controls.locator('figure img').first()).toHaveCSS('object-position','50% 50%');
 await saved(page);
 await publicPage.reload();
 await expect(publicPage.locator('[data-editorial-document] header img').first()).toHaveCSS('object-position','0% 100%');
});
test("validates all languages, names and restores versions, publishes atomically and keeps a failed draft private",async({page})=>{
 const id=await article(page),panel=page.getByRole("region",{name:"Publication et versions"});
 await panel.getByRole("button",{name:"Vérifier avant publication",exact:true}).click();await expect(panel.locator(".editorial-validation-issues")).toContainText("EN");
 await page.getByRole("tab",{name:/^EN/}).click();await page.getByLabel("Titre — EN",{exact:true}).fill("Version acceptance article");await page.getByLabel("Adresse — EN",{exact:true}).fill("version-acceptance-"+id);await page.getByRole("textbox",{name:"Texte du bloc 1 — EN",exact:true}).fill("The saved English text.");await saved(page);
 await panel.getByLabel("Nom de la version à conserver").fill("Première composition");await panel.getByRole("button",{name:"Créer une version",exact:true}).click();await expect(panel).toContainText("Version nommée enregistrée.");
 await page.getByLabel("Titre — EN",{exact:true}).fill("Later private title");await saved(page);
 await panel.locator("summary").click();const version=panel.locator(".editorial-version-list li").filter({hasText:"Première composition"});await version.getByRole("button",{name:"Comparer",exact:true}).click();await expect(page.getByRole("dialog")).toContainText("Version acceptance article");await page.getByRole("dialog").getByRole("button",{name:"Fermer",exact:true}).click();
 const start=Date.now();await version.getByRole("button",{name:"Restaurer",exact:true}).click();await expect(page.getByLabel("Titre — EN",{exact:true})).toHaveValue("Version acceptance article");expect(Date.now()-start).toBeLessThan(120000);await expect(panel).toContainText("Récupération du brouillon");
 await panel.getByRole("button",{name:"Publier le brouillon",exact:true}).click();await expect(page.locator("[data-publication-notification]")).toContainText("Cette version est publique dans toutes les langues du site.");
 const published=await (await page.request.get("/api/editorial/articles/"+id)).json();expect(published.isPublished).toBe(true);const activation=published.publishedVersionId;
 const english=page.getByRole("textbox",{name:"Texte du bloc 1 — EN",exact:true});await english.click();await english.press("ControlOrMeta+A");await english.press("Backspace");await expect(page.locator(".editorial-save-status")).toContainText("Modifications");await saved(page);await panel.getByRole("button",{name:"Publier le brouillon",exact:true}).click();await expect(panel.locator(".editorial-validation-issues")).toBeVisible();const failed=await (await page.request.get("/api/editorial/articles/"+id)).json();expect(failed.publishedVersionId).toBe(activation);expect(failed.hasDraftChanges).toBe(true);
 await page.setViewportSize({width:375,height:812});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:process.env.E2E_EDITORIAL_FIXTURE+"/publication-mobile.png",fullPage:true});
});
test("opens an exact private preview using POST and refuses its copied URL without the session",async({page,context,browser})=>{
 test.skip(!process.env.E2E_PUBLIC_URL,"Requires --frontend.");await article(page);const fixture=JSON.parse(await readFile(process.env.E2E_EDITORIAL_FIXTURE+"/fixture.json","utf8"));await page.goto("/publications/"+fixture.previewArticleId);await saved(page);
 const popupPromise=context.waitForEvent("page");await page.getByRole("button",{name:"Prévisualiser le brouillon",exact:true}).click();const popup=await popupPromise;await popup.setViewportSize({width:1600,height:1000});await popup.waitForURL(process.env.E2E_PUBLIC_URL+"/preview",{waitUntil:"domcontentloaded"});await expect(popup.getByRole("heading",{name:"Aperçu du brouillon",exact:true})).toBeVisible();
 const frame=popup.frameLocator('iframe[title="Rendu du brouillon"]');await expect(frame.getByRole("heading",{name:"Étude éditoriale 1",exact:true})).toBeVisible();expect(popup.url()).not.toContain("code");const cover=frame.locator("article>header img");await expect.poll(()=>cover.evaluate(image=>(image as HTMLImageElement).complete&&(image as HTMLImageElement).naturalWidth>0)).toBe(true);
 await frame.getByRole("link",{name:"Découvrir l’œuvre",exact:true}).first().click();await expect(frame.getByRole("dialog")).toBeVisible();await frame.getByRole("button",{name:"Fermer la fiche de l’œuvre",exact:true}).click();await expect(frame.getByRole("dialog")).toHaveCount(0);await expect(frame.getByRole("link",{name:"Découvrir l’œuvre",exact:true}).first()).toBeFocused();
 const privatePath=await popup.locator("iframe").getAttribute("src");expect(privatePath).toMatch(/^\/preview\/editorial\/[a-f0-9-]{36}$/);
 const stranger=await browser.newContext();try{const fresh=await stranger.newPage();await fresh.goto(process.env.E2E_PUBLIC_URL+privatePath!);await expect(fresh.getByRole("heading",{name:"Aperçu indisponible ou expiré"})).toBeVisible();}finally{await stranger.close();}
 await popup.getByLabel("Largeur",{exact:true}).selectOption("375");await expect(popup.getByLabel("Largeur",{exact:true})).toHaveValue("375");await expect(popup.locator("iframe")).toHaveAttribute("style",/width: 375px/);await expect(popup.locator("iframe")).toHaveCSS("width","375px");await popup.getByRole("button",{name:"Fermer l’aperçu",exact:true}).click();await expect(popup.getByRole("heading",{name:"Aperçu fermé",exact:true})).toBeVisible();await popup.close();
});
test("programs a precise version, cancels it explicitly and rereads a lost publication response without retry",async({page})=>{
 test.skip(!process.env.E2E_PUBLIC_URL,"Requires --frontend fixture.");await article(page);const fixture=JSON.parse(await readFile(process.env.E2E_EDITORIAL_FIXTURE+"/fixture.json","utf8"));await page.goto("/publications/"+fixture.previewArticleId);await saved(page);
 const panel=page.getByRole("region",{name:"Publication et versions"});await panel.locator("summary").click();await panel.locator(".editorial-version-list li").filter({hasText:"Version de recette"}).getByRole("button",{name:"Programmer",exact:true}).click();
 const dialog=page.getByRole("dialog"),future=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(Date.now()+86400000)).replace(" ","T");await dialog.getByLabel("Début de publication",{exact:true}).fill(future);await dialog.getByRole("button",{name:"Confirmer la programmation",exact:true}).click();await expect(page.locator("[data-publication-notification]")).toContainText("Cette version est programmée.");
 const path="/api/editorial/articles/"+fixture.previewArticleId,before=await (await page.request.get(path)).json();expect(before.pendingSchedule.status).toBe("pending");
 await page.getByLabel("Titre — FR",{exact:true}).fill("Modification privée après programmation");await saved(page);expect((await (await page.request.get(path)).json()).pendingSchedule.versionId).toBe(before.pendingSchedule.versionId);
 await panel.getByRole("button",{name:"Annuler la programmation",exact:true}).click();await expect(panel).toContainText("Programmation annulée.");expect((await (await page.request.get(path)).json()).pendingSchedule).toBeNull();
 let writes=0;await page.route("**"+path+"/publish",async route=>{writes++;await route.fetch();await route.abort("failed");});await panel.getByRole("button",{name:"Publier le brouillon",exact:true}).click();await expect(panel.getByRole("button",{name:"Relire l’état enregistré",exact:true})).toBeVisible();expect(writes).toBe(1);await panel.getByRole("button",{name:"Relire l’état enregistré",exact:true}).click();await expect(panel).toContainText("L’état enregistré a été relu.");expect((await (await page.request.get(path)).json()).isPublished).toBe(true);expect(writes).toBe(1);
});
