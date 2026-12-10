import {test,expect}from'@playwright/test';
import {readFile}from'node:fs/promises';
import {enter,assertFits}from'./helpers.js';
test('mobile login centers the logo and logged-in topbar keeps the same logo with usable controls',async({page})=>{
 for(const width of [320,375,430]){
  await page.setViewportSize({width,height:900});await page.goto('/');
  const logo=page.locator('.access-story .brand-logo'),story=page.locator('.access-story');await expect(logo).toBeVisible();
  const imageBox=await logo.boundingBox(),storyBox=await story.boundingBox();expect(Math.abs(imageBox.x+imageBox.width/2-storyBox.x-storyBox.width/2)).toBeLessThanOrEqual(2);
  expect(await logo.evaluate(e=>Math.abs(e.width/e.height-e.naturalWidth/e.naturalHeight)<.02)).toBe(true);
  await page.screenshot({path:`test-results/mobile-login-${width}-${test.info().project.name}.png`});
  await page.locator('button[data-profile="alex"]').click();await page.evaluate(()=>document.querySelector('marsito-app')._store.dispatch('register',{profileId:'alex',name:'Un nombre de participante bastante largo'}));
  await page.getByRole('navigation').locator('a[href="#cuentas"]').click();
  const topLogo=page.locator('.topbar .mobile-brand .brand-logo');await expect(topLogo).toBeVisible();expect(await topLogo.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
  for(const control of [page.locator('.mobile-brand'),page.locator('#active-profile'),page.getByRole('button',{name:'Salir',exact:true})]){await expect(control).toBeVisible();const box=await control.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);}
  await assertFits(page);await page.screenshot({path:`test-results/mobile-topbar-${width}-${test.info().project.name}.png`});
  await page.getByRole('link',{name:'Ir al inicio',exact:true}).click();await expect(page.locator('main h1')).toContainText('Hola');
  await page.getByRole('button',{name:'Salir',exact:true}).click();
 }
});
test('desktop retains the sidebar logo without adding a second visible topbar brand',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await enter(page);await expect(page.locator('.sidebar .brand-logo')).toBeVisible();await expect(page.locator('.mobile-brand')).toBeHidden();await expect(page.locator('.breadcrumb')).toBeVisible();
});
test('provided logo replaces old branding and the notebook displays the supplied kings image',async({page})=>{
 await page.goto('/');const logo=page.getByRole('img',{name:'Marsito',exact:true});await expect(logo).toBeVisible();
 const logoBytes=await readFile('src/assets/marsito-logo.webp');
 expect(await logo.getAttribute('src')).toBe('data:image/webp;base64,'+logoBytes.toString('base64'));
 expect(await logo.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 const favicon=page.locator('link[rel=icon]');expect(new URL(await favicon.getAttribute('href'),page.url()).searchParams.get('v')).toMatch(/^[a-f0-9]{64}$/);
 await enter(page);await expect(page.locator('.sidebar .brand img')).toHaveAttribute('src','data:image/webp;base64,'+logoBytes.toString('base64'));
 await page.getByRole('navigation').locator('a[href="#reyes"]').click();
 const kings=page.getByRole('img',{name:'Melchor, Gaspar y Baltasar',exact:true});await expect(kings).toBeVisible();
 expect(await kings.getAttribute('src')).toBe('data:image/webp;base64,'+(await readFile('src/assets/reyes-magos.webp')).toString('base64'));
 expect(await kings.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 await assertFits(page);await page.screenshot({path:`test-results/new-branding-${test.info().project.name}.png`,fullPage:true});
});
