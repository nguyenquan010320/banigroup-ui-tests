import type { Locator, Page } from '@playwright/test';
import { clickToPath, protectRequests, visit } from './support/browser.js';
import { expectReadable, hoverPaint, paint, tabTo } from './support/contrast.js';
import { expect, fixtureChannels, test } from './support/fixture.js';

test.use({ cataloguePages: true });

const green = 'rgb(0, 36, 19)';
const gold = 'rgb(253, 190, 88)';
const goldHover = 'rgb(255, 209, 138)';
const white = 'rgb(255, 255, 255)';
const transparent = 'rgba(0, 0, 0, 0)';

async function checkHoverLink(link: Locator, name: string, dark = false): Promise<void> {
    const state = await hoverPaint(link);
    expectReadable(state, name);
    expect(state.color).toBe(dark ? white : green);
    expect(state.decoration).toBe('underline');
    expect(state.underline).toBe(dark ? gold : green);
}

async function checkHoverGold(button: Locator, name: string): Promise<void> {
    const state = await hoverPaint(button);
    expectReadable(state, name);
    expect(state.color).toBe(green);
    expect(state.background).toBe(goldHover);
}

async function tapPath(page: Page, target: Locator, pathname: string): Promise<void> {
    await target.tap();
    await expect.poll(() => new URL(page.url()).pathname).toBe(pathname);
}

async function checkChoice(page: Page, current: Locator, other: Locator, name: string): Promise<void> {
    const selected = await paint(current);
    expect(selected.background).toBe(green);
    expectReadable(selected, name + ' đã chọn');
    const hovered = await hoverPaint(other);
    expectReadable(hovered, name + ' đang trỏ');
    expect(hovered.background).not.toBe(selected.background);
    expect(hovered.decoration).toBe('underline');
    expect((await hoverPaint(current)).background).toBe(selected.background);
    await page.mouse.move(1, 100);
    expect((await paint(current)).background).toBe(selected.background);
}

test('Menu, nút vàng và liên kết trên nền sáng và tối @interaction', async ({ page, context }, info) => {
    await protectRequests(context);
    await visit(page, '/');
    const header = page.locator('.site-header');
    const headerQuote = header.locator('.btn--gold');
    const slogan = 'KIẾN TẠO KHÔNG GIAN NÂNG TẦM GIÁ TRỊ';
    await expect(header.locator('.brand-slogan')).toHaveText(slogan);
    await expect(page.locator('.company-footer .brand-slogan')).toHaveText(slogan);
    const mobile = info.project.name === 'mobile-390';
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(!mobile);
    if (mobile) {
        await expect(headerQuote).toBeHidden();
        const heroLink = page.locator('.home-hero .home-arrow');
        const before = await paint(heroLink);
        await heroLink.tap();
        await expect(page).toHaveURL(/#san-pham$/);
        const after = await paint(heroLink);
        expect(after.decoration).toBe(before.decoration);
        expect(after.color).toBe(before.color);
        await header.getByRole('button', { name: 'Mở menu điều hướng' }).tap();
        const menu = header.getByRole('navigation', { name: 'Điều hướng di động' });
        expect((await paint(menu.locator('[aria-current]'))).color).toBe(gold);
        await tapPath(page, menu.getByRole('link', { name: 'Giới thiệu', exact: true }), '/gioi-thieu');
        await expect(headerQuote).toBeHidden();
        await tapPath(page, header.locator('.brand-mark'), '/');
        await tapPath(page, page.locator('.home-hero .btn--gold'), '/lien-he');
        await expect(page.locator('#inquiry-form')).toBeVisible();
        expect((await paint(page.locator('#inquiry-form button[type="submit"]'))).background).toBe(gold);
        return;
    }

    const menu = header.getByRole('navigation', { name: 'Điều hướng chính' });
    const current = menu.locator('[aria-current]');
    const marker = await paint(current);
    expect(marker.color).toBe(gold);
    expect(marker.shadow).not.toBe('none');
    const hover = await hoverPaint(menu.getByRole('link', { name: 'Giới thiệu', exact: true }));
    expectReadable(hover, 'mục menu chưa chọn');
    expect(hover).toMatchObject({ color: white, decoration: 'underline', underline: gold, shadow: 'none' });
    const currentHover = await hoverPaint(current);
    expect(currentHover.color).toBe(gold);
    expect(currentHover.shadow).toBe(marker.shadow);
    await page.mouse.move(1, 100);
    expect((await paint(current)).shadow).toBe(marker.shadow);
    await checkHoverGold(headerQuote, 'Nhận báo giá ở header');
    await checkHoverGold(page.locator('.home-hero .btn--gold'), 'Nhận báo giá ở đầu trang chủ');
    await checkHoverLink(page.locator('.home-hero .home-arrow'), 'Xem sản phẩm', true);

    await visit(page, '/lien-he');
    const footer = page.locator('.company-footer');
    for (const destination of ['tel:0962633855', 'tel:0945394388']) {
        await checkHoverLink(footer.locator('a[href="' + destination + '"]'), 'hotline ở footer', true);
    }
    await checkHoverLink(footer.getByRole('link', { name: 'Mở trong Google Maps' }), 'Maps ở footer', true);
    await checkHoverLink(page.locator('.contact-summary__map'), 'Maps trên nền sáng');
    await checkHoverLink(page.locator('.editorial-contact-link'), 'liên kết tư vấn trên nền xanh', true);
    await checkHoverGold(page.locator('#inquiry-form button[type="submit"]'), 'Gửi liên hệ');

    await visit(page, '/san-pham');
    const quote = page.locator('.product-card__quote').first();
    await checkHoverGold(quote, 'Nhận báo giá từ danh mục');
    await visit(page, new URL((await quote.getAttribute('href'))!, page.url()).href);
    await checkHoverGold(page.locator('#inquiry-form button[type="submit"]'), 'Gửi yêu cầu báo giá');
});

test('Bộ lọc, phân trang và vùng bấm thực của thẻ @interaction', async ({ page, context, laravel }, info) => {
    await protectRequests(context);
    const mobile = info.project.name === 'mobile-390';
    await visit(page, '/san-pham');
    const tabs = page.getByRole('navigation', { name: 'Nhóm sản phẩm' });
    const category = tabs.locator('a[href*="/san-pham/nhom/"]').first();
    if (mobile) {
        const path = new URL((await category.getAttribute('href'))!, page.url()).pathname;
        await tapPath(page, category, path);
        await expect(tabs.locator('[aria-current]')).toHaveAttribute('href', page.url());
        const link = page.locator('.product-card__cta').first();
        const detail = new URL((await link.getAttribute('href'))!, page.url()).pathname;
        await tapPath(page, link, detail);
        await expect(page.locator('#product-name')).toBeVisible();
    } else {
        await checkChoice(page, tabs.locator('[aria-current]'), category, 'nhóm sản phẩm');
        await checkHoverLink(page.locator('.product-card__cta').first(), 'Xem chi tiết sản phẩm');
        expect((await paint(page.locator('.product-card').first())).cursor).toBe('auto');
        const brick = page.locator('.product-card').filter({ has: page.getByRole('heading', { name: /Gạch.*AAC/i }) }).first();
        const detail = brick.locator('.product-card__cta');
        const path = new URL((await detail.getAttribute('href'))!, page.url()).pathname;
        await clickToPath(page, detail, path);
        await checkHoverLink(page.locator('.product-detail__breadcrumb a').first(), 'đường dẫn sản phẩm');
        await checkHoverGold(page.locator('.product-detail__variant-picker button'), 'Báo giá theo quy cách');
        await checkHoverGold(page.locator('a.product-detail__variant-cta').first(), 'Báo giá trong bảng quy cách');
        await visit(page, '/linh-vuc');
        await checkHoverLink(page.locator('.areas-card__link').first(), 'thẻ Lĩnh vực');
        await visit(page, '/tin-tuc');
        await checkHoverLink(page.locator('.editorial-card__action a').first(), 'thẻ Tin tức');
    }

    await visit(page, '/du-an');
    const filter = page.locator('.editorial-filters');
    const choice = filter.locator('a:not([aria-current])').first();
    if (mobile) {
        const href = new URL((await choice.getAttribute('href'))!, page.url());
        await choice.tap();
        await expect(page).toHaveURL(href.href);
        expect((await paint(filter.locator('[aria-current]'))).background).toBe(green);
    } else {
        await checkChoice(page, filter.locator('[aria-current]'), choice, 'bộ lọc Dự án');
        await checkHoverLink(page.locator('.editorial-card__action a').first(), 'thẻ Dự án');
    }

    const catalogue = laravel.origin + '/san-pham/nhom/phan-trang-kiem-thu';
    await visit(page, catalogue);
    const pagination = page.getByRole('navigation', { name: 'Phân trang danh sách sản phẩm' });
    const second = pagination.getByRole('link', { name: '2', exact: true });
    if (!mobile) await checkChoice(page, pagination.locator('[aria-current]'), second, 'phân trang');
    await (mobile ? second.tap() : second.click());
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(pagination.locator('[aria-current]')).toHaveText('2');
    expect((await paint(pagination.locator('[aria-current]'))).background).toBe(green);
});

async function expectKeyboardRing(page: Page, target: Locator, color: string): Promise<void> {
    await tabTo(page, target);
    const state = await paint(target);
    expect(state).toMatchObject({ outlineColor: color, outlineStyle: 'solid' });
    expect(state.outlineWidth).toBeGreaterThanOrEqual(2);
    expect(state.outlineRatio).toBeGreaterThanOrEqual(3);
}

test('Focus bằng bàn phím và màu lỗi giữ được khi hover @interaction @isolated', async ({ page, context, laravel }, info) => {
    await protectRequests(context, laravel.origin);
    const mobile = info.project.name === 'mobile-390';
    const contact = laravel.origin + '/lien-he';
    await visit(page, contact);
    await expectKeyboardRing(page, page.locator('.site-header .brand-mark'), gold);
    const form = page.locator('#inquiry-form');
    const name = form.locator('#field-name');
    const select = form.locator('#field-business-area');
    const message = form.locator('#field-message');
    await expectKeyboardRing(page, name, green);
    if (!mobile) {
        for (const [field, label] of [[name, 'Họ và tên'], [select, 'Lĩnh vực'], [message, 'Nội dung']] as const) {
            expectReadable(await hoverPaint(field), label);
        }
    }
    await select.locator('option').last().evaluate(option => { (option as HTMLOptionElement).value = 'khong-hop-le'; });
    await select.selectOption('khong-hop-le');
    const submit = form.getByRole('button', { name: 'Gửi liên hệ' });
    const [response] = await Promise.all([
        page.waitForResponse(result => result.url() === contact && result.request().method() === 'POST'),
        mobile ? submit.tap() : submit.click(),
    ]);
    expect(response.status()).toBe(422);
    await expect(form.locator('#error-name')).toBeVisible();
    await expect(form.locator('#error-business-area')).toBeVisible();
    for (const field of [name, select]) {
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        expect((await paint(field)).border).toBe('rgb(220, 38, 38)');
        if (!mobile) expect((await hoverPaint(field)).border).toBe('rgb(220, 38, 38)');
        await expectKeyboardRing(page, field, 'rgb(153, 27, 27)');
        expect((await paint(field)).border).toBe('rgb(220, 38, 38)');
    }
    if (!mobile) await checkHoverGold(submit, 'Gửi liên hệ sau lỗi nhập');
});

test('Về đầu trang xuất hiện phía trên Facebook khi cuộn', async ({ page, context }, info) => {
    await protectRequests(context);
    await visit(page, '/');
    const top = page.locator('[data-back-to-top]');
    await expect(top).toBeHidden();

    await page.evaluate(() => window.scrollTo(0, 750));
    await expect(top).toBeVisible();
    const facebook = page.locator('[data-contact-dock]').getByRole('link', { name: 'Xem fanpage Facebook' });
    await expect(facebook).toBeVisible();
    const buttonBox = (await top.boundingBox())!;
    const facebookBox = (await facebook.boundingBox())!;
    expect(buttonBox.x).toBe(facebookBox.x);
    expect(buttonBox.y + buttonBox.height).toBeLessThan(facebookBox.y);
    expect(buttonBox.width).toBeGreaterThanOrEqual(44);
    expect(buttonBox.height).toBeGreaterThanOrEqual(44);

    if (info.project.name === 'mobile-390') {
        await top.tap();
    } else {
        await top.focus();
        await page.keyboard.press('Enter');
    }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(top).toBeHidden();
    await expect(page.locator('.site-header .brand-mark')).toBeFocused();
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
});

test('Icon Facebook, Zalo và Messenger @interaction @isolated', async ({ page, context, laravel }, info) => {
    await protectRequests(context);
    const mobile = info.project.name === 'mobile-390';
    const dock = page.locator('[data-contact-dock]');
    await visit(page, '/');
    for (const icon of await dock.locator('[aria-disabled="true"]').all()) {
        const disabled = await paint(icon);
        expect(disabled).toMatchObject({ borderStyle: 'dashed', cursor: 'not-allowed' });
        await expect(icon.locator('img')).toHaveCSS('opacity', '1');
        if (mobile) {
            const box = (await icon.boundingBox())!;
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            await expect(page).toHaveURL(/\/$/);
        } else {
            const hovered = await hoverPaint(icon);
            expect(hovered.border).toBe(disabled.border);
            const hint = await icon.getAttribute('aria-describedby');
            await expect(icon.locator('#' + hint)).toBeVisible();
        }
    }

    await visit(page, laravel.origin + '/');
    const channels = dock.getByRole('link');
    await expect(channels).toHaveCount(3);
    for (const [index, url] of Object.values(fixtureChannels).entries()) {
        const icon = channels.nth(index);
        await expect(icon).toHaveAttribute('href', url);
        const baseline = await paint(icon);
        if (mobile) {
            await context.route(url, route => route.fulfill({ body: 'Đích kiểm thử UI', contentType: 'text/plain' }));
            const [target] = await Promise.all([page.waitForEvent('popup'), icon.tap()]);
            await expect(target).toHaveURL(url);
            await target.close();
            expect((await paint(icon)).border).toBe(baseline.border);
        } else {
            const hovered = await hoverPaint(icon);
            expect(hovered.border).toBe(green);
            expect(hovered.borderStyle).toBe('solid');
            expect(hovered.background).not.toBe(transparent);
        }
    }
    if (!mobile) {
        // Tab can scroll the page and reposition the dock, so finish pointer checks first.
        await page.mouse.move(1, 120);
        for (const icon of await channels.all()) {
            await expectKeyboardRing(page, icon, green);
            expect((await paint(icon)).border).toBe(green);
        }
    }
});
