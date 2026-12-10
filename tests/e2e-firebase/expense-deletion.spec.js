import{test,expect,login,guardNetwork}from'./helpers.js';import{doc,updateDoc}from'firebase/firestore';
const nav=page=>page.getByRole('navigation').locator('a[href="#cuentas"]').click();
async function add(page,concept,amount){await page.getByRole('button',{name:'Añadir gasto',exact:true}).click();await page.getByLabel('Concepto').fill(concept);await page.getByLabel('Importe (€)').fill(amount);await page.getByRole('button',{name:'Guardar gasto',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);}
async function confirm(page,concept){await page.getByRole('button',{name:`Eliminar ${concept}`,exact:true}).click();await page.getByRole('button',{name:'Sí, eliminar',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);}
test('only the author deletes an open expense and all devices see the recalculated totals',async({page,browser,members})=>{
 const c=await browser.newContext({viewport:page.viewportSize()});const other=await c.newPage();await guardNetwork(other);
 try{await login(page,members.alice);await login(other,members.bob);await nav(page);await nav(other);await add(page,'Compra Alice','30');await add(other,'Pan Bob','10');
  await expect(page.getByRole('button',{name:'Eliminar Pan Bob'})).toHaveCount(0);await expect(other.getByRole('button',{name:'Eliminar Compra Alice'})).toHaveCount(0);
  await confirm(page,'Compra Alice');await expect(other.locator('.total-card h2')).toContainText('10,00');await expect(other.getByText('Compra Alice',{exact:true})).toHaveCount(0);
  await confirm(other,'Pan Bob');await expect(page.locator('.total-card h2')).toContainText('0,00');await expect(page.getByRole('button',{name:'Liquidar',exact:true})).toBeDisabled();
 }finally{await c.close();}
});
test('a stale delete confirmation rejects edits and settlements from another session without deleting history',async({page,browser,members})=>{
 const c=await browser.newContext({viewport:page.viewportSize()});const other=await c.newPage();await guardNetwork(other);
 try{await login(page,members.alice);await login(other,members.alice);await nav(page);await nav(other);await add(page,'Compra original','30');await page.getByRole('button',{name:'Eliminar Compra original'}).click();
  await other.getByRole('button',{name:'Editar Compra original'}).click();await other.getByLabel('Concepto').fill('Compra corregida');await other.getByLabel('Importe (€)').fill('12.50');await other.getByRole('button',{name:'Guardar cambios',exact:true}).click();await expect(other.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toContainText('30,00');await page.getByRole('button',{name:'Sí, eliminar',exact:true}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('cambiado');await expect(page.locator('#toast')).not.toContainText('Gasto eliminado');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'Eliminar Compra corregida'}).click();
  await other.getByRole('button',{name:'Liquidar',exact:true}).click();await other.getByRole('button',{name:'Confirmar liquidación'}).click();await expect(other.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Sí, eliminar',exact:true}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('liquidó');await expect(page.getByRole('heading',{name:'Acceso pendiente'})).toHaveCount(0);
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByTestId('settlement-history')).toContainText('12,50');await expect(page.getByTestId('settlement-history').getByRole('button',{name:/Eliminar /})).toHaveCount(0);
 }finally{await c.close();}
});
test('pending, failed and offline deletes never claim success and revocation closes confirmation',async({page,context,members})=>{
 await login(page,members.alice);await nav(page);await add(page,'No borrar sin confirmar','30');
 await page.evaluate(()=>{const s=document.querySelector('marsito-app')._store;window.realDeleteDispatch=s.dispatch.bind(s);window.deleteCalls=0;s.dispatch=(type,p)=>type!=='expense/delete'?window.realDeleteDispatch(type,p):(window.deleteCalls++,new Promise((resolve,reject)=>{window.rejectDelete=()=>reject(new Error('No se pudo confirmar el borrado.'));}));});
 await page.getByRole('button',{name:'Eliminar No borrar sin confirmar'}).click();await page.getByRole('button',{name:'Sí, eliminar'}).click();await expect(page.getByRole('button',{name:'Sí, eliminar'})).toBeDisabled();await page.evaluate(()=>document.querySelector('dialog form').requestSubmit());expect(await page.evaluate(()=>window.deleteCalls)).toBe(1);await expect(page.locator('#toast')).not.toContainText('Gasto eliminado');
 await page.evaluate(()=>window.rejectDelete());await expect(page.getByRole('dialog').getByRole('alert')).toContainText('confirmar');await expect(page.getByRole('dialog')).toContainText('30,00');await page.getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.evaluate(()=>{document.querySelector('marsito-app')._store.dispatch=window.realDeleteDispatch;});await context.setOffline(true);await page.getByRole('button',{name:'Eliminar No borrar sin confirmar'}).click();await page.getByRole('button',{name:'Sí, eliminar'}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('conexión');await context.setOffline(false);
 await members.env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'betaMembers',members.alice.uid),{enabled:false}));await expect(page.getByRole('heading',{name:'Acceso pendiente'})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByText('No borrar sin confirmar',{exact:true})).toHaveCount(0);
});
