import {test,expect}from'@playwright/test';import{enter,assertFits}from'./helpers.js';
test('task author edits content while either profile can undo completion',async({page})=>{
 await enter(page,'tareas');await page.getByRole('button',{name:'Editar Llenar la nevera',exact:true}).click();
 await expect(page.getByLabel('Título',{exact:true})).toHaveValue('Llenar la nevera');await page.getByLabel('Título',{exact:true}).fill('Compra corregida');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
 await page.getByRole('checkbox',{name:'Compra corregida',exact:true}).check();
 await page.locator('#active-profile').selectOption('sam');await expect(page.getByRole('button',{name:'Editar Compra corregida'})).toHaveCount(0);await page.getByRole('checkbox',{name:'Compra corregida',exact:true}).uncheck();
 await page.locator('#active-profile').selectOption('alex');await page.getByRole('button',{name:'Editar Compra corregida'}).click();await page.getByLabel('Título',{exact:true}).fill('Cancelar');await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Compra corregida'})).not.toBeChecked();
 await page.reload();await expect(page.getByRole('checkbox',{name:'Compra corregida'})).toBeVisible();await assertFits(page);
});
test('recipe edit retains menu assignment and owner controls remain hidden from the other member',async({page})=>{
 await enter(page,'recetas');await page.getByRole('button',{name:'Ver receta: Pasta al pesto',exact:true}).click();await page.getByRole('button',{name:'Editar Pasta al pesto',exact:true}).click();
 expect(await page.getByLabel('Ingredientes (uno por línea)').inputValue()).toContain('200 g de pasta');
 await page.getByLabel('Título',{exact:true}).fill('Pesto corregido');await page.getByLabel('URL de información (opcional)').fill('javascript:alert(1)');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();await expect(page.getByRole('alert')).toContainText('HTTP');await expect(page.getByLabel('Título',{exact:true})).toHaveValue('Pesto corregido');
 await page.getByLabel('URL de información (opcional)').fill('https://example.com/pesto');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
 await page.getByRole('tab',{name:'Menú semanal'}).click();expect(await page.getByLabel(/^Comida del /).locator('option:checked').allTextContents()).toContain('Pesto corregido');
 await page.getByRole('tab',{name:'Recetas',exact:true}).click();await page.locator('#active-profile').selectOption('sam');await page.getByRole('button',{name:'Ver receta: Pesto corregido'}).click();await expect(page.getByRole('button',{name:'Editar Pesto corregido'})).toHaveCount(0);await assertFits(page);
});
test('event author can change date and time without losing attendance and comments',async({page})=>{
 await enter(page,'calendario');await page.getByRole('button',{name:'Nuevo evento',exact:true}).click();await page.getByLabel('Título',{exact:true}).fill('Plan editable');await page.getByLabel('Hora',{exact:true}).fill('20:00');await page.getByLabel('Descripción',{exact:true}).fill('Descripción');await page.getByRole('button',{name:'Crear evento',exact:true}).click();
 await page.getByRole('button',{name:'Ver evento: Plan editable'}).click();await page.getByRole('button',{name:'Sí, voy'}).click();await page.getByLabel('Tu comentario').fill('Mantener comentario');await page.getByRole('button',{name:'Comentar',exact:true}).click();await page.getByRole('button',{name:'Editar Plan editable'}).click();
 await page.getByLabel('Título',{exact:true}).fill('Plan corregido');await page.getByLabel('Fecha',{exact:true}).fill('2026-12-24');await page.getByLabel('Hora',{exact:true}).fill('21:30');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();await page.getByRole('button',{name:'Ver evento: Plan corregido'}).click();await expect(page.getByText('Mantener comentario',{exact:true})).toBeVisible();await expect(page.getByText('Álex · Sí',{exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toContainText('21:30');
 await page.getByRole('button',{name:'Cerrar',exact:true}).click();await page.locator('#active-profile').selectOption('sam');await page.getByRole('button',{name:'Ver evento: Plan corregido'}).click();await expect(page.getByRole('button',{name:'Editar Plan corregido'})).toHaveCount(0);await assertFits(page);
});
test('editing a current expense updates totals and settled history has no edit controls',async({page})=>{
 await enter(page,'cuentas');if(test.info().project.name==='mobile')await page.setViewportSize({width:375,height:812});
 await page.getByRole('button',{name:'Editar La compra de la semana'}).click();await expect(page.getByLabel('Importe (€)')).toHaveValue('48.50');await page.getByLabel('Concepto').fill('Compra corregida');await page.getByLabel('Importe (€)').fill('10');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
 await expect(page.locator('.total-card h2')).toContainText('42,00');await page.reload();await expect(page.getByRole('button',{name:'Editar Compra corregida'})).toBeVisible();await page.locator('#active-profile').selectOption('sam');await expect(page.getByRole('button',{name:'Editar Compra corregida'})).toHaveCount(0);
 await page.getByRole('button',{name:'Liquidar',exact:true}).click();await page.getByRole('button',{name:'Confirmar liquidación'}).click();await expect(page.getByTestId('settlement-history').getByRole('button',{name:/Editar /})).toHaveCount(0);await assertFits(page);
});
