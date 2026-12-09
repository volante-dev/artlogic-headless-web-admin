import {test,expect,type APIResponse} from "@playwright/test";
import {readFileSync} from "node:fs";
test("catalogue grid reorders, keeps pages on mode change and publishes from reserve",async({page},info)=>{
 test.setTimeout(120000);
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true});await expect(grid).toBeVisible();await expect(grid.locator("li")).toHaveCount(20);
 await page.getByRole("button",{name:"Charger les œuvres publiées suivantes"}).click();await expect(grid.locator("li")).toHaveCount(40);
 const mode=page.getByRole("switch",{name:/Activer la disposition masonry/});const prior=await mode.isChecked();await mode.click();await expect(grid).toHaveAttribute("data-layout",prior?"grid":"masonry");await expect(grid.locator("li")).toHaveCount(40);
 if(info.project.name==="chromium")await page.screenshot({path:".runtime/catalog-grid-masonry-1440.png",fullPage:false});
 await mode.click();await expect(grid).toHaveAttribute("data-layout",prior?"masonry":"grid");await expect(grid.locator("li")).toHaveCount(40);
 const id=await grid.locator("li").nth(4).getAttribute("data-artwork-id");await grid.locator("li").nth(4).getByRole("button",{name:"Placer…",exact:true}).click();const dialog=page.getByRole("dialog");await dialog.getByLabel("Début",{exact:true}).check();await dialog.getByRole("button",{name:"Déplacer",exact:true}).click();await expect(dialog).toBeHidden();await expect(grid.locator("li").first()).toHaveAttribute("data-artwork-id",id!);await expect(grid.locator("li")).toHaveCount(40);
 const reserve=page.getByRole("list",{name:"Œuvres non publiées",exact:true}),first=reserve.locator("li").filter({has:page.getByRole("button",{name:"Publier",exact:true})}).first();const publishId=await first.getAttribute("data-artwork-id");await first.getByRole("button",{name:"Publier",exact:true}).click();await expect(page.locator('[role="status"]')).toContainText(["Œuvre publiée"]);const response=await page.request.get("/api/artwork-catalog/workspace?collection=reserve&limit=100");expect((await response.json()).reserve.items.some((a:{id:string})=>a.id===publishId)).toBe(false);
 if(info.project.name==="chromium"){for(const width of [1440,375]){await page.setViewportSize({width,height:1000});await expect(page.locator("body")).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.screenshot({path:`.runtime/catalog-grid-${width}.png`,fullPage:false});}}
});

test("pointer drop publishes at the chosen anchor and samples rendered frames",async({page},info)=>{
 test.setTimeout(120000);await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true}),reserve=page.getByRole("list",{name:"Œuvres non publiées",exact:true});await expect(grid).toBeVisible();const row=reserve.locator("li").filter({has:page.getByRole("button",{name:"Publier",exact:true})}).first(),id=await row.getAttribute("data-artwork-id"),handle=row.getByRole("button",{name:/^Déplacer pour publier /});
 await handle.scrollIntoViewIfNeeded();const start=(await handle.boundingBox())!,target=(await grid.locator("li").first().boundingBox())!;
 await page.evaluate(()=>{const w=window as unknown as {catalogFrames:number[];catalogSampling:boolean};w.catalogFrames=[];w.catalogSampling=true;const tick=(time:number)=>{w.catalogFrames.push(time);if(w.catalogSampling)requestAnimationFrame(tick);};requestAnimationFrame(tick);});
 await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();await page.mouse.move(target.x+8,target.y+30,{steps:12});await page.waitForTimeout(250);await page.mouse.up();await page.evaluate(()=>{(window as unknown as {catalogSampling:boolean}).catalogSampling=false;});
 await expect(grid.locator("li").first()).toHaveAttribute("data-artwork-id",id!);const frames=await page.evaluate(()=>(window as unknown as {catalogFrames:number[]}).catalogFrames),intervals=frames.slice(1).map((t,i)=>t-frames[i]!).sort((a,b)=>a-b);console.log("catalog drag frame intervals",JSON.stringify({browser:info.project.name,samples:intervals.length,medianMs:intervals[Math.floor(intervals.length*.5)],p95Ms:intervals[Math.floor(intervals.length*.95)]}));
});

test("filtered publication appends globally and a withdrawn work cannot be published",async({page})=>{
 const site=JSON.parse(readFileSync(process.env.E2E_GALLERY_FIXTURE!,"utf8")).sites[0];
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks?availability=withdrawn");
 const reserve=page.getByRole("list",{name:"Œuvres non publiées",exact:true});const withdrawn=page.getByRole("list",{name:"Œuvres retirées d’Artlogic",exact:true});await expect(withdrawn).toBeVisible();await expect(withdrawn.getByRole("button",{name:"Publier",exact:true})).toHaveCount(0);await expect(reserve).toHaveCount(0);
 const publicIds=async()=>{const ids:string[]=[];let cursor:string|null=null;do{const result:APIResponse=await page.request.get(site.apiOrigin+"/v1/public/artworks?limit=100"+(cursor?"&cursor="+encodeURIComponent(cursor):""));expect(result.status()).toBe(200);const body:{items:{id:string}[];nextCursor:string|null}=await result.json();ids.push(...body.items.map((a:{id:string})=>a.id));cursor=body.nextCursor;}while(cursor);return ids;};
 const original=await publicIds();
 await page.goto("/artworks?publication=hidden");const row=reserve.locator("li").filter({has:page.getByRole("button",{name:"Publier",exact:true})}).first(),id=await row.getAttribute("data-artwork-id");
 await row.getByRole("button",{name:"Publier",exact:true}).click();await expect(page.getByRole("status")).toContainText(["Œuvre publiée"]);
 const current=await publicIds();expect(current).toEqual([...original,id]);
});

test("published works shift during the drag, cancel without writing and hold the new slot until confirmation",async({page},info)=>{
 test.setTimeout(120000);
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true});
 await expect(grid.locator("li")).toHaveCount(20);
 const mode=page.getByRole("switch",{name:/Activer la disposition masonry/});
 if(await mode.isChecked()){await mode.click();await expect(grid).toHaveAttribute("data-layout","grid");}
 const ordered=()=>grid.locator("li").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("data-artwork-id")));
 const old=await ordered(),expected=[old[1],old[0],...old.slice(2)];
 const begin=async(order=expected)=>{
  const first=grid.locator("li").first(),second=grid.locator("li").nth(1);
  await first.scrollIntoViewIfNeeded();
  const handle=(await first.getByRole("button",{name:/^Déplacer /}).boundingBox())!,slot=(await second.boundingBox())!;
  await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
  await page.mouse.down();
  await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2,{steps:10});
  await expect.poll(ordered).toEqual(order);
  await expect(grid.locator("li").nth(1)).toHaveAttribute("data-drag-source","true");
 };
 let writes=0,release:()=>void=()=>{};
 const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/api/artwork-catalog/placements/*",async route=>{writes++;await held;await route.continue();});
 try{
  await begin();expect(writes).toBe(0);if(info.project.name==="chromium")await page.screenshot({path:".runtime/catalog-grid-drag-preview.png",animations:"disabled"});await page.keyboard.press("Escape");await page.mouse.up();await expect.poll(ordered).toEqual(old);expect(writes).toBe(0);
  await expect(grid.locator('[data-drag-source="true"]')).toHaveCount(0);
  await begin();expect(writes).toBe(0);await page.mouse.up();
  await expect.poll(()=>writes).toBe(1);await expect.poll(ordered).toEqual(expected);
  release();await expect(page.getByRole("status").filter({hasText:"Position enregistrée."})).toBeVisible();
  await expect.poll(ordered).toEqual(expected);
  await expect(grid.locator('[data-drag-source="true"]')).toHaveCount(0);
  await page.route("**/api/artwork-catalog/placements/*",route=>route.fulfill({status:412,json:{error:{code:"revision_conflict"}}}),{times:1});
  await begin(old);await page.mouse.up();await expect(page.getByRole("status").filter({hasText:/Le catalogue a changé/})).toBeVisible();
  await expect.poll(ordered).toEqual(expected);
 }finally{release();}
});

test("masonry can be rearranged directly from a thumbnail and reduced motion retains the same slots",async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:1600,height:1200});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true});
 await expect(grid.locator("li")).toHaveCount(20);
 const mode=page.getByRole("switch",{name:/Activer la disposition masonry/});
 if(!await mode.isChecked())await mode.click();
 await expect(grid).toHaveAttribute("data-layout","masonry");
 const ordered=()=>grid.locator("li").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("data-artwork-id")));
 const old=await ordered(),small=grid.locator('li[data-large="false"]');
 const first=small.first(),second=small.nth(1),id=(await first.getAttribute("data-artwork-id"))!,target=(await second.getAttribute("data-artwork-id"))!;
 const expected=[...old],from=expected.indexOf(id),to=expected.indexOf(target);expected.splice(from,1);expected.splice(to,0,id);
 await first.scrollIntoViewIfNeeded();
 await page.evaluate(({id,target})=>{
  const image=document.querySelector(`[data-placement-id="${id}"] [data-draggable="true"]`)!.getBoundingClientRect(),slot=document.querySelector(`[data-placement-id="${target}"]`)!.getBoundingClientRect();
  window.scrollBy(0,(image.top+image.height/2+slot.top+slot.height/2)/2-innerHeight/2);
 },{id,target});
 const image=(await first.locator("[data-draggable=true]").boundingBox())!,slot=(await second.boundingBox())!;
 expect(slot.y+slot.height/2).toBeGreaterThan(0);expect(slot.y+slot.height/2).toBeLessThan(1200);
 await page.mouse.move(image.x+image.width/2,image.y+image.height/2);await page.mouse.down();
 await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2);
 await expect.poll(ordered).toEqual(expected);
 await expect(grid.locator(`[data-artwork-id="${id}"]`)).toHaveAttribute("data-drag-source","true");
 await page.keyboard.press("Escape");await page.mouse.up();await expect.poll(ordered).toEqual(old);
 await expect(grid.locator('[data-drag-source="true"]')).toHaveCount(0);
});

test("successive drags remain interactive while writes use sequential ETags and one final refresh",async({page})=>{
 test.setTimeout(120000);
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true});
 await expect(grid.locator("li")).toHaveCount(20);
 const mode=page.getByRole("switch",{name:/Activer la disposition masonry/});
 if(await mode.isChecked()){await mode.click();await expect(grid).toHaveAttribute("data-layout","grid");}
 const ordered=()=>grid.locator("li").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("data-artwork-id")));
 const old=await ordered(),swapped=[old[1],old[0],...old.slice(2)];
 const moveFirst=async(expected:(string|null)[],targetIndex=1)=>{
  const source=grid.locator("li").first(),target=grid.locator("li").nth(targetIndex),handle=source.getByRole("button",{name:/^Déplacer /});
  await expect(handle).toBeEnabled();await source.scrollIntoViewIfNeeded();
  const start=(await handle.boundingBox())!,slot=(await target.boundingBox())!;
  await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();
  await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2,{steps:10});await expect.poll(ordered).toEqual(expected);
  await page.mouse.up();await expect.poll(ordered).toEqual(expected);
 };
 const releases:Array<()=>void>=[],gates=Array.from({length:7},()=>new Promise<void>(resolve=>releases.push(resolve)));
 const sent:{id:string;etag:string}[]=[],confirmedTags:string[]=[];let reads=0,failAt=-1;
 page.on("request",request=>{if(request.method()==="GET"&&new URL(request.url()).pathname==="/api/artwork-catalog/workspace")reads++;});
 await page.route("**/api/artwork-catalog/placements/*",async route=>{
  const i=sent.length,req=route.request();sent.push({id:new URL(req.url()).pathname.split("/").at(-1)!,etag:req.headers()["if-match"]!});
  await gates[i];
  if(i===failAt){await route.fulfill({status:412,json:{error:{code:"precondition_failed"}}});return;}
  const response=await route.fetch();expect(response.ok()).toBeTruthy();
  const headers=response.headers();confirmedTags.push(headers["x-resource-version"]??headers.etag!);
  await route.fulfill({response});
 });
 try{
  await moveFirst(swapped);await expect.poll(()=>sent.length).toBe(1);
  await moveFirst(old);await moveFirst(swapped);
  expect(sent).toHaveLength(1);expect(reads).toBe(0);
  await expect(page.getByRole("status").filter({hasText:"3 déplacements à enregistrer."})).toBeVisible();
  releases[0]!();await expect.poll(()=>sent.length).toBe(2);expect(sent[1]!.etag).toBe(confirmedTags[0]);
  releases[1]!();await expect.poll(()=>sent.length).toBe(3);expect(sent[2]!.etag).toBe(confirmedTags[1]);
  expect(sent.map(r=>r.id)).toEqual([old[0],old[1],old[0]]);
  expect(reads).toBe(0);releases[2]!();
  await expect(page.getByRole("status").filter({hasText:"Position enregistrée."})).toBeVisible();expect(reads).toBe(1);await expect.poll(ordered).toEqual(swapped);

  // A failed second write must preserve the first acknowledged move, drop the
  // third intention and stop without replaying either of them.
  failAt=4;await moveFirst(old);await expect.poll(()=>sent.length).toBe(4);
  await moveFirst(swapped);await moveFirst([old[0],old[2],old[1],...old.slice(3)],2);
  releases[3]!();await expect.poll(()=>sent.length).toBe(5);expect(sent[4]!.etag).toBe(confirmedTags[3]);
  releases[4]!();await expect(page.getByRole("status").filter({hasText:/déplacements suivants non confirmés/})).toBeVisible();
  expect(sent).toHaveLength(5);await expect.poll(ordered).toEqual(old);
  await expect(grid.locator("li").first().getByRole("button",{name:/^Déplacer /})).toBeDisabled();
  await page.getByRole("button",{name:"Relire le catalogue",exact:true}).click();await expect(page.getByRole("status").filter({hasText:/Catalogue relu/})).toBeVisible();
  await expect.poll(ordered).toEqual(old);
 }finally{for(const release of releases)release();}
});

test("a slow reconciliation read does not delay the next drag or write",async({page})=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks");
 const grid=page.getByRole("list",{name:"Œuvres publiées",exact:true});await expect(grid.locator("li")).toHaveCount(20);
 const mode=page.getByRole("switch",{name:/Activer la disposition masonry/});if(await mode.isChecked()){await mode.click();await expect(grid).toHaveAttribute("data-layout","grid");}
 const ordered=()=>grid.locator("li").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-artwork-id")));
 const old=await ordered(),swapped=[old[1],old[0],...old.slice(2)];
 const dragFirst=async(expected:(string|null)[])=>{
  const first=grid.locator("li").first(),handle=first.getByRole("button",{name:/^Déplacer /});
  await expect(handle).toBeEnabled();await first.scrollIntoViewIfNeeded();
  const from=(await handle.boundingBox())!,to=(await grid.locator("li").nth(1).boundingBox())!;
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:10});await expect.poll(ordered).toEqual(expected);await page.mouse.up();
 };
 let reads=0,writes=0,release:()=>void=()=>{};const hold=new Promise<void>(resolve=>{release=resolve;});
 page.on("request",r=>{if(r.method()==="PUT"&&r.url().includes("/api/artwork-catalog/placements/"))writes++;});
 await page.route(url=>url.pathname==="/api/artwork-catalog/workspace",async route=>{reads++;if(reads===1){await hold;await route.continue().catch(()=>{});}else await route.continue();});
 try{
  await dragFirst(swapped);await expect.poll(()=>reads).toBe(1);expect(writes).toBe(1);
  await dragFirst(old);await expect.poll(()=>writes).toBe(2);
  await expect(page.getByRole("status").filter({hasText:"Position enregistrée."})).toBeVisible();await expect.poll(ordered).toEqual(old);expect(reads).toBe(2);
 }finally{release();}
});

test("rapid publication clicks are queued without blocking other works or reloading between writes",async({page})=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();await page.goto("/artworks?publication=hidden");
 const reserve=page.getByRole("list",{name:"Œuvres non publiées",exact:true});
 const titles=reserve.getByRole("button",{name:"Publier",exact:true});
 const enabled=reserve.locator('button:not([disabled])').and(titles);
 await expect.poll(()=>enabled.count()).toBeGreaterThanOrEqual(3);
 const ids=(await enabled.evaluateAll(nodes=>nodes.map(n=>n.closest("[data-artwork-id]")?.getAttribute("data-artwork-id")))).slice(0,3);
 expect(ids).toHaveLength(3);
 const release:(()=>void)[]=[],gates=Array.from({length:6},()=>new Promise<void>(r=>release.push(r))),sent:{id:string;etag:string}[]=[],confirmed:string[]=[];let reads=0;
 page.on("request",r=>{if(r.method()==="GET"&&new URL(r.url()).pathname==="/api/artwork-catalog/workspace")reads++;});
 await page.route("**/api/artwork-catalog/placements/*",async route=>{
  const i=sent.length,r=route.request();sent.push({id:new URL(r.url()).pathname.split("/").at(-1)!,etag:r.headers()["if-match"]!});
  expect(r.postDataJSON().action).toBe("publish");await gates[i];
  if(i===4){await route.fulfill({status:412,json:{error:{code:"precondition_failed"}}});return;}
  const response=await route.fetch();expect(response.ok()).toBeTruthy();confirmed.push(response.headers()["x-resource-version"]??response.headers().etag!);await route.fulfill({response});
 });
 try{
  for(const id of ids){const button=reserve.locator('[data-artwork-id="'+id+'"]').getByRole("button",{name:"Publier",exact:true});await expect(button).toBeEnabled();await button.click();await expect(reserve.locator('[data-artwork-id="'+id+'"]')).toHaveCount(0);}
  await expect.poll(()=>sent.length).toBe(1);expect(reads).toBe(0);
  await expect(page.getByRole("status").filter({hasText:"3 publications à enregistrer."})).toBeVisible();
  for(let i=0;i<3;i++){release[i]!();if(i<2){await expect.poll(()=>sent.length).toBe(i+2);expect(sent[i+1]!.etag).toBe(confirmed[i]);}}
  await expect(page.getByRole("status").filter({hasText:"3 œuvres publiées."})).toBeVisible();expect(reads).toBe(1);expect(sent.map(x=>x.id)).toEqual(ids);
  // An interrupted batch retains actual successes and makes the remaining works available for retry.
  const next=(await enabled.evaluateAll(nodes=>nodes.map(n=>n.closest("[data-artwork-id]")?.getAttribute("data-artwork-id")))).slice(0,3);expect(next).toHaveLength(3);
  for(const id of next){await reserve.locator('[data-artwork-id="'+id+'"]').getByRole("button",{name:"Publier",exact:true}).click();await expect(reserve.locator('[data-artwork-id="'+id+'"]')).toHaveCount(0);}
  await expect.poll(()=>sent.length).toBe(4);release[3]!();await expect.poll(()=>sent.length).toBe(5);release[4]!();
  await expect(page.getByRole("status").filter({hasText:/opérations suivantes non confirmées/})).toBeVisible();expect(sent).toHaveLength(5);
  await expect(reserve.locator('[data-artwork-id="'+next[0]+'"]')).toHaveCount(0);
  for(const id of next.slice(1))await expect(reserve.locator('[data-artwork-id="'+id+'"]')).toBeVisible();
 }finally{for(const r of release)r();}
});


test("withdrawn artworks are grouped separately across pagination while available works remain orderable",async({page},info)=>{
 test.setTimeout(120000);
 await page.goto("/");await page.getByRole("button",{name:/se connecter/i}).click();await page.getByRole("button",{name:/continuer avec le compte de test/i}).click();
 const response=await page.request.get("/api/artwork-catalog/workspace?collection=reserve&availability=withdrawn&limit=100");expect(response.ok()).toBeTruthy();
 const data=await response.json(),ids=data.reserve.items.map((a:{id:string})=>a.id);expect(ids.length).toBeGreaterThan(1);
 await page.goto("/artworks?limit=1");
 const views=page.getByRole("navigation",{name:"Vues du catalogue"}),retired=views.getByRole("link",{name:`Retirées d’Artlogic (${data.reserve.total})`,exact:true});
 await expect(views.getByRole("link",{name:"Catalogue disponible"})).toHaveAttribute("aria-current","page");
 const reserve=page.getByRole("list",{name:"Œuvres non publiées",exact:true});await expect(reserve.getByRole("button",{name:"Publier",exact:true}).first()).toBeEnabled();
 for(const id of ids)await expect(reserve.locator(`[data-artwork-id="${id}"]`)).toHaveCount(0);
 await expect(page.getByRole("list",{name:"Œuvres publiées",exact:true}).getByRole("button",{name:/^Déplacer /}).first()).toBeEnabled();
 await retired.click();await expect(page).toHaveURL(/availability=withdrawn/);await expect(retired).toHaveAttribute("aria-current","page");
 const list=page.getByRole("list",{name:"Œuvres retirées d’Artlogic",exact:true});await expect(list.locator("li")).toHaveCount(1);await expect(reserve).toHaveCount(0);
 const more=page.getByRole("button",{name:"Charger les œuvres retirées suivantes",exact:true});
 for(let n=2;n<=ids.length;n++){await more.click();await expect(list.locator("li")).toHaveCount(n);}
 await expect(more).toHaveCount(0);expect(await list.locator("li").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-artwork-id")))).toEqual(ids);
 await expect(list.getByRole("button")).toHaveCount(0);await expect(list.getByRole("link")).toHaveCount(ids.length);
 await expect(list.getByRole("link").first()).toHaveAttribute("href","/artworks/"+ids[0]);
 if(info.project.name==="chromium"){for(const width of [1440,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath(`withdrawn-${width}.png`)});}await page.setViewportSize({width:1440,height:900});}
 await page.getByRole("searchbox",{name:"Rechercher par titre ou artiste"}).fill("aucun-titre-de-recette-correspondant");await page.getByRole("button",{name:"Rechercher",exact:true}).click();await expect(page).toHaveURL(/availability=withdrawn/);await expect(page.getByText("Aucune œuvre retirée ne correspond à cette vue.")).toBeVisible();
 await page.getByRole("link",{name:"Réinitialiser"}).click();await expect(list.locator("li")).toHaveCount(ids.length);
 await views.getByRole("link",{name:"Catalogue disponible"}).click();await expect(reserve.getByRole("button",{name:"Publier",exact:true}).first()).toBeEnabled();
});
