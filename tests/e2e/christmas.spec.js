import { test, expect } from '@playwright/test';
import { enter, assertFits } from './helpers.js';
test('Christmas theme covers access, all sections and dialogs without horizontal overflow', async ({page})=>{
  await page.goto('/');
  expect(await page.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgb(24, 45, 50)');
  await enter(page);
  if (test.info().project.name === 'mobile') await page.setViewportSize({width:375,height:812});
  await page.evaluate(() => document.querySelector('marsito-app')._store.dispatch('register', {profileId:'alex', name:'Un nombre de participante bastante largo'}));
  for(const route of ['inicio','calendario','tareas','recetas','cuentas','reyes']) {
    await page.getByRole('navigation',{name:'Principal'}).locator(`a[href="#${route}"]`).click();
    await expect(page.locator('main h1')).toBeVisible(); await assertFits(page);
    await expect(page.locator('.christmas-garland')).toBeVisible();
  }
  await page.getByRole('button',{name:'Añadir regalo',exact:true}).click();
  await page.getByLabel('Nombre del regalo').fill('Un regalo '.repeat(16));
  await page.getByLabel('Notas').fill('n'.repeat(2000)); await page.getByLabel('Enlace').fill('https://example.com/'+'a'.repeat(1800));
  const colors=await page.getByRole('dialog').evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color}));
  expect(colors).toEqual({bg:'rgb(29, 59, 54)',fg:'rgb(255, 244, 216)'});
  await page.getByRole('button',{name:'Guardar regalo'}).click(); await assertFits(page);
  await page.screenshot({path:`test-results/christmas-${test.info().project.name}.png`,fullPage:true});
});
test('colored lights twinkle slowly with different phases and stay still for reduced motion',async({page})=>{
  await enter(page);
  const lights=page.locator('.christmas-garland i'); await expect(lights).toHaveCount(12);
  const normal=await lights.evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return {name:s.animationName,duration:parseFloat(s.animationDuration),delay:s.animationDelay};}));
  expect(normal.every(x=>x.name==='christmas-twinkle'&&x.duration>=3.6)).toBe(true); expect(new Set(normal.map(x=>x.delay)).size).toBeGreaterThan(1);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect(await lights.evaluateAll(es=>es.every(e=>getComputedStyle(e).animationName==='none'))).toBe(true);
});
