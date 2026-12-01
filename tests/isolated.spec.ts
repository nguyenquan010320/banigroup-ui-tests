import { type Locator } from '@playwright/test';
import { expect, fixtureChannels, test } from './support/fixture.js';
import { assertFooterAndChannels } from './support/contact.js';
import { capture, checkMainLinks, clickToPath, noDockOverSubmit, noHorizontalOverflow, protectRequests, visit } from './support/browser.js';

async function fields(form: Locator): Promise<Record<string, string>> {
    return form.evaluate(node => Object.fromEntries(
        Array.from(new FormData(node as HTMLFormElement), ([key, value]) => [key, String(value)]),
    ));
}

test('Liên hệ: giữ lĩnh vực & ghi chú sau 422, gửi lại, xác nhận và chống gửi trùng @isolated', async ({ page, context, browser, laravel }, info) => {
    await protectRequests(context, laravel.origin);
    const path = '/lien-he';
    await visit(page, laravel.origin + path);
    const form = page.locator('#inquiry-form');
    const name = 'Khách kiểm thử UI ' + info.project.name;
    const note = 'Ghi chú kiểm thử.\nĐề nghị phản hồi về hạng mục nội thất.';
    const email = 'khach-' + info.project.name + '@example.test';
    const area = form.locator('#field-business-area');
    await expect(area.locator('option')).toHaveText(['Không chọn lĩnh vực', 'Nội thất']);
    const areaValue = await area.selectOption({ label: 'Nội thất' });
    await form.locator('#field-name').fill(name);
    await form.locator('#field-message').fill(note);
    const submit = form.getByRole('button', { name: 'Gửi liên hệ' });
    await noDockOverSubmit(submit);

    const [invalid] = await Promise.all([
        page.waitForResponse(response => response.url() === laravel.origin + path && response.request().method() === 'POST'),
        submit.click(),
    ]);
    expect(invalid.status()).toBe(422);
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await expect(form.locator('#error-contact')).toBeVisible();
    await expect(form.locator('#field-name')).toHaveValue(name);
    await expect(form.locator('#field-message')).toHaveValue(note);
    await expect(area).toHaveValue(areaValue[0]);
    await noHorizontalOverflow(page);
    await capture(page, info, 'lien-he-loi-422');

    await form.locator('#field-contact').fill(email);
    const payload = await fields(form);
    const submissionToken = payload.submission_token;
    expect(await laravel.countInquiries(submissionToken)).toBe(0);
    const [accepted] = await Promise.all([
        page.waitForResponse(response => response.url() === laravel.origin + path && response.request().method() === 'POST'),
        submit.click(),
    ]);
    expect(accepted.status()).toBe(303);
    await expect(page).toHaveURL(/\/yeu-cau\/da-tiep-nhan\/[^/]+$/);
    await expect(page.getByRole('heading', { name: 'Bani Group đã nhận yêu cầu của bạn' })).toBeVisible();
    const codeLocator = page.locator('.editorial-code strong');
    await expect(codeLocator).toHaveText(/^BG-\d+$/);
    const code = await codeLocator.innerText();
    const receipt = page.url();
    await visit(page, receipt);
    await expect(codeLocator).toHaveText(code);
    await noHorizontalOverflow(page);
    await capture(page, info, 'xac-nhan');
    await checkMainLinks(page);
    await clickToPath(page, page.getByRole('link', { name: 'Quay lại sản phẩm' }), '/san-pham');

    const repeated = await page.request.post(laravel.origin + path, { form: payload, maxRedirects: 0 });
    expect(repeated.status()).toBe(303);
    expect(new URL(repeated.headers().location, laravel.origin).href).toBe(receipt);
    expect(await laravel.countInquiries(submissionToken)).toBe(1);

    const anonymous = await browser.newPage();
    try {
        await protectRequests(anonymous.context());
        await visit(anonymous, receipt, 404);
    } finally {
        await anonymous.close();
    }

    await visit(page, laravel.origin + '/quan-tri/dang-nhap');
    await page.locator('input[name="email"]').fill('sales@example.test');
    await page.locator('input[name="password"]').fill(laravel.staffPassword);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).not.toHaveURL(/dang-nhap/);
    await visit(page, laravel.origin + '/quan-tri/yeu-cau');
    const row = page.locator('.inbox-table tbody tr:visible, .inbox-card:visible').filter({ hasText: code });
    await expect(row).toHaveCount(1);
    await row.getByRole('link', { name: /^(Mở|Xem) chi tiết$/ }).click();
    await expect(page.getByRole('heading', { name: 'Yêu cầu ' + code })).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    const message = page.getByText(/Ghi chú kiểm thử\./);
    await expect(message).toBeVisible();
    expect((await message.textContent())?.trim()).toBe('Lĩnh vực quan tâm: Nội thất\n\n' + note);
});

test('Liên hệ: lỗi lưu 503 giữ thông tin và không tạo yêu cầu @isolated', async ({ page, context, laravel }, info) => {
    await protectRequests(context, laravel.origin);
    const url = laravel.origin + '/lien-he';
    await visit(page, url);
    const form = page.locator('#inquiry-form');
    await form.locator('#field-name').fill('Khách mô phỏng lỗi');
    await form.locator('#field-contact').fill('loi-luu@example.test');
    await form.locator('#field-message').fill('Ghi chú khi lưu gián đoạn.');
    const token = await form.locator('input[name="submission_token"]').inputValue();
    await page.setExtraHTTPHeaders({ 'X-Bani-UI-Fault': 'inquiry-insert' });
    const [result] = await Promise.all([
        page.waitForResponse(response => response.url() === url && response.request().method() === 'POST'),
        form.getByRole('button', { name: 'Gửi liên hệ' }).click(),
    ]);
    expect(result.status()).toBe(503);
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Gửi yêu cầu gặp gián đoạn' })).toBeVisible();
    await expect(form.locator('#field-contact')).toHaveValue('loi-luu@example.test');
    await expect(form.locator('#field-message')).toHaveValue('Ghi chú khi lưu gián đoạn.');
    expect(await laravel.countInquiries(token)).toBe(0);
    await noHorizontalOverflow(page);
    await capture(page, info, 'lien-he-loi-luu-503');
});

test('Thành viên công khai và ba URL liên hệ khác nhau @isolated', async ({ page, context, laravel }, info) => {
    await protectRequests(context, laravel.origin);
    await visit(page, laravel.origin + '/');
    const members = page.locator('#cong-ty-thanh-vien');
    await expect(members.getByRole('listitem')).toHaveCount(1);
    await expect(members.getByRole('link', { name: 'Thành viên công khai kiểm thử' })).toHaveAttribute('href', 'https://member.example.test');
    await expect(members.getByText('Thành viên ẩn kiểm thử')).toHaveCount(0);
    await expect(members.getByText('Bố cục minh họa')).toHaveCount(0);
    await capture(page, info, 'thanh-vien-kich-hoat-fanpage-fixture');
    await assertFooterAndChannels(page, 'local', fixtureChannels);
    await context.route(fixtureChannels.facebook, route => route.fulfill({
        contentType: 'text/html',
        body: '<title>Fanpage kiểm thử</title>',
    }));
    const [fanpage] = await Promise.all([
        page.waitForEvent('popup'),
        page.locator('[data-contact-dock] a[href="' + fixtureChannels.facebook + '"]').click(),
    ]);
    await expect(fanpage).toHaveURL(fixtureChannels.facebook);
    await expect(page.locator('[data-page-loader]')).toBeHidden();
    await fanpage.close();
});
