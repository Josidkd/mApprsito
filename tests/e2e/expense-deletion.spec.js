import{test,expect}from'@playwright/test';import{enter,assertFits}from'./helpers.js';
test('deleting a confirmed own expense recalculates totals and persists while cancelled/foreign expenses remain',async({page})=>{
 await enter(page,'cuentas');if(test.info().project.name==='mobile')await page.setViewportSize({width:375,height:812});
 await expect(page.getByRole('button',{name:'Eliminar Cena del viernes',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Eliminar La compra de la semana',exact:true}).click();
 const dialog=page.getByRole('dialog');await expect(dialog).toContainText('La compra de la semana');await expect(dialog).toContainText('48,50');await expect(dialog).toContainText('recalcular');
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.locator('.total-card h2')).toContainText('80,50');
 await page.getByRole('button',{name:'Eliminar La compra de la semana',exact:true}).click();await page.getByRole('button',{name:'Sí, eliminar',exact:true}).click();
 await expect(page.getByRole('button',{name:'Eliminar La compra de la semana',exact:true})).toHaveCount(0);await expect(page.locator('.total-card h2')).toContainText('32,00');await expect(page.locator('main h1')).toBeFocused();
 await page.reload();await expect(page.locator('.total-card h2')).toContainText('32,00');await page.locator('#active-profile').selectOption('sam');
 await page.getByRole('button',{name:'Eliminar Cena del viernes',exact:true}).click();await page.getByRole('button',{name:'Sí, eliminar',exact:true}).click();
 await expect(page.locator('.total-card h2')).toContainText('0,00');await expect(page.getByRole('button',{name:'Liquidar',exact:true})).toBeDisabled();await assertFits(page);
});
test('long expenses keep both actions reachable and settled history has no delete controls',async({page})=>{
 await enter(page,'cuentas');await page.setViewportSize({width:375,height:812});
 await page.getByRole('button',{name:'Añadir gasto',exact:true}).click();await page.getByLabel('Concepto').fill('Un gasto de nombre largo '.repeat(6).trim());await page.getByLabel('Importe (€)').fill('1000000');await page.getByRole('button',{name:'Guardar gasto',exact:true}).click();await assertFits(page);
 const row=page.locator('.expense-row').filter({hasText:'Un gasto de nombre largo'});await expect(row.getByRole('button',{name:/Eliminar /})).toBeVisible();await expect(row.getByRole('button',{name:/Editar /})).toBeVisible();
 await page.getByRole('button',{name:'Liquidar',exact:true}).click();await page.getByRole('button',{name:'Confirmar liquidación'}).click();await expect(page.getByTestId('settlement-history').getByRole('button',{name:/Eliminar /})).toHaveCount(0);
});
