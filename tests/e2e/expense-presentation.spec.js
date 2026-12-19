import{test,expect}from'@playwright/test';
import{seed}from'../../src/data/seed.js';import{assertFits}from'./helpers.js';
const oldConcept='Primero creado · '+'nombre largo '.repeat(5).trim();
function fixture(legacy=false){
 const s=seed();s.profiles[0].name='Álex con un nombre de participante largo';
 s.expenses=[{id:'z-old',profileId:'alex',concept:oldConcept,cents:100,date:'2026-12-20',createdAt:'2026-12-10T09:00:00Z'},{id:'a-new',profileId:'sam',concept:'Último creado',cents:200,date:'2026-12-01',createdAt:'2026-12-10T12:00:00Z'},{id:'m-mid',profileId:'alex',concept:'Segundo creado',cents:300,date:'2026-12-25',createdAt:'2026-12-10T10:00:00Z'}];
 if(legacy)s.expenses.forEach(e=>delete e.createdAt);
 const balance={total:600,shares:{alex:300,sam:300},transfer:{from:'sam',to:'alex',cents:100}};
 s.settlements=[{id:'h-new',createdAt:'2026-12-12T12:00:00Z',expenses:structuredClone(s.expenses),profiles:structuredClone(s.profiles),balance},{id:'h-old',createdAt:'2026-12-11T12:00:00Z',expenses:structuredClone(s.expenses),profiles:structuredClone(s.profiles),balance}];return s;
}
async function open(page,s){await page.addInitScript(value=>{if(!localStorage.getItem('marsito.demo.v1'))localStorage.setItem('marsito.demo.v1',JSON.stringify(value));},s);await page.goto('/');await page.locator('button[data-profile="alex"]').click();await page.getByRole('navigation').locator('a[href="#cuentas"]').click();}
const titles=scope=>scope.locator('.expense-body>strong').allTextContents();
test('current and settled expenses are newest-first with stable payer colors and edits retain creation order',async({page})=>{
 await open(page,fixture());if(test.info().project.name==='mobile')await page.setViewportSize({width:375,height:812});
 const current=page.locator('.expense-panel');await expect(current.locator('.expense-row')).toHaveCount(3);expect(await titles(current)).toEqual(['Último creado','Segundo creado',oldConcept]);await expect(current.locator('.expense-added').first()).toContainText('Añadido');
 await expect(current.locator('.expense-legend')).toContainText('Álex con un nombre de participante largo');await expect(current.locator('.expense-legend')).toContainText('Sam');
 const colors=()=>current.locator('.expense-row').evaluateAll(es=>es.map(e=>({border:getComputedStyle(e).borderLeftColor,owner:getComputedStyle(e.querySelector('.expense-owner')).color})));
 expect(await colors()).toEqual([{border:'rgb(164, 213, 180)',owner:'rgb(164, 213, 180)'},{border:'rgb(240, 163, 140)',owner:'rgb(240, 163, 140)'},{border:'rgb(240, 163, 140)',owner:'rgb(240, 163, 140)'}]);
 const before=await colors();await page.locator('#active-profile').selectOption('sam');expect(await colors()).toEqual(before);await page.locator('#active-profile').selectOption('alex');
 await page.getByRole('button',{name:`Editar ${oldConcept}`,exact:true}).click();await page.getByLabel('Concepto').fill('Antiguo corregido');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();expect(await titles(current)).toEqual(['Último creado','Segundo creado','Antiguo corregido']);
 const history=page.getByTestId('settlement-history');expect(await history.locator('.history-cycle').evaluateAll(es=>es.map(e=>e.dataset.cycle))).toEqual(['h-new','h-old']);
 for(const cycle of ['h-new','h-old']){const group=history.locator(`[data-cycle="${cycle}"]`);expect(await titles(group)).toEqual(['Último creado','Segundo creado',oldConcept]);expect(await group.locator('.expense-row').first().evaluate(e=>getComputedStyle(e).borderLeftColor)).toBe('rgb(164, 213, 180)');await expect(group.getByRole('button',{name:/Editar |Eliminar /})).toHaveCount(0);}
 await assertFits(page);await page.screenshot({path:`test-results/expense-colors-${test.info().project.name}.png`,fullPage:true});await page.reload();expect(await titles(page.locator('.expense-panel'))).toEqual(['Último creado','Segundo creado','Antiguo corregido']);await expect(page.locator('.total-card h2')).toContainText('6,00');
});
test('old demo data without creation timestamps remains intact in reverse insertion order',async({page})=>{
 await open(page,fixture(true));expect(await titles(page.locator('.expense-panel'))).toEqual(['Segundo creado','Último creado',oldConcept]);await expect(page.getByRole('alert')).toHaveCount(0);await expect(page.locator('.total-card h2')).toContainText('6,00');
 expect((await page.locator('.expense-panel .expense-row small').allTextContents()).some(text=>text.includes('Añadido'))).toBe(false);await assertFits(page);
});
