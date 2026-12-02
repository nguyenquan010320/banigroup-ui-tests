import { expect, test, type Page } from '@playwright/test';
import { protectRequests, visit } from './support/browser.js';

const loaderSelector = '[data-page-loader]';
const moduleUrl = /\/(?:build\/assets\/bani-[^/?]+|resources\/js\/bani)\.js(?:\?|$)/;

function gate() {
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    return { wait, release };
}

async function observeLoader(page: Page): Promise<string[]> {
    const states: string[] = [];
    page.on('console', message => {
        if (message.text().startsWith('bani-test-loader:')) states.push(message.text().slice(17));
    });
    await page.addInitScript(() => {
        const observer = new MutationObserver(records => {
            for (const record of records) {
                if (record.target instanceof HTMLElement && record.target.matches('[data-page-loader]')) {
                    console.log('bani-test-loader:' + (record.target.dataset.loading ?? 'idle') + ':' + location.pathname);
                }
            }
        });
        observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-loading'] });
    });
    return states;
}

test('Logo loading khi vào, tải lại, chuyển sang Giới thiệu và quay lại', async ({ page, context }) => {
    await protectRequests(context);
    const states = await observeLoader(page);
    const appReady = gate();
    const aboutResponse = gate();
    const mapResponse = gate();
    const isMap = (url: URL) => url.hostname === 'www.google.com' && url.pathname === '/maps/embed';
    await page.route(isMap, async route => {
        await mapResponse.wait;
        await route.fulfill({ contentType: 'text/html', body: '<title>Test Map</title>' });
    });
    await page.route(moduleUrl, async route => {
        await appReady.wait;
        await route.continue();
    });
    await page.route('**/gioi-thieu', async route => {
        await aboutResponse.wait;
        await route.continue();
    });
    const loader = page.locator(loaderSelector);
    try {
        await page.goto('/', { waitUntil: 'commit' });
        await expect(loader).toHaveAttribute('data-loading', 'arrival');
        await expect(loader).toHaveCSS('background-color', 'rgb(255, 255, 255)');
        await expect(loader).toHaveCSS('opacity', '1');
        const logo = loader.locator('img');
        await expect(logo).toHaveAttribute('src', /\/brand\/bani-group\.webp$/);
        await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
        appReady.release();
        await expect(loader).toBeHidden();
        await expect(page.locator('#footer-map iframe')).toHaveCount(0);
        const mapStarted = page.waitForRequest(request => isMap(new URL(request.url())), { timeout: 10_000 });
        await page.getByRole('button', { name: 'Xem bản đồ' }).click();
        await mapStarted;
        await expect(loader).toBeHidden();
        mapResponse.release();
        await expect(page.locator('#footer-map iframe')).toBeVisible();
        await expect.poll(() => [...states]).toEqual(['arrival:/', 'idle:/']);

        states.length = 0;
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(loader).toBeHidden();
        await expect.poll(() => [...states]).toEqual(['arrival:/', 'idle:/']);

        states.length = 0;
        const outgoing = page.waitForEvent('console', message => message.text() === 'bani-test-loader:departure:/');
        const click = page.getByRole('region', { name: 'Bani Group', exact: true })
            .getByRole('link', { name: 'Xem thêm', exact: true }).click();
        await Promise.race([click, outgoing]);
        aboutResponse.release();
        await click;
        await expect(page).toHaveURL(/\/gioi-thieu$/);
        await expect(loader).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();
        await expect.poll(() => [...states]).toEqual(['departure:/', 'arrival:/gioi-thieu', 'idle:/gioi-thieu']);

        await page.goBack({ waitUntil: 'domcontentloaded' });
        await expect(loader).toBeHidden();
        await expect(page.locator('main h1')).toHaveText(/Bê tông khí chưng áp cho công trình/i);
        await expect(page.getByRole('region', { name: 'Bani Group', exact: true })
            .getByRole('link', { name: 'Xem thêm', exact: true })).toBeEnabled();
        expect(states.filter(state => state === 'arrival:/')).toHaveLength(0);
    } finally {
        appReady.release();
        aboutResponse.release();
        mapResponse.release();
    }
});

test('Giảm chuyển động và thao tác cùng trang không mở loading', async ({ page, context }, info) => {
    await protectRequests(context);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const states = await observeLoader(page);
    await visit(page, '/');
    const loader = page.locator(loaderSelector);
    await expect(loader).toBeHidden();
    await expect(loader).toHaveCSS('transition-property', 'none');

    if (info.project.name === 'mobile-390') {
        const toggle = page.locator('[data-nav-toggle]');
        const menu = page.getByRole('navigation', { name: 'Điều hướng di động' });
        await toggle.click();
        await expect(menu).toBeVisible();
        await toggle.click();
        await expect(menu).toBeHidden();
    }

    await page.locator('.home-hero').getByRole('link', { name: /Xem sản phẩm/ }).click();
    await expect(page).toHaveURL(/#san-pham$/);
    const hotline = page.locator('footer a[href="tel:0962633855"]');
    await hotline.click();
    await expect(page).toHaveURL(/#san-pham$/);
    await expect(loader).toBeHidden();
    expect(states).toEqual(['arrival:/', 'idle:/']);
});

test.describe('Khi JavaScript bị tắt', () => {
    test.use({ javaScriptEnabled: false });

    test('Trang chủ đọc được và Xem thêm vẫn mở trang Giới thiệu', async ({ page, context }) => {
        await protectRequests(context);
        await visit(page, '/');
        await expect(page.locator(loaderSelector)).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();
        await expect(page.locator('[data-map-toggle]')).toBeHidden();
        await expect(page.locator('#footer-map iframe')).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Mở trong Google Maps' })).toHaveAttribute('href', /^https:\/\/maps.app.goo.gl\//);
        await page.getByRole('region', { name: 'Bani Group', exact: true })
            .getByRole('link', { name: 'Xem thêm', exact: true }).click();
        await expect(page).toHaveURL(/\/gioi-thieu$/);
        await expect(page.locator(loaderSelector)).toBeHidden();
        await expect(page.locator('main h1')).toBeVisible();
    });
});
