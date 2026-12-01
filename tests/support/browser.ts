import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';

export async function protectRequests(context: BrowserContext, writeOrigin?: string): Promise<void> {
    await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.method() === 'POST' && url.origin === writeOrigin
            && ['/lien-he', '/bao-gia', '/quan-tri/dang-nhap'].includes(url.pathname)) {
            await route.continue();
            return;
        }
        if (!['GET', 'HEAD'].includes(request.method())) {
            await route.abort('blockedbyclient');
            return;
        }
        if (request.resourceType() === 'document'
            && ((url.hostname === 'www.google.com' && url.pathname === '/maps/embed')
                || (url.hostname === 'www.facebook.com' && url.pathname === '/plugins/page.php'))) {
            await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Khung bên thứ ba</title>' });
            return;
        }
        await route.continue();
    });
}

export async function visit(page: Page, path: string, status = 200): Promise<void> {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), path).toBe(status);
}

export async function noHorizontalOverflow(page: Page): Promise<void> {
    await page.evaluate(() => document.fonts.ready);
    const width = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
    }));
    expect(width.document, 'Chiều rộng tài liệu tại ' + page.url()).toBeLessThanOrEqual(width.viewport);
}

export async function readyForPicture(page: Page): Promise<void> {
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await page.evaluate(async () => {
        await document.fonts.ready;
        for (const image of document.images) image.loading = 'eager';
        await Promise.race([
            Promise.allSettled(Array.from(document.images, image => image.decode())),
            new Promise(resolve => setTimeout(resolve, 4000)),
        ]);
        window.scrollTo({ top: 0, behavior: 'instant' });
    });
}

export async function capture(page: Page, info: TestInfo, name: string): Promise<void> {
    await readyForPicture(page);
    const file = join('artifacts', 'captures', info.project.name, name + '.png');
    await mkdir(dirname(file), { recursive: true });
    const picture = await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
    await info.attach(name, { body: picture, contentType: 'image/png' });
    await writeFile(file.replace(/\.png$/, '.json'), JSON.stringify({
        url: page.url(), viewport: page.viewportSize(),
        title: await page.locator('main h1').first().textContent(),
    }, null, 2));
}

export async function clickToPath(page: Page, link: Locator, pathname: string): Promise<void> {
    await expect(link).toBeVisible();
    const [response] = await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), link.click()]);
    expect(response?.ok(), pathname).toBe(true);
    expect(new URL(page.url()).pathname).toBe(pathname);
    await expect(page.locator('main h1')).toBeVisible();
    await noHorizontalOverflow(page);
}

export async function checkMainLinks(page: Page): Promise<void> {
    const links = await page.locator('main a:visible[href]').evaluateAll(nodes =>
        [...new Set(nodes.map(node => (node as HTMLAnchorElement).href))]);
    const current = new URL(page.url());
    for (const link of links) {
        const target = new URL(link);
        if (target.origin !== current.origin) continue;
        if (target.pathname === current.pathname && target.search === current.search && target.hash) {
            expect(await page.evaluate(id => !!document.getElementById(id), decodeURIComponent(target.hash.slice(1))),
                'Điểm neo ' + target.hash).toBe(true);
            continue;
        }
        const response = await page.request.get(target.href, { maxRedirects: 0, timeout: 10_000 });
        expect(response.status(), target.href).toBeGreaterThanOrEqual(200);
        expect(response.status(), target.href).toBeLessThan(300);
        await response.dispose();
    }
}

export async function noDockOverSubmit(button: Locator): Promise<void> {
    await button.scrollIntoViewIfNeeded();
    await expect.poll(() => button.evaluate(element => {
        const b = element.getBoundingClientRect();
        const front = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        const icons = [...document.querySelectorAll('[data-floating-controls] :is(.contact-dock__icon, .contact-dock__top:not([hidden]))')];
        return element.contains(front) && icons.every(icon => {
            if (getComputedStyle(icon).visibility !== 'visible') return true;
            const a = icon.getBoundingClientRect();
            return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
        });
    }), { message: 'Nút gửi phải bấm được và không giao vùng với icon nổi' }).toBe(true);
}
