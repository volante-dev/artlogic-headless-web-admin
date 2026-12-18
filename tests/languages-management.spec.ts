import {test,expect} from '@playwright/test';
import {languageFixture as fixture} from './languages-fixture';
test.describe('US1 private language management',()=>{
 test('adds a preparatory language, preserves rejected input and persists keyboard ordering',async({page,context})=>{
  const data=await fixture(context);await page.goto('/languages');await expect(page.getByRole('heading',{name:'Langues du site',exact:true})).toBeVisible();await expect(page.getByText('Langue principale',{exact:true})).toBeVisible();
  const locale=page.getByRole('textbox',{name:'Code de langue',exact:true}),label=page.getByRole('textbox',{name:'Nom affiché',exact:true});
  await locale.fill('api');await label.fill('Langue réservée');await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();await expect(page.locator('main').getByRole('alert').first()).toBeVisible();await expect(label).toHaveValue('Langue réservée');
  const code=test.info().project.name==='chromium'?'it':'pt-br',name=code==='it'?'Italiano':'Português brasileiro';
  await locale.fill(code);await label.fill(name);const start=Date.now();await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();await expect(page.locator(`[data-language="${code}"]`)).toContainText('En préparation');expect(Date.now()-start).toBeLessThan(120000);
  const up=page.getByRole('button',{name:'Monter '+name,exact:true});await up.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Enregistrer les libellés et l’ordre',exact:true}).click();await expect(page.getByRole('status').first()).toContainText('enregistré');
  const order=await page.locator('[data-language]').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-language')));await page.reload();await expect(page.locator('[data-language]')).toHaveCount(order.length);expect(await page.locator('[data-language]').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-language')))).toEqual(order);
  const policy=await page.request.get(data.siteOrigin+'/api/languages/policy');expect(policy.status()).toBe(200);expect((await policy.json()).locales.map((l:{code:string})=>l.code)).not.toContain(code);
  const edited=page.getByRole('textbox',{name:'Libellé ('+code+')',exact:true});await edited.fill(name+' à conserver');page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-language="'+code+'"]').getByRole('link',{name:'Traductions et bilan'}).click();await expect(page).toHaveURL(new RegExp('/languages$'));await expect(edited).toHaveValue(name+' à conserver');
  await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:test.info().outputPath('languages-list-dirty-desktop.png'),fullPage:true});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:test.info().outputPath('languages-list-dirty-mobile.png'),fullPage:true});await edited.fill(name);
 });
});
test.describe('US3 durable language publication feedback',()=>{
 test('activates a native translated corpus and confirms all five real local consumers before sixty seconds',async({page,context},testInfo)=>{
  test.setTimeout(100000);const data=await fixture(context);expect(data.consumerCount).toBe(5);expect(data.previewOrigin).toBeTruthy();const code=testInfo.project.name==='chromium'?'it':'de',label=code==='it'?'Italiano':'Deutsch';
  await page.goto('/languages');await page.getByRole('textbox',{name:'Code de langue',exact:true}).fill(code);await page.getByRole('textbox',{name:'Nom affiché',exact:true}).fill(label);await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();await expect(page.locator('[data-language="'+code+'"]')).toBeVisible();
  const policy=await (await page.request.get('/api/languages')).json(),language=policy.languages.find((value:{code:string})=>value.code===code),csrf={'X-CSRF-Token':data.session.csrfToken,Origin:data.adminOrigin};let cursor:string|undefined;
  // Contribute through the same private endpoints as the editor, with tiny synthetic text only.
  do{
   const response=await page.request.get('/api/languages/'+language.id+'/targets?'+new URLSearchParams({scope:'public',limit:'100',...(cursor?{cursor}:{})}));expect(response.status()).toBe(200);const targets=await response.json();
   for(const target of targets.items){
    expect(target.publicationMode).not.toBe('external_legal');const opened=await page.request.post('/api/languages/'+language.id+'/workspaces',{headers:{...csrf,'Idempotency-Key':crypto.randomUUID()},data:{targetId:target.targetId}});expect(opened.status()).toBe(201);const receipt=await opened.json(),url='/api/languages/workspaces/'+receipt.id,read=await page.request.get(url),workspace=await read.json();let etag=read.headers().etag!;
    const values=workspace.fields.filter((field:{value:unknown;referenceValue:unknown})=>(field.value===null||field.value==='')&&field.referenceValue!==null&&field.referenceValue!=='').map((field:{fieldId:string;referenceValue:unknown})=>({fieldId:field.fieldId,value:field.fieldId==='nav.news'?'Notizie '+code:field.referenceValue}));
    for(let offset=0;offset<values.length;offset+=64){const saved=await page.request.patch(url,{headers:{...csrf,'If-Match':etag},data:{values:values.slice(offset,offset+64)}});expect(saved.status(),JSON.stringify(await saved.json())).toBe(200);etag=saved.headers().etag!;}
    const approved=await page.request.post(url+'/approve',{headers:{...csrf,'If-Match':etag,'Idempotency-Key':crypto.randomUUID()},data:{}});expect(approved.status(),JSON.stringify(await approved.json())).toBe(200);
   }
   cursor=targets.nextCursor??undefined;
  }while(cursor);
  await page.goto('/languages/'+language.id);await page.getByRole('button',{name:'Lancer un nouveau contrôle',exact:true}).click();await expect(async()=>{const refresh=page.getByRole('button',{name:'Actualiser le contrôle',exact:true});if(await refresh.isVisible())await refresh.click();await expect(page.getByText('Contrôle terminé',{exact:false}).first()).toBeVisible();}).toPass({timeout:20000,intervals:[300,600]});
  await page.getByRole('checkbox',{name:'Je confirme l’activation publique de cette langue',exact:true}).check();const started=Date.now(),post=page.waitForResponse(response=>response.request().method()==='POST'&&new URL(response.url()).pathname==='/api/languages/'+language.id+'/transitions');await page.getByRole('button',{name:'Activer la langue',exact:true}).click();const committed=await post;expect(committed.status()).toBe(202);const operation=await committed.json();expect(operation.state).toBe('committed');
  await expect(page.getByRole('region',{name:'Publication de la langue'})).toContainText('Modification effective sur tous les services',{timeout:60000});const elapsed=Date.now()-started;expect(elapsed).toBeLessThan(60000);
  for(const origin of [data.siteOrigin,data.previewOrigin!]){const response=await page.request.get(origin+'/api/languages/policy');expect(response.status()).toBe(200);expect((await response.json()).locales.map((locale:{code:string})=>locale.code)).toContain(code);}
  const publicPage=await context.newPage();try{const response=await publicPage.goto(data.siteOrigin+'/'+code+'/artworks');expect(response?.status()).toBe(200);await expect(publicPage.locator('html')).toHaveAttribute('lang',code);await expect(publicPage.getByRole('main')).toHaveAttribute('data-header-state','ready');await expect(publicPage.getByRole('link',{name:'Notizie '+code,exact:true}).first()).toBeVisible();}finally{await publicPage.close();}
  await testInfo.attach('native-activation-proof',{body:JSON.stringify({consumers:5,elapsedMs:elapsed,committedRevision:operation.committedRevision,code}),contentType:'application/json'});
 });
 test('keeps its receipt after a lost response and reload, with no second publication command',async({page,context},testInfo)=>{
  await fixture(context);await page.goto('/languages');const saved=await (await page.request.get('/api/languages')).json(),language=saved.languages.find((value:{code:string})=>value.code==='en'),id=crypto.randomUUID(),checkId=crypto.randomUUID();let key='',posts=0,reads=0,allowEffective=false;
  const stamp=()=>new Date().toISOString(),operation=()=>({id,key,languageId:language.id,action:'publish_translations',state:allowEffective?'effective':'propagating',expectedRevision:saved.revision,committedRevision:'2',createdAt:stamp(),updatedAt:stamp(),deadlineAt:new Date(Date.now()+60000).toISOString(),reasons:[]});
  await page.route('**/api/languages/'+language.id+'/checks',route=>route.fulfill({json:{id:checkId,revision:'1',languageId:language.id,scope:'edition_update',state:'complete',policyRevision:saved.revision,sourceRevision:'1',counts:{expected:10,complete:10,missing:0,fallback:0,warnings:0},families:[],scannedTargets:3,totalTargets:3,digest:'a'.repeat(64),expiresAt:new Date(Date.now()+900000).toISOString(),updatedAt:stamp(),reasons:[]}}));
  await page.route('**/api/languages/'+language.id+'/transitions',async route=>{posts++;key=route.request().headers()['idempotency-key']!;expect(key).toMatch(/^[a-f0-9-]{36}$/);await new Promise(resolve=>setTimeout(resolve,200));await route.abort('failed');});
  await page.route('**/api/languages/operations/**',route=>{reads++;return route.fulfill({json:operation()});});
  await page.goto('/languages/'+language.id);await page.getByRole('button',{name:'Lancer un nouveau contrôle',exact:true}).click();await page.getByRole('checkbox',{name:'Je confirme la publication de ces traductions',exact:true}).check();const publish=page.getByRole('button',{name:'Publier les traductions approuvées',exact:true});await publish.click();await expect(publish).toBeDisabled();await expect(page.getByTestId('publication-result')).toContainText('Publication linguistique en cours');
  await expect(async()=>expect(reads).toBeGreaterThan(0)).toPass();expect(posts).toBe(1);await expect(page.getByRole('region',{name:'Publication de la langue'})).toContainText(key);allowEffective=true;await page.reload();await expect(page.getByRole('region',{name:'Publication de la langue'})).toContainText('Modification effective sur tous les services');expect(posts).toBe(1);
  await page.setViewportSize({width:1440,height:1000});await page.getByRole('region',{name:'Publication de la langue'}).scrollIntoViewIfNeeded();await page.screenshot({path:testInfo.outputPath('language-transition-desktop.png')});await page.setViewportSize({width:390,height:844});await page.getByRole('region',{name:'Publication de la langue'}).scrollIntoViewIfNeeded();expect(await page.locator('body').evaluate(element=>element.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath('language-transition-mobile.png')});
 });
});
test.describe('US2 private translation preparation',()=>{
 test('saves an exact source privately and presents every blocking diagnostic across pages',async({page,context},testInfo)=>{
  const data=await fixture(context),code=testInfo.project.name==='chromium'?'it':'pt-br',label=code==='it'?'Italiano':'Português brasileiro';
  await page.goto('/languages');await page.getByRole('textbox',{name:'Code de langue',exact:true}).fill(code);await page.getByRole('textbox',{name:'Nom affiché',exact:true}).fill(label);await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();
  const nativeCapabilities=await page.request.get('/api/editorial/capabilities');expect(nativeCapabilities.status()).toBe(200);expect((await nativeCapabilities.json()).preparingLocales.map((locale:{code:string})=>locale.code)).toContain(code);
  await page.locator('[data-language="'+code+'"]').getByRole('link',{name:'Traductions et bilan'}).click();await expect(page.getByRole('heading',{name:label,exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Famille de contenus'}).click();await page.getByRole('option',{name:'Interface du site',exact:true}).click();await page.getByRole('button',{name:'Traduire Textes d’interface',exact:true}).click();
  await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');const field=page.locator('[id="translation-nav.news"]');await field.fill('Notizie private');await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();await expect(page.getByRole('status')).toContainText('enregistrées en privé');
  await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:testInfo.outputPath('languages-workspace-desktop.png'),fullPage:true});await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:testInfo.outputPath('languages-workspace-mobile.png'),fullPage:true});
  expect(await page.locator('body').evaluate(element=>element.scrollWidth<=window.innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Approuver les traductions',exact:true}).click();await expect(page.getByRole('alert').first()).toContainText('Complétez');await expect(field).toHaveValue('Notizie private');
  await page.getByRole('button',{name:'Revenir aux sources',exact:true}).click();await page.getByRole('button',{name:'Traduire Textes d’interface',exact:true}).click();await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');await expect(field).toHaveValue('Notizie private');await page.getByRole('button',{name:'Revenir aux sources',exact:true}).click();
  await page.getByRole('button',{name:'Lancer un nouveau contrôle',exact:true}).click();await expect(page.getByRole('status')).toContainText(/Contrôle (en attente|en cours|terminé)/);
  await expect(async()=>{const refresh=page.getByRole('button',{name:'Actualiser le contrôle',exact:true});if(await refresh.isVisible())await refresh.click();await expect(page.getByRole('status')).toContainText('Contrôle terminé');}).toPass({timeout:30000,intervals:[500,1000]});
  await page.getByRole('combobox',{name:'Type de diagnostic'}).click();await page.getByRole('option',{name:'Manques obligatoires',exact:true}).click();await page.getByRole('button',{name:'Voir les diagnostics',exact:true}).click();await expect(page.getByRole('button',{name:'Diagnostics suivants',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Corriger cette traduction',exact:true}).first().click();await expect(page.getByRole('region',{name:'Espace de traduction privé'})).toBeVisible();await expect(page.getByRole('textbox',{name:'Rechercher un champ'})).not.toHaveValue('');
  const publicPolicy=await page.request.get(data.siteOrigin+'/api/languages/policy');expect((await publicPolicy.json()).locales.map((locale:{code:string})=>locale.code)).not.toContain(code);
 });
 test('uses native text controls across exact published sources while structure stays locked',async({page,context},testInfo)=>{
  test.setTimeout(120000);
  await fixture(context);const code=testInfo.project.name==='chromium'?'de':'es',label=code==='de'?'Deutsch':'Español';
  await page.goto('/languages');await page.getByRole('textbox',{name:'Code de langue',exact:true}).fill(code);await page.getByRole('textbox',{name:'Nom affiché',exact:true}).fill(label);await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();await expect(page.locator('[data-language="'+code+'"]')).toBeVisible();
  const policy=await (await page.request.get('/api/languages')).json(),language=policy.languages.find((item:{code:string})=>item.code===code);expect(language).toBeTruthy();
  for(const family of ['legal_site','presentation','artwork','team','editorial','taxonomy','form','commerce_product','delivery','link_in_bio']){
   const targets=await page.request.get('/api/languages/'+language.id+'/targets?family='+family+'&scope=public');expect(targets.status(),family).toBe(200);const source=(await targets.json()).items[0];expect(source,family).toBeTruthy();
   const opened=page.waitForResponse(response=>/\/api\/languages\/[a-f0-9-]{36}\/workspaces$/.test(new URL(response.url()).pathname)&&response.request().method()==='POST');
   await page.goto('/languages/'+language.id+'?targetId='+source.targetId+'&scope=public');const openedResponse=await opened;expect(openedResponse.status(),family).toBe(201);const receipt=await openedResponse.json(),workspace=await (await page.request.get('/api/languages/workspaces/'+receipt.id)).json();await expect(page.getByRole('region',{name:'Espace de traduction privé'})).toBeVisible();expect(workspace.source.sourceVersionId).toBe(source.sourceVersionId);
   const field=workspace.fields.find((item:{kind:string})=>item.kind==='plain');expect(field,family+' plain native field').toBeTruthy();await page.getByRole('textbox',{name:'Rechercher un champ'}).fill(field.fieldId);const control=page.locator('[id="translation-'+field.fieldId+'"]');await control.fill('Contribution privée '+family);await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();await expect(page.getByRole('status')).toContainText('enregistrées en privé');await expect(control).toHaveValue('Contribution privée '+family);
   expect(await page.getByRole('button',{name:/Ajouter une section|Ajouter un champ|Publier le produit|Créer une méthode/}).count()).toBe(0);expect(await page.getByRole('textbox',{name:'SKU',exact:true}).count()).toBe(0);
   if(family==='form'){await page.setViewportSize({width:390,height:844});expect(await page.locator('body').evaluate(element=>element.scrollWidth<=window.innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath('languages-native-form-workspace-mobile.png'),fullPage:true});}
  }
 });

});

test.describe('US6 explicit conflict resolution',()=>{
 test('opens the latest workspace when a translation changes after the opening receipt',async({page,context})=>{
  const data=await fixture(context);
  await page.goto('/languages');
  const policy=await (await page.request.get('/api/languages')).json();
  const french=policy.languages.find((language:{code:string})=>language.code==='fr');
  await page.locator('[data-language="fr"]').getByRole('link',{name:'Traductions et bilan'}).click();
  await page.getByRole('combobox',{name:'Famille de contenus'}).click();
  await page.getByRole('option',{name:'Interface du site',exact:true}).click();

  await page.route('**/api/languages/'+french.id+'/workspaces',async route=>{
   const response=await route.fetch();
   expect(response.status()).toBe(201);
   const receipt=await response.json();
   const update=await page.request.patch('/api/languages/workspaces/'+receipt.id,{headers:{Origin:data.adminOrigin,'X-CSRF-Token':data.session.csrfToken,'If-Match':response.headers().etag!},data:{values:[{fieldId:'nav.news',value:'Actualités modifiées'}]}});
   expect(update.status()).toBe(200);
   await route.fulfill({response});
  },{times:1});

  await page.getByRole('button',{name:'Traduire Textes d’interface',exact:true}).click();
  await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');
  await expect(page.locator('[id="translation-nav.news"]')).toHaveValue('Actualités modifiées');
 });
 test('opens and saves a workspace when the browser receives a weak or missing HTTP ETag',async({page,context})=>{
  await fixture(context);
  await page.goto('/languages');
  await page.locator('[data-language="fr"]').getByRole('link',{name:'Traductions et bilan'}).click();
  await page.getByRole('combobox',{name:'Famille de contenus'}).click();
  await page.getByRole('option',{name:'Interface du site',exact:true}).click();

  let workspaceReads=0;
  let openedVersion='';
  await page.route(/\/api\/languages\/workspaces\/[a-f0-9-]{36}$/,async route=>{
   if(route.request().method()!=='GET')return route.fallback();
   const response=await route.fetch();
   expect(response.status()).toBe(200);
   const headers=response.headers();
   if(workspaceReads++===0){
    openedVersion=headers.etag!;
    expect(openedVersion).toMatch(/^"language-workspace-/);
    headers.etag='W/'+openedVersion;
   }else{
    delete headers.etag;
   }
   await route.fulfill({response,headers});
  });

  await page.getByRole('button',{name:'Traduire Textes d’interface',exact:true}).click();
  await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');
  await page.locator('[id="translation-nav.news"]').fill('Actualités de la galerie '+test.info().project.name);
  const saved=page.waitForResponse(response=>response.request().method()==='PATCH'&&/\/api\/languages\/workspaces\/[a-f0-9-]{36}$/.test(response.url()));
  await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();
  const response=await saved;
  expect(response.request().headers()['if-match']).toBe(openedVersion);
  expect(response.status()).toBe(200);
  await expect(page.getByRole('status')).toContainText('Traductions enregistrées en privé');
  expect(workspaceReads).toBe(2);
 });
 test('keeps only authored labels after a concurrent metadata update and reads attributable history',async({page,context})=>{
  const data=await fixture(context);await page.goto('/languages');const read=await page.request.get('/api/languages'),policy=await read.json(),french=policy.languages.find((value:{code:string})=>value.code==='fr'),english=policy.languages.find((value:{code:string})=>value.code==='en'),local='Français local '+test.info().project.name,remote='English remote '+test.info().project.name;
  const field=page.getByRole('textbox',{name:'Libellé (fr)',exact:true});await field.fill(local);
  const concurrent=await page.request.patch('/api/languages',{headers:{Origin:data.adminOrigin,'X-CSRF-Token':data.session.csrfToken,'If-Match':read.headers().etag!},data:{labels:[{languageId:english.id,label:remote}]}});expect(concurrent.status()).toBe(200);
  await page.getByRole('button',{name:'Enregistrer les libellés et l’ordre',exact:true}).click();const comparison=page.getByRole('region',{name:'Comparaison des versions'});await expect(comparison).toBeVisible();await expect(comparison).toBeFocused();await expect(field).toHaveValue(local);
  await comparison.getByRole('button',{name:'Comparer avec la version enregistrée',exact:true}).click();await expect(comparison).toContainText(remote);await page.screenshot({path:test.info().outputPath('language-label-conflict-desktop.png'),fullPage:true});await comparison.getByRole('button',{name:'Conserver mes libellés sur cette version',exact:true}).click();await expect(field).toHaveValue(local);await expect(page.getByRole('textbox',{name:'Libellé (en)',exact:true})).toHaveValue(remote);
  await page.getByRole('button',{name:'Enregistrer les libellés et l’ordre',exact:true}).click();const saved=await (await page.request.get('/api/languages')).json();expect(saved.languages.find((value:{id:string})=>value.id===french.id).label).toBe(local);expect(saved.languages.find((value:{id:string})=>value.id===english.id).label).toBe(remote);
  await page.locator('[data-language="fr"]').getByRole('link',{name:'Traductions et bilan'}).click();const history=page.getByRole('region',{name:'Historique linguistique du site'});await history.getByRole('button',{name:'Afficher l’historique',exact:true}).click();await expect(history).toContainText('Libellés ou ordre modifiés');await expect(history.locator('time').first()).toBeVisible();await history.scrollIntoViewIfNeeded();await page.screenshot({path:test.info().outputPath('language-history-desktop.png')});
 });
 test('preserves a concurrent untouched translation when an author explicitly reapplies their own edit',async({page,context},testInfo)=>{
  const data=await fixture(context),code=testInfo.project.name==='chromium'?'it':'pt-br';await page.goto('/languages');await page.getByRole('textbox',{name:'Code de langue',exact:true}).fill(code);await page.getByRole('textbox',{name:'Nom affiché',exact:true}).fill(code);await page.getByRole('button',{name:'Ajouter la langue',exact:true}).click();await expect(page.locator('[data-language="'+code+'"]')).toBeVisible();await page.locator('[data-language="'+code+'"]').getByRole('link',{name:'Traductions et bilan'}).click();
  await page.getByRole('combobox',{name:'Famille de contenus'}).click();await page.getByRole('option',{name:'Interface du site',exact:true}).click();const opened=page.waitForResponse(response=>response.request().method()==='POST'&&/\/workspaces$/.test(new URL(response.url()).pathname));await page.getByRole('button',{name:'Traduire Textes d’interface',exact:true}).click();const receipt=await (await opened).json(),url='/api/languages/workspaces/'+receipt.id,read=await page.request.get(url);
  await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');const text=page.locator('[id="translation-nav.news"]');await text.fill('Traduction locale');
  const concurrent=await page.request.patch(url,{headers:{Origin:data.adminOrigin,'X-CSRF-Token':data.session.csrfToken,'If-Match':read.headers().etag!},data:{values:[{fieldId:'nav.contact',value:'Contact concurrent'}]}});expect(concurrent.status()).toBe(200);
  await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();const comparison=page.getByRole('region',{name:'Comparaison des versions'});await expect(comparison).toBeFocused();await expect(text).toHaveValue('Traduction locale');await comparison.getByRole('button',{name:'Comparer avec la version enregistrée',exact:true}).click();await expect(comparison).toContainText('Contact concurrent');await page.setViewportSize({width:390,height:844});await comparison.scrollIntoViewIfNeeded();await page.screenshot({path:testInfo.outputPath('language-workspace-conflict-mobile.png')});await comparison.getByRole('button',{name:'Conserver ma saisie sur cette version',exact:true}).click();await expect(text).toHaveValue('Traduction locale');await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();await expect(page.getByRole('status')).toContainText('Traductions enregistrées en privé');
  const workspace=await (await page.request.get(url)).json();expect(workspace.fields.find((field:{fieldId:string})=>field.fieldId==='nav.news').value).toBe('Traduction locale');expect(workspace.fields.find((field:{fieldId:string})=>field.fieldId==='nav.contact').value).toBe('Contact concurrent');
 });
});

test.describe('US4 retired language administration',()=>{
 test('shows explicit retirement consequences and sends one confirmed request',async({page,context})=>{
  await fixture(context);await page.goto('/languages');const policy=await (await page.request.get('/api/languages')).json(),english=policy.languages.find((value:{code:string})=>value.code==='en');let requests=0;
  await page.route('**/api/languages/'+english.id+'/transitions',route=>{requests++;expect(route.request().postDataJSON()).toEqual({action:'deactivate'});const at=new Date().toISOString();return route.fulfill({status:202,json:{id:crypto.randomUUID(),key:route.request().headers()['idempotency-key'],languageId:english.id,action:'deactivate',state:'failed',expectedRevision:policy.revision,committedRevision:null,createdAt:at,updatedAt:at,deadlineAt:new Date(Date.now()+60000).toISOString(),reasons:[{code:'synthetic_refusal',message:'Retrait non publié pour cette démonstration.'}]}});});
  await page.goto('/languages/'+english.id);await page.getByRole('button',{name:'Désactiver cette langue',exact:true}).click();const region=page.getByRole('region',{name:'Publication de la langue'});await expect(region).toContainText('Ses textes seront conservés');const button=region.getByRole('button',{name:'Désactiver la langue',exact:true});await expect(button).toBeDisabled();await region.getByRole('checkbox',{name:'Je confirme le retrait public de cette langue',exact:true}).check();await button.click();await expect(region).toContainText('Retrait non publié pour cette démonstration.');expect(requests).toBe(1);
 });
});

test.describe('US5 explicit active correction publication',()=>{
 test('approves privately, checks exactly one workspace, then explicitly applies its edition',async({page,context},testInfo)=>{
  test.setTimeout(120000);const data=await fixture(context);await page.goto('/languages');const policy=await (await page.request.get('/api/languages')).json(),english=policy.languages.find((value:{code:string})=>value.code==='en'),target=(await (await page.request.get('/api/languages/'+english.id+'/targets?family=interface&scope=public')).json()).items[0],before=await (await page.request.get(data.siteOrigin+'/api/site-locale?locale=en&pageKey=home')).json(),value='Targeted public correction '+testInfo.project.name;
  const opened=page.waitForResponse(response=>response.request().method()==='POST'&&/\/workspaces$/.test(new URL(response.url()).pathname));await page.goto('/languages/'+english.id+'?targetId='+target.targetId+'&scope=public');const workspace=(await (await opened).json()).id;await page.getByRole('textbox',{name:'Rechercher un champ'}).fill('nav.news');await page.locator('[id="translation-nav.news"]').fill(value);await page.getByRole('button',{name:'Enregistrer en privé',exact:true}).click();await expect(page.getByRole('status')).toContainText('enregistrées en privé');await page.getByRole('button',{name:'Approuver les traductions',exact:true}).click();const apply=page.getByRole('button',{name:'Contrôler cette correction publique',exact:true});await expect(apply).toBeVisible();expect((await (await page.request.get(data.siteOrigin+'/api/site-locale?locale=en&pageKey=home')).json()).messages['nav.news']).toBe(before.messages['nav.news']);
  const checking=page.waitForResponse(response=>response.request().method()==='POST'&&response.url().endsWith('/'+english.id+'/checks'));await apply.click();const response=await checking,check=await response.json();expect(response.request().postDataJSON()).toEqual({scope:'edition_update',workspaceIds:[workspace]});await expect(async()=>{const result=await page.request.get('/api/languages/checks/'+check.id);expect((await result.json()).state).toBe('complete');}).toPass({timeout:30000,intervals:[300,700]});if(await page.getByRole('button',{name:'Actualiser le contrôle',exact:true}).count())await page.getByRole('button',{name:'Actualiser le contrôle',exact:true}).click();await expect(page.getByText('Contrôle terminé',{exact:false}).first()).toBeVisible();
  await page.getByRole('checkbox',{name:'Je confirme la publication de ces traductions',exact:true}).check();await page.getByRole('button',{name:'Publier les traductions approuvées',exact:true}).click();await expect(page.getByRole('region',{name:'Publication de la langue'})).toContainText('Modification effective sur tous les services',{timeout:65000});expect((await (await page.request.get(data.siteOrigin+'/api/site-locale?locale=en&pageKey=home')).json()).messages['nav.news']).toBe(value);
 });
});
