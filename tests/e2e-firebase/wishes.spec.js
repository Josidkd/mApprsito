import { test, expect, login, guardNetwork } from './helpers.js';
import { doc, updateDoc } from 'firebase/firestore';
async function open(page) { await page.getByRole('navigation').locator('a[href="#reyes"]').click(); }
async function add(page,title) { await page.getByRole('button',{name:'Añadir regalo',exact:true}).click(); await page.getByLabel('Nombre del regalo').fill(title); await page.getByRole('button',{name:'Guardar regalo'}).click(); await expect(page.getByRole('dialog')).toHaveCount(0); }
test('two users synchronize their own wish lists while other letters remain read-only',async({page,browser,members})=>{
  const context=await browser.newContext({viewport:page.viewportSize()});const other=await context.newPage();await guardNetwork(other);
  try{
    await login(page,members.alice);await login(other,members.bob);await open(page);await open(other);
    await other.getByRole('tab',{name:'Carta de Alice'}).click();
    await add(page,'Libro compartido');await expect(other.getByRole('heading',{name:'Libro compartido'})).toBeVisible();
    await expect(other.getByRole('button',{name:/Editar /})).toHaveCount(0);await expect(other.getByRole('button',{name:'Añadir regalo',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'Editar Libro compartido'}).click();await page.getByLabel('Nombre del regalo').fill('Bufanda sincronizada');
    // Incoming snapshot must not destroy an open, unsaved form.
    await other.getByRole('tab',{name:'Mi carta',exact:true}).click();await add(other,'Deseo de Bob');
    await expect(page.getByLabel('Nombre del regalo')).toHaveValue('Bufanda sincronizada');
    await page.getByRole('button',{name:'Guardar regalo'}).click();await other.getByRole('tab',{name:'Carta de Alice'}).click();
    await expect(other.getByRole('heading',{name:'Bufanda sincronizada'})).toBeVisible();
    await page.getByRole('button',{name:'Eliminar Bufanda sincronizada'}).click();await page.getByRole('button',{name:'Sí, eliminar'}).click();await expect(other.getByRole('heading',{name:'Bufanda sincronizada'})).toHaveCount(0);
    await page.getByRole('tab',{name:'Carta de Bob'}).click();await expect(page.getByRole('heading',{name:'Deseo de Bob'})).toBeVisible();
    await page.getByRole('button',{name:'Salir',exact:true}).click();await expect(page.getByRole('heading',{name:'Qué bien tenerte por aquí'})).toBeVisible();await expect(page.getByText('Deseo de Bob')).toHaveCount(0);
  }finally{await context.close();}
});
test('wish saves wait for confirmation, retain text on failure and reject offline writes',async({page,context,members})=>{
  await login(page,members.alice);await open(page);
  await page.evaluate(()=>{const s=document.querySelector('marsito-app')._store;window.realDispatch=s.dispatch.bind(s);window.wishCalls=0;s.dispatch=(type,p)=>type!=='wish/add'?window.realDispatch(type,p):(window.wishCalls++,new Promise((resolve,reject)=>{window.rejectWish=()=>reject(new Error('No se pudo confirmar el guardado.'));}));});
  await page.getByRole('button',{name:'Añadir regalo',exact:true}).click();await page.getByLabel('Nombre del regalo').fill('Mi ilusión');await page.getByRole('button',{name:'Guardar regalo'}).click();
  await expect(page.getByRole('button',{name:'Guardar regalo'})).toBeDisabled();expect(await page.evaluate(()=>window.wishCalls)).toBe(1);await expect(page.locator('#toast.visible')).toHaveCount(0);
  await page.evaluate(()=>window.rejectWish());await expect(page.getByRole('alert')).toContainText('confirmar');await expect(page.getByLabel('Nombre del regalo')).toHaveValue('Mi ilusión');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.evaluate(()=>{document.querySelector('marsito-app')._store.dispatch=window.realDispatch;});
  await context.setOffline(true);await page.getByRole('button',{name:'Añadir regalo',exact:true}).click();await page.getByLabel('Nombre del regalo').fill('No perder');await page.getByRole('button',{name:'Guardar regalo'}).click();await expect(page.getByRole('alert')).toContainText('conexión');await expect(page.getByLabel('Nombre del regalo')).toHaveValue('No perder');await context.setOffline(false);
});
test('revocation closes the letter form and erases private wishes',async({page,members})=>{
  await login(page,members.alice);await open(page);await add(page,'Deseo privado');await page.getByRole('button',{name:'Editar Deseo privado'}).click();
  await members.env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'betaMembers',members.alice.uid),{enabled:false}));
  await expect(page.getByRole('heading',{name:'Acceso pendiente'})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByText('Deseo privado')).toHaveCount(0);
  expect(await page.evaluate(()=>document.querySelector('marsito-app')._store.getState().wishes)).toEqual([]);
});
