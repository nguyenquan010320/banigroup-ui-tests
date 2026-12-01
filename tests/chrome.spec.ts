import { expect, test } from '@playwright/test';
import { noDockOverSubmit, protectRequests, visit } from './support/browser.js';
import { assertFooterAndChannels } from './support/contact.js';

test.beforeEach(async ({ context }) => protectRequests(context));

for (const path of ['/', '/lien-he']) {
    test('Footer và kênh liên hệ tại ' + path, async ({ page }) => {
        await visit(page, path);
        await assertFooterAndChannels(page, process.env.PUBLIC_MODE === 'production' ? 'production' : 'local', {
            facebook: process.env.EXPECTED_FACEBOOK_URL,
            zalo: process.env.EXPECTED_ZALO_URL,
            messenger: process.env.EXPECTED_MESSENGER_URL,
        }, {
            url: process.env.EXPECTED_MAPS_URL,
            embed: process.env.EXPECT_MAPS_EMBED !== '0',
        });
        if (path === '/lien-he') await noDockOverSubmit(page.locator('#inquiry-form button[type="submit"]'));
    });
}

test('Công ty thành viên trên trang chủ theo dữ liệu công khai', async ({ page }) => {
    await visit(page, '/');
    const members = page.locator('#cong-ty-thanh-vien');
    const state = process.env.MEMBER_STATE ?? (process.env.PUBLIC_MODE === 'production' ? 'hidden' : 'demo');
    if (state === 'hidden') {
        await expect(members).toHaveCount(0);
        return;
    }
    await expect(members.getByRole('heading', { name: 'Công ty thành viên' })).toBeVisible();
    if (state === 'demo') {
        await expect(members.getByText('Bố cục minh họa')).toBeVisible();
        await expect(members.getByRole('listitem')).toHaveCount(4);
        for (const letter of ['A', 'B', 'C', 'D']) {
            const logo = members.getByRole('img', { name: 'Logo Đơn vị minh họa ' + letter });
            await logo.scrollIntoViewIfNeeded();
            await expect.poll(() => logo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        }
    } else {
        expect(state, 'MEMBER_STATE nhận demo, hidden hoặc published').toBe('published');
        await expect(members.getByText('Bố cục minh họa')).toHaveCount(0);
        expect(await members.getByRole('listitem').count()).toBeGreaterThan(0);
    }
});
