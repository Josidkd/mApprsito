import {test,expect}from'@playwright/test';
import {readFile}from'node:fs/promises';
import {enter,assertFits}from'./helpers.js';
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
