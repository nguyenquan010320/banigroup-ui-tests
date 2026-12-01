import { expect, test, type Page } from '@playwright/test';
import { capture, checkMainLinks, clickToPath, noDockOverSubmit, noHorizontalOverflow, protectRequests, visit } from './support/browser.js';

test.beforeEach(async ({ context }) => protectRequests(context));

const aboutTitle = /Giới thiệu|Bani Group/i;
const screens = [
    { name: 'trang-chu', url: '/', title: /Bê tông khí chưng áp cho công trình/i, content: '#san-pham' },
    { name: 'gioi-thieu', url: '/gioi-thieu', title: aboutTitle, content: 'main .prose' },
    { name: 'danh-muc', url: '/san-pham', title: /Sản phẩm/i, content: '.catalogue-listing' },
    { name: 'linh-vuc', url: '/linh-vuc', title: /Vật liệu chủ đạo|Lĩnh vực/i, content: '.areas-list' },
    { name: 'du-an', url: '/du-an', title: /Dự án/i, content: 'main .editorial-section' },
    { name: 'tin-tuc', url: '/tin-tuc', title: /Tin tức/i, content: 'main .editorial-section' },
    { name: 'lien-he', url: '/lien-he', title: /Thông tin liên hệ/i, content: '#inquiry-form' },
    { name: 'bao-gia-khong-co-san-pham', url: '/bao-gia', title: /Yêu cầu báo giá/i, content: 'main [role="alert"]' },
    { name: '404', url: '/trang-khong-ton-tai-kiem-thu-ui', title: /Không tìm thấy trang/i, content: 'main .editorial-actions', status: 404 },
];

for (const screen of screens) {
    test('Màn hình ' + screen.name, async ({ page }, info) => {
        await visit(page, screen.url, screen.status);
        await capture(page, info, screen.name);
        await expect(page.locator('main h1')).toHaveText(screen.title);
        await expect(page.locator(screen.content).first()).toBeVisible();
        await noHorizontalOverflow(page);
        await checkMainLinks(page);
        if (screen.name === '404') {
            await clickToPath(page, page.locator('main').getByRole('link', { name: 'Về trang chủ' }), '/');
        }
    });
}

const details = [
    { name: 'nhom-san-pham', index: '/san-pham', href: '/san-pham/nhom/', selector: '.category-tabs a[href*="/san-pham/nhom/"]', marker: '.catalogue-listing' },
    { name: 'linh-vuc-chi-tiet', index: '/linh-vuc', href: '/linh-vuc/', selector: '.areas-card a[href*="/linh-vuc/"]', marker: 'main .editorial-article' },
    { name: 'du-an-chi-tiet', index: '/du-an', href: '/du-an/', selector: 'main .editorial-card a[href*="/du-an/"]', marker: 'main .editorial-article' },
    { name: 'tin-tuc-chi-tiet', index: '/tin-tuc', href: '/tin-tuc/', selector: 'main .editorial-card a[href*="/tin-tuc/"]', marker: 'main .editorial-article' },
];

for (const detail of details) {
    test('Màn hình ' + detail.name + ' qua liên kết danh sách', async ({ page }, info) => {
        await visit(page, detail.index);
        const link = page.locator(detail.selector).first();
        test.skip(await link.count() === 0, 'Danh sách hiện không có bản ghi công khai để mở chi tiết.');
        const path = new URL((await link.getAttribute('href'))!, page.url()).pathname;
        expect(path).toMatch(new RegExp('^' + detail.href + '[^/]+$'));
        const card = link.locator('xpath=ancestor::article[1]');
        const heading = await card.getByRole('heading').first().count()
            ? await card.getByRole('heading').first().innerText()
            : (await link.innerText()).trim();
        await clickToPath(page, link, path);
        await capture(page, info, detail.name);
        await expect(page.locator('main h1')).toHaveText(heading);
        await expect(page.locator(detail.marker)).toBeVisible();
        await checkMainLinks(page);
    });
}

const menuLinks = [
    ['Trang chủ', '/'], ['Giới thiệu', '/gioi-thieu'], ['Sản phẩm', '/san-pham'],
    ['Lĩnh vực', '/linh-vuc'], ['Dự án', '/du-an'], ['Tin tức', '/tin-tuc'], ['Liên hệ', '/lien-he'],
] as const;

test('Menu công khai: mở Giới thiệu và quay về Trang chủ', async ({ page }, info) => {
    await visit(page, '/');
    const mobile = info.project.name === 'mobile-390';
    const toggle = page.locator('[data-nav-toggle]');
    const menu = page.getByRole('navigation', { name: mobile ? 'Điều hướng di động' : 'Điều hướng chính' });
    if (mobile) {
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await expect(menu).toBeVisible();
        await toggle.click();
        await expect(menu).toBeHidden();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
    } else {
        await page.mouse.move(0, 150);
    }
    await expect(menu.getByRole('link')).toHaveText(menuLinks.map(([name]) => name));
    await expect(menu.locator('[aria-current="page"]')).toHaveText('Trang chủ');
    await expect(menu.locator('[aria-current="page"]')).toHaveCSS('color', 'rgb(253, 190, 88)');
    for (const [name, path] of menuLinks) {
        const href = await menu.getByRole('link', { name, exact: true }).getAttribute('href');
        expect(href && new URL(href, page.url()).pathname).toBe(path);
    }
    await test.step('Bấm Giới thiệu từ menu và thấy tiêu đề chính', async () => {
        await clickToPath(page, menu.getByRole('link', { name: 'Giới thiệu', exact: true }), '/gioi-thieu');
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(aboutTitle);
    });
    if (mobile) await toggle.click();
    await expect(menu.locator('[aria-current="page"]')).toHaveText('Giới thiệu');
    await clickToPath(page, menu.getByRole('link', { name: 'Trang chủ', exact: true }), '/');
});

test('Trang chủ: khối Bani Group giữa banner và sản phẩm, bấm Xem thêm', async ({ page }, info) => {
    await visit(page, '/');
    const about = page.getByRole('region', { name: 'Bani Group', exact: true });
    await expect(about.getByRole('heading', { level: 2, name: 'Bani Group', exact: true })).toBeVisible();
    await expect(about.getByText('Về chúng tôi', { exact: true })).toBeVisible();
    await expect(page.locator('main > .home-hero + section + #san-pham')).toBeVisible();
    expect(await about.evaluate(section => [
        section.previousElementSibling?.getAttribute('aria-labelledby'),
        section.nextElementSibling?.getAttribute('aria-labelledby'),
    ])).toEqual(['home-title', 'home-products-title']);

    const link = about.getByRole('link', { name: 'Xem thêm', exact: true });
    const image = about.getByRole('img', { name: /Logo Bani Group/i });
    if (await image.count()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
        const [action, logo] = await Promise.all([link.boundingBox(), image.boundingBox()]);
        expect(action).not.toBeNull();
        expect(logo).not.toBeNull();
        if (info.project.name === 'mobile-390') {
            expect(logo!.y).toBeGreaterThan(action!.y + action!.height);
        } else {
            expect(logo!.x).toBeGreaterThan(action!.x + action!.width);
        }
    }
    await noHorizontalOverflow(page);
    await clickToPath(page, link, '/gioi-thieu');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(aboutTitle);
});

async function openProduct(page: Page, name: RegExp): Promise<string> {
    const card = page.locator('.product-card').filter({ has: page.getByRole('heading', { name }) }).first();
    const title = await card.getByRole('heading').innerText();
    const detail = card.getByRole('link', { name: /Xem chi tiết/ });
    const path = new URL((await detail.getAttribute('href'))!, page.url()).pathname;
    expect(path).toMatch(/^\/san-pham\/[^/]+$/);
    await clickToPath(page, detail, path);
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(page.locator('#bang-quy-cach')).toBeVisible();
    await checkMainLinks(page);
    return title;
}

test('Chi tiết Gạch AAC, chọn quy cách và mở đúng báo giá', async ({ page }, info) => {
    await visit(page, '/san-pham');
    const name = /Gạch.*AAC/i;
    test.skip(await page.getByRole('heading', { name }).count() === 0, 'Cần Gạch AAC công khai để thử quy cách.');
    const title = await openProduct(page, name);
    await capture(page, info, 'chi-tiet-gach-aac');
    const picker = page.getByRole('combobox', { name: 'Quy cách sản phẩm', exact: true });
    const options = picker.locator('option:not([value=""])');
    test.skip(await picker.count() === 0 || await options.count() === 0, 'Sản phẩm Gạch AAC chưa có quy cách công khai.');
    const choice = options.filter({ hasText: /quy cách minh họa B/i });
    const option = await choice.count() ? choice.first() : options.first();
    const variant = (await option.getAttribute('value'))!;
    const product = await page.locator('#product-quote input[name="product_id"]').inputValue();
    await picker.selectOption(variant);
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await page.getByRole('button', { name: 'Nhận báo giá quy cách đã chọn' }).click();
    await expect(page).toHaveURL(/\/bao-gia\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get('product_id')).toBe(product);
    expect(url.searchParams.get('product_variant_id')).toBe(variant);
    await capture(page, info, 'bao-gia-quy-cach');
    await expect(page.locator('#quote-selected-product')).toHaveValue(title);
    await expect(page.locator('#field-product_variant_id')).toHaveValue(variant);
    await expect(page.locator('[data-quote-variant-summary]')).toHaveText((await page.locator('#field-product_variant_id option:checked').textContent())!.trim());
    await noHorizontalOverflow(page);
    await checkMainLinks(page);
    await noDockOverSubmit(page.locator('#inquiry-form button[type="submit"]'));
});

test('Chi tiết Tấm bê tông khí và báo giá cấp sản phẩm', async ({ page }, info) => {
    await visit(page, '/san-pham');
    const name = /Tấm bê tông khí/i;
    test.skip(await page.getByRole('heading', { name }).count() === 0, 'Cần sản phẩm Tấm bê tông khí công khai.');
    const title = await openProduct(page, name);
    await capture(page, info, 'chi-tiet-tam-be-tong-khi');
    await expect(page.locator('#product-detail-variant')).toHaveCount(0);
    const product = await page.locator('#product-quote input[name="product_id"]').inputValue();
    await page.locator('#product-quote').getByRole('button', { name: 'Nhận báo giá' }).click();
    await expect(page).toHaveURL(/\/bao-gia\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get('product_id')).toBe(product);
    expect(url.searchParams.has('product_variant_id')).toBe(false);
    await capture(page, info, 'bao-gia-cap-san-pham');
    await expect(page.locator('#quote-selected-product')).toHaveValue(title);
    await expect(page.locator('#quote-selected-scope')).toHaveValue('Báo giá cấp sản phẩm');
    await noHorizontalOverflow(page);
    await checkMainLinks(page);
    await noDockOverSubmit(page.locator('#inquiry-form button[type="submit"]'));
});
