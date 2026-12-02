import { expect, type Page } from '@playwright/test';

const defaultMaps = 'https://maps.app.goo.gl/HwCVCSU2NeFNGJm38';
const channelLabels = {
    facebook: 'Xem fanpage Facebook',
    zalo: 'Liên hệ qua Zalo',
    messenger: 'Nhắn tin qua Messenger',
};

type Channel = keyof typeof channelLabels;
export type Channels = Partial<Record<Channel, string>>;

export async function assertFooterAndChannels(
    page: Page,
    mode: 'local' | 'production',
    urls: Channels,
    maps: { url?: string; embed?: boolean } = {},
): Promise<void> {
    const footer = page.locator('footer.company-footer');
    await expect(footer.getByRole('link', { name: '09 6263 3855' })).toHaveAttribute('href', 'tel:0962633855');
    await expect(footer.getByRole('link', { name: '0945 394 388' })).toHaveAttribute('href', 'tel:0945394388');
    const map = footer.getByRole('link', { name: 'Mở trong Google Maps' });
    await expect(map).toBeVisible();
    await expect(map).toHaveAttribute('href', maps.url ?? defaultMaps);
    const mapGroup = map.locator('..');
    const mapFrame = mapGroup.locator('iframe');
    const showMap = mapGroup.getByRole('button', { name: 'Xem bản đồ' });
    await expect(mapFrame).toHaveCount(0);
    await expect(mapGroup.getByText(/85 Âu Cơ/)).toBeVisible();
    if (maps.embed === false) {
        await expect(showMap).toHaveCount(0);
    } else {
        await expect(showMap).toHaveAttribute('aria-expanded', 'false');
        await showMap.click();
        await expect(mapFrame).toBeVisible();
        await expect(mapFrame).toHaveAttribute('src', /^https:\/\/www\.google\.com\/maps\/embed\?/);
        const hideMap = mapGroup.getByRole('button', { name: 'Ẩn bản đồ' });
        await expect(hideMap).toHaveAttribute('aria-expanded', 'true');
        await hideMap.click();
        await expect(mapFrame).toBeHidden();
    }

    const fanpage = footer.getByRole('region', { name: 'Fanpage Facebook' });
    if (urls.facebook || mode === 'local') {
        await expect(fanpage).toBeVisible();
        const [mapBox, pageBox] = await Promise.all([mapGroup.boundingBox(), fanpage.boundingBox()]);
        if (page.viewportSize()!.width === 390) {
            expect(pageBox!.y).toBeGreaterThanOrEqual(mapBox!.y + mapBox!.height);
        } else {
            expect(pageBox!.x).toBeGreaterThanOrEqual(mapBox!.x + mapBox!.width);
            expect(Math.abs(pageBox!.y - mapBox!.y)).toBeLessThan(2);
        }
        if (urls.facebook) {
            const direct = fanpage.getByRole('link', { name: 'Xem trên Facebook' });
            await expect(direct).toBeVisible();
            await expect(direct).toHaveAttribute('href', urls.facebook);
            await direct.click({ trial: true });
            const frame = fanpage.locator('iframe');
            await expect(frame).toBeVisible();
            const embed = new URL((await frame.getAttribute('src'))!);
            expect(embed.origin + embed.pathname).toBe('https://www.facebook.com/plugins/page.php');
            expect(embed.searchParams.get('href')).toBe(urls.facebook);
        } else {
            await expect(fanpage.getByText('Chưa cấu hình fanpage Facebook')).toBeVisible();
            await expect(fanpage.locator('a, iframe')).toHaveCount(0);
        }
    } else {
        await expect(fanpage).toHaveCount(0);
    }

    await map.click({ trial: true });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const dock = page.locator('[data-contact-dock]');
    const icons = dock.locator('.contact-dock__icon');
    const activeChannels = (Object.keys(channelLabels) as Channel[]).filter(channel => mode === 'local' || urls[channel]);
    await expect(icons).toHaveCount(activeChannels.length);
    for (const [index, channel] of activeChannels.entries()) {
        const icon = icons.nth(index);
        await expect(icon).toHaveAttribute('aria-label', channelLabels[channel]);
        const size = await icon.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(44);
        expect(size?.height).toBeGreaterThanOrEqual(44);
        if (urls[channel]) {
            await expect(icon).toHaveAttribute('href', urls[channel]!);
            await expect(icon).not.toHaveAttribute('aria-disabled', 'true');
        } else {
            await expect(icon).toHaveAttribute('aria-disabled', 'true');
            await expect(icon).not.toHaveAttribute('href', /.+/);
            const hint = await icon.getAttribute('aria-describedby');
            expect(hint).toBeTruthy();
            await expect(dock.locator('#' + hint)).toHaveText('Chưa cấu hình liên kết');
        }
    }
}
