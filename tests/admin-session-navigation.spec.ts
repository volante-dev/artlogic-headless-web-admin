import {test,expect,type Page,type APIRequestContext} from '@playwright/test';
const control=(request:APIRequestContext,mode:string)=>request.post(process.env.E2E_ADMIN_CONTROL_ORIGIN+'/__test/session',{data:{mode}});
async function login(page:Page){await page.goto('/');await page.getByRole('button',{name:/se connecter/i}).click();await page.getByRole('button',{name:/continuer avec le compte de test/i}).click();await page.goto('/');await expect(page.getByRole('heading',{name:'Choisir les œuvres visibles sur votre site'})).toBeVisible();}
test('does not render private editor content without a session',async({page})=>{
 await page.goto('/presentation/pages/home');await expect(page.getByRole('heading',{name:'Accéder à l’administration',exact:true})).toBeVisible();await expect(page.locator('.admin-sidebar')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Composer : Accueil',exact:true})).toHaveCount(0);await expect(page.getByRole('main')).toHaveCount(1);
});
for(const width of [1440,375])test('keeps the admin frame mounted during authorized navigation at '+width+'px',async({page,request})=>{
 await page.setViewportSize({width,height:1000});await login(page);
 const shell=await page.locator('.admin-shell').elementHandle();expect(shell).not.toBeNull();
 await control(request,'hold');const navigation=page.getByRole('main').getByRole('link',{name:'Apparence et pages',exact:true}).click();
 try{
  await expect.poll(async()=>Number((await(await control(request,'status')).json()).held)).toBeGreaterThan(0);
  expect(await shell!.evaluate(element=>element.isConnected)).toBe(true);
  await expect(page.getByText('Vérification de la session…',{exact:true})).toHaveCount(0);
  if(width===1440)await expect(page.getByRole('navigation',{name:'Navigation principale'}).first()).toBeVisible();else await expect(page.getByRole('button',{name:'Ouvrir le menu',exact:true})).toBeVisible();
  await page.screenshot({path:test.info().outputPath('navigation-pending.png'),fullPage:true});
 }finally{await control(request,'release');await navigation;}
 await expect(page.getByRole('heading',{name:'Apparence et pages',exact:true})).toBeVisible();expect(await shell!.evaluate(element=>element.isConnected)).toBe(true);await expect(page.getByRole('main')).toHaveCount(1);
});
test('checks the session on navigation and clears the frame when access is refused',async({page,request})=>{
 await login(page);await control(request,'deny');
 try{await page.getByRole('main').getByRole('link',{name:'Apparence et pages',exact:true}).click();await expect(page.getByRole('heading',{name:'Accéder à l’administration',exact:true})).toBeVisible();await expect(page.locator('.admin-sidebar')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Apparence et pages',exact:true})).toHaveCount(0);}finally{await control(request,'reset');}
});
test('clears the persistent frame after a real logout',async({page})=>{
 await login(page);await page.getByRole('button',{name:'Déconnexion',exact:true}).click();await expect(page.getByRole('heading',{name:'Accéder à l’administration',exact:true})).toBeVisible();await expect(page.locator('.admin-sidebar')).toHaveCount(0);await expect(page.getByRole('button',{name:/se connecter/i})).toBeVisible();
});
