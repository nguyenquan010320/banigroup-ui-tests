import { expect, type Locator, type Page } from '@playwright/test';

export async function paint(locator: Locator) {
    return locator.evaluate(element => {
        type Color = [number, number, number, number];
        const rgba = (value: string): Color => {
            const components = value.match(/[\d.]+/g)?.map(Number);
            if (!components || components.length < 3) throw new Error('Màu CSS không đo được: ' + value);
            const [r, g, b, a = 1] = components;
            return [r / 255, g / 255, b / 255, a];
        };
        const blend = (front: Color, back: Color): Color => {
            const a = front[3] + back[3] * (1 - front[3]);
            const channel = (i: number) => a
                ? (front[i] * front[3] + back[i] * back[3] * (1 - front[3])) / a
                : 0;
            return [channel(0), channel(1), channel(2), a];
        };
        const surface = (from: Element | null) => {
            let background: Color = [0, 0, 0, 0];
            const images: string[] = [];
            for (let layer = from; layer && background[3] < 1; layer = layer.parentElement) {
                const style = getComputedStyle(layer);
                if (style.backgroundImage !== 'none') images.push(style.backgroundImage);
                background = blend(background, rgba(style.backgroundColor));
            }
            return { rgb: blend(background, [1, 1, 1, 1]), images };
        };
        const luminance = (color: Color) => color.slice(0, 3)
            .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
            .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
        const ratio = (ink: string, background: Color) => {
            const values = [luminance(blend(rgba(ink), background)), luminance(background)];
            return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
        };
        const style = getComputedStyle(element);
        const background = surface(element);
        const surroundings = surface(element.parentElement);
        const size = parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 18.66 && parseInt(style.fontWeight, 10) >= 700);
        const box = element.getBoundingClientRect();
        return {
            color: style.color,
            background: style.backgroundColor,
            decoration: style.textDecorationLine,
            underline: style.textDecorationColor,
            border: style.borderTopColor,
            borderStyle: style.borderTopStyle,
            shadow: style.boxShadow,
            outlineColor: style.outlineColor,
            outlineStyle: style.outlineStyle,
            outlineWidth: parseFloat(style.outlineWidth),
            outlineRatio: ratio(style.outlineColor, surroundings.rgb),
            cursor: style.cursor,
            contrast: ratio(style.color, background.rgb),
            minimum: large ? 3 : 4.5,
            images: background.images,
            shape: [box.width, box.height, style.transform],
        };
    });
}

export function expectReadable(state: Awaited<ReturnType<typeof paint>>, name: string): void {
    expect(state.images, 'Bề mặt của ' + name + ' phải đo được bằng màu CSS').toEqual([]);
    expect(state.contrast, 'Tương phản thực tế của ' + name).toBeGreaterThanOrEqual(state.minimum);
}

export async function hoverPaint(target: Locator) {
    await target.scrollIntoViewIfNeeded();
    await target.evaluate(async element => {
        element.getBoundingClientRect();
        await document.fonts.ready;
    });
    const before = await paint(target);
    await target.hover();
    await target.evaluate(async element => {
        await Promise.allSettled(element.getAnimations().map(animation => animation.finished));
    });
    const hovered = await paint(target);
    expect(hovered.shape, 'Hover giữ kích thước và vị trí tương đối').toEqual(before.shape);
    return hovered;
}

export async function tabTo(page: Page, target: Locator): Promise<void> {
    for (let step = 0; step < 95; step += 1) {
        await page.keyboard.press('Tab');
        if (await target.evaluate(element => element.matches(':focus-visible'))) return;
    }
    await expect(target).toBeFocused();
}
