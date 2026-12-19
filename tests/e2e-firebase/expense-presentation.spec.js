import{test,expect,login,guardNetwork}from'./helpers.js';
import{doc,writeBatch,Timestamp}from'firebase/firestore';
const titles=scope=>scope.locator('.expense-body>strong').allTextContents();
test('Firebase snapshots and lazy-loaded closed cycles show newest expenses first with the same payer colors',async({page,browser,members})=>{
 test.setTimeout(60000);
 await members.env.withSecurityRulesDisabled(async context=>{
  const db=context.firestore(),batch=writeBatch(db);
  const rows=[{id:'z-old',profileId:members.alice.uid,concept:'Primero creado',cents:100,date:'2026-12-20',createdAt:Timestamp.fromDate(new Date('2026-12-10T09:00:00Z'))},{id:'a-new',profileId:members.bob.uid,concept:'Último creado',cents:200,date:'2026-12-01',createdAt:Timestamp.fromDate(new Date('2026-12-10T12:00:00Z'))},{id:'m-mid',profileId:members.alice.uid,concept:'Segundo creado',cents:300,date:'2026-12-25',createdAt:Timestamp.fromDate(new Date('2026-12-10T10:00:00Z'))}];
  batch.update(doc(db,'spaces/marsito/cycles/initial'),{paidA:400,paidB:200,count:3,lastExpenseId:'m-mid'});
  for(const [id,date,next]of [['h-new','2026-12-12T12:00:00Z','initial'],['h-old','2026-12-11T12:00:00Z','h-new']])batch.set(doc(db,'spaces/marsito/cycles',id),{status:'closed',paidA:400,paidB:200,count:3,lastExpenseId:'m-mid',createdAt:Timestamp.fromDate(new Date('2026-12-09T12:00:00Z')),closedAt:Timestamp.fromDate(new Date(date)),settledBy:members.alice.uid,nextCycleId:next});
  for(const cycle of ['initial','h-new','h-old'])for(const {id,...row}of rows)batch.set(doc(db,`spaces/marsito/cycles/${cycle}/expenses`,id),row);
  await batch.commit();
 });
 const c=await browser.newContext({viewport:page.viewportSize()});const other=await c.newPage();await guardNetwork(other);
 try{
  await login(page,members.alice);await login(other,members.bob);for(const p of [page,other])await p.getByRole('navigation').locator('a[href="#cuentas"]').click();
  const current=page.locator('.expense-panel');await expect(current.locator('.expense-row')).toHaveCount(3);await expect(other.locator('.expense-panel .expense-row')).toHaveCount(3);
  expect(await titles(current)).toEqual(['Último creado','Segundo creado','Primero creado']);expect(await titles(other.locator('.expense-panel'))).toEqual(['Último creado','Segundo creado','Primero creado']);
  for(const p of [page,other]){expect(await p.locator('.expense-panel .expense-row').first().evaluate(e=>getComputedStyle(e).borderLeftColor)).toBe('rgb(164, 213, 180)');await expect(p.locator('.expense-panel .expense-row').first().locator('.expense-owner')).toHaveText('Bob');}
  const history=page.getByTestId('settlement-history');await expect(history.locator('.history-cycle')).toHaveCount(2);expect(await history.locator('.history-cycle').evaluateAll(es=>es.map(e=>e.dataset.cycle))).toEqual(['h-new','h-old']);
  for(const id of ['h-new','h-old']){const group=history.locator(`[data-cycle="${id}"]`);if(!await group.evaluate(e=>e.open))await group.locator('summary').click();await expect(group.locator('.expense-row')).toHaveCount(3);expect(await titles(group)).toEqual(['Último creado','Segundo creado','Primero creado']);expect(await group.locator('.expense-row').first().evaluate(e=>getComputedStyle(e).borderLeftColor)).toBe('rgb(164, 213, 180)');await expect(group.getByRole('button',{name:/Editar |Eliminar /})).toHaveCount(0);}
  await page.getByRole('button',{name:'Editar Primero creado',exact:true}).click();await page.getByLabel('Concepto').fill('Antiguo corregido');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(other.locator('.expense-panel .expense-body>strong').last()).toHaveText('Antiguo corregido');expect(await titles(current)).toEqual(['Último creado','Segundo creado','Antiguo corregido']);await expect(page.locator('.total-card h2')).toContainText('6,00');
  await page.reload();await expect(page.locator('.expense-panel .expense-row')).toHaveCount(3);expect(await titles(page.locator('.expense-panel'))).toEqual(['Último creado','Segundo creado','Antiguo corregido']);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{await c.close();}
});
