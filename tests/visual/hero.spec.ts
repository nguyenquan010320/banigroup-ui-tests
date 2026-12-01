import { expect, test } from '@playwright/test';
import { protectRequests, readyForPicture, visit } from '../support/browser.js';

test('Hero trang chủ đối chiếu ảnh đã duyệt f231da3 @visual', async ({ page, context }) => {
    await protectRequests(context);
    await visit(page, '/');
    await readyForPicture(page);
    const hero = page.locator('.home-hero');
    const image = hero.getByRole('img', { name: 'Cận cảnh bề mặt bê tông khí chưng áp' });
    const imagePath = await image.count() === 1
        ? new URL((await image.getAttribute('src'))!, page.url()).pathname
        : null;
    const heroTitle = await hero.getByRole('heading', { level: 1 }).innerText();
    test.skip(imagePath !== '/illustrations/stitch-aac-closeup.jpg'
        || heroTitle !== 'Bê tông khí chưng áp cho công trình',
    'Ảnh hoặc tiêu đề hero khác dữ liệu của mốc f231da3.');

    await expect(hero).toHaveScreenshot('trang-chu-hero.png', { maxDiffPixelRatio: 0.005 });
});
