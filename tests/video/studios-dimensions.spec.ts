import { expect, test, type Page } from '@playwright/test';

async function fitsWidth(page: Page, selector: string) {
  await expect(page.locator(selector)).toBeVisible();
  expect(await page.locator(selector).evaluate(element => {
    const stage = element.closest('.clicko-main-stage')!;
    return element.getBoundingClientRect().width / stage.clientWidth;
  })).toBeGreaterThan(.9);
  expect(await page.locator('.clicko-main-stage').evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
}

test('creation surfaces use the available width on large screens, tablets and phones', async ({ page }) => {
  for (const [width,height] of [[2560,1440],[1024,768],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.goto('/studios/image/generate');
    await fitsWidth(page,'.is-studio-grid');
    const image = await page.locator('.is-stage').boundingBox();
    const direction = await page.locator('.is-controls').boundingBox();
    if (width > 1200) {
      expect(image!.x).toBeGreaterThan(direction!.x + direction!.width);
      expect(image!.height).toBeGreaterThan(600);
    }
    await page.goto('/studios/video/create');
    await fitsWidth(page,'.vs-create-grid:visible');
    await expect(page.getByRole('button',{name:'Criar e abrir editor', exact:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Storyboard',exact:true})).toBeVisible();
  }
});

test('local image editing and Motion Design use the larger canvas in both themes', async ({ page }) => {
  await page.setViewportSize({width:1920,height:1080});
  await page.goto('/settings');
  await page.getByRole('radio',{name:'Claro',exact:true}).click();
  await page.goto('/studios/image/edit');
  await fitsWidth(page,'.studio-start');
  await expect(page.locator('.clicko-app-shell')).toHaveAttribute('data-theme','light');
  await page.getByRole('button',{name:'Criar projeto',exact:true}).click();
  await fitsWidth(page,'.studio-editor-frame');
  const canvas = page.locator('.studio-preview canvas');
  await expect(canvas).toBeVisible();
  expect((await canvas.boundingBox())!.height).toBeGreaterThan(440);
  await page.getByRole('button',{name:'Forma',exact:true}).click();
  const resize = page.getByRole('separator',{name:'Redimensionar propriedades'});
  await resize.press('Home');
  await expect(resize).toHaveAttribute('aria-valuenow','180');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('navigation',{name:'Painéis do editor'}).getByRole('button',{name:'Materiais',exact:true}).click();
  await expect(page.getByRole('complementary',{name:'Materiais e camadas'})).toBeVisible();
  await page.setViewportSize({width:1480,height:667});
  await page.goto('/settings');
  await page.getByRole('radio',{name:'Escuro',exact:true}).click();
  await page.goto('/studios/video/motion');
  await fitsWidth(page,'.studio-start');
  await expect(page.locator('.clicko-app-shell')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Criar projeto',exact:true}).click();
  await expect(page.getByRole('separator',{name:'Redimensionar timeline'})).toBeInViewport();
  await expect(page.locator('.studio-preview')).toBeInViewport();
});

test('advertising and additional tools remain inside the Studios stage', async ({ page }) => {
  for (const [width,height] of [[1480,667],[390,844]]) {
    await page.setViewportSize({width,height});
    for (const [path, heading] of [
      ['advertising/create','Criar Anúncio'], ['advertising/creatives','Criativos para Anúncios'],
      ['tools/composition','Composição e formatos'], ['tools/editorial','Produção editorial e carrosséis'],
    ]) {
      await page.goto('/studios/' + path, {waitUntil:'domcontentloaded'});
      await expect(page.getByRole('heading',{name:heading,level:1,exact:true})).toBeVisible();
      await expect(page.locator('[data-clicko-studio]')).toBeVisible();
      await fitsWidth(page,'.studios-workspace');
    }
  }
});
