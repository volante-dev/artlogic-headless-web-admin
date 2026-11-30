import {test,expect,type Page} from '@playwright/test';
async function login(page:Page){await page.goto('/');await page.getByRole('button',{name:/se connecter/i}).click();await page.getByRole('button',{name:/continuer avec le compte de test/i}).click();}
test('opens the editor with one core load and never requests publication history',async({page})=>{
 await login(page);const counts={draft:0,capabilities:0,history:0,pages:0};
 page.on('request',request=>{const path=new URL(request.url()).pathname;if(path==='/api/presentation')counts.draft++;if(path==='/api/presentation/capabilities')counts.capabilities++;if(path==='/api/presentation/publications')counts.history++;if(path==='/api/presentation/pages/home')counts.pages++;});
 await page.route('**/api/presentation/publications',route=>route.abort());
 await page.goto('/presentation/pages/home');await expect(page.getByRole('heading',{name:'Composer : Accueil',exact:true})).toBeVisible();await expect(page.getByRole('combobox',{name:'Langue d’édition',exact:true})).toBeVisible();
 expect(counts).toEqual({draft:1,capabilities:1,history:0,pages:1});
});
test('keeps publication controls available while history loads or fails and allows retry',async({page})=>{
 await login(page);await page.setViewportSize({width:1440,height:1000});let finish!:()=>void;const gate=new Promise<void>(resolve=>{finish=resolve;});let attempts=0;
 await page.route('**/api/presentation/publications',async route=>{attempts++;if(attempts===1){await gate;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'dependency_unavailable'}})});}else await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({items:[]})});});
 try{await page.goto('/presentation');await expect(page.getByRole('button',{name:'Vérifier le brouillon',exact:true})).toBeEnabled();await expect(page.getByRole('status').filter({hasText:'Chargement de l’historique…'})).toBeVisible();finish();
  await expect(page.getByRole('alert').filter({hasText:'Historique :'})).toBeVisible();await expect(page.getByRole('button',{name:'Vérifier le brouillon',exact:true})).toBeEnabled();await page.screenshot({path:test.info().outputPath('history-error-desktop.png'),fullPage:true});await page.setViewportSize({width:375,height:812});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:test.info().outputPath('history-error-mobile.png'),fullPage:true});await page.getByRole('button',{name:'Réessayer',exact:true}).click();await expect(page.getByText('Aucune publication. Prévisualisez le brouillon, puis publiez votre première version.')).toBeVisible();expect(attempts).toBe(2);
 }finally{finish();}
});
test('rereads a mismatched revision before showing the page editor',async({page})=>{
 await login(page);let pages=0,drafts=0;
 page.on('request',r=>{if(new URL(r.url()).pathname==='/api/presentation')drafts++;});
 await page.route('**/api/presentation/pages/home',async route=>{pages++;const response=await route.fetch();if(pages!==1){await route.fulfill({response});return;}const headers=response.headers(),tag=headers['x-resource-version']??headers.etag;const altered=tag.replace(/presentation-([0-9]+)-/,(_,revision)=>'presentation-'+(BigInt(revision)+BigInt(1))+'-');await route.fulfill({response,headers:{...headers,etag:altered,'x-resource-version':altered}});});
 await page.goto('/presentation/pages/home');await expect(page.getByRole('heading',{name:'Composer : Accueil',exact:true})).toBeVisible();expect(pages).toBe(2);expect(drafts).toBe(2);
});
test('still loads language management with its admission capabilities',async({page})=>{
 await login(page);await page.goto('/languages');await expect(page.getByRole('heading',{name:'Langues du site',exact:true})).toBeVisible();await expect(page.getByRole('textbox',{name:'Libellé (fr)',exact:true})).toHaveValue('Français');await expect(page.getByRole('button',{name:'Enregistrer les libellés et l’ordre',exact:true})).toBeDisabled();
});
