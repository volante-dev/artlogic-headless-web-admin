import {test,expect} from '@playwright/test';
test('location edits persist, explicit confirmation can be revoked, old reader remains unchanged',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:/se connecter/i}).click();await page.getByRole('button',{name:/continuer avec le compte de test/i}).click();await page.goto('/presentation/footer');
 const section=page.locator('[id="footer.location"]');await expect(section.getByText('Repère enregistré et confirmé.')).toBeVisible();
 const original=await section.getByLabel('Rue et numéro').inputValue();
 await section.getByLabel('Rue et numéro').fill('27 rue Exemple');await expect(section.getByText(/Vérifiez la destination/)).toBeVisible();
 await section.getByRole('button',{name:'Confirmer le repère'}).click();await expect(section.getByText(/sera confirmé/)).toBeVisible();
 await section.getByLabel('Rue et numéro').fill(original);await expect(section.getByText(/Vérifiez la destination/)).toBeVisible();
 await section.getByRole('button',{name:'Confirmer le repère'}).click();
 await page.getByRole('button',{name:'Enregistrer le footer'}).click();await expect(page.getByText(/Footer enregistré/)).toBeVisible();await expect(section.getByText('Repère enregistré et confirmé.')).toBeVisible();
 const legacy=await page.request.get('/api/presentation/footer');expect(legacy.ok()).toBe(true);expect((await legacy.json()).footer).not.toHaveProperty('location');
 const current=await page.request.get('/api/presentation/footer',{headers:{'X-Footer-Location-Contract':'1'}});expect((await current.json()).footer.location.confirmedDestination).toMatch(/^[a-f0-9]{64}$/);
});

test('old and read-only APIs never permit editing the location',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:/se connecter/i}).click();await page.getByRole('button',{name:/continuer avec le compte de test/i}).click();
 await page.route('**/api/presentation/capabilities',async route=>{const response=await route.fetch();const data=await response.json();if(data.footer)delete data.footer.location;await route.fulfill({response,json:data});});await page.goto('/presentation/footer');const section=page.locator('[id="footer.location"]');await expect(section.getByText(/modification de la localisation n’est pas disponible/)).toBeVisible();await expect(section.getByLabel('Rue et numéro')).toBeDisabled();
 await page.unroute('**/api/presentation/capabilities');await page.route('**/api/presentation/capabilities',async route=>{const response=await route.fetch();const data=await response.json();if(data.footer?.location)data.footer.location.writable=false;await route.fulfill({response,json:data});});await page.reload();await expect(section.getByLabel('Rue et numéro')).toBeDisabled();
});
