import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { test as base } from '@playwright/test';

const runFile = promisify(execFile);
const router = fileURLToPath(new URL('../../fixture/laravel.php', import.meta.url));
export const fixtureChannels = {
    facebook: 'https://www.facebook.com/bani-ui-fixture',
    zalo: 'https://zalo.me/bani-ui-fixture',
    messenger: 'https://m.me/bani-ui-fixture-messenger',
};

interface LaravelFixture {
    origin: string;
    staffPassword: string;
    countInquiries: (submissionToken: string) => Promise<number>;
}

async function freePort(): Promise<number> {
    return new Promise((resolvePort, reject) => {
        const server = createServer().once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const address = server.address();
            server.close(error => {
                if (error) reject(error);
                else if (typeof address === 'object' && address) resolvePort(address.port);
                else reject(new Error('Không lấy được cổng cho Laravel kiểm thử.'));
            });
        });
    });
}

async function stop(child: ChildProcess): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
    const stopped = new Promise<void>(done => child.once('exit', () => done()));
    child.kill();
    await stopped;
}

export const test = base.extend<{}, { laravel: LaravelFixture; cataloguePages: boolean }>({
    cataloguePages: [false, { scope: 'worker', option: true }],
    laravel: [async ({ cataloguePages }, use) => {
        const website = resolve(process.env.BANI_APP_DIR ?? '../bani-codex');
        const php = process.env.PHP_BIN ?? (process.platform === 'win32' ? 'E:/xampp/php/php.exe' : 'php');
        const run = (await mkdtemp(join(tmpdir(), 'bani-ui-laravel-'))).replaceAll('\\', '/');
        let child: ChildProcess | undefined;
        let smtp: { port: number; close(): Promise<void> } | undefined;

        try {
            const port = await freePort();
            const origin = 'http://127.0.0.1:' + port;
            const token = randomBytes(24).toString('hex');
            await Promise.all([
                writeFile(run + '/fixture.sqlite', '', { flag: 'wx' }),
                ...['app/private', 'framework/cache/data', 'framework/sessions', 'framework/views', 'logs']
                    .map(directory => mkdir(run + '/storage/' + directory, { recursive: true })),
            ]);
            if (process.env.BANI_UI_TEST_SMTP === '1') {
                const moduleUrl = pathToFileURL(join(website, 'tests/Support/smtp.mjs')).href;
                const { startTestSmtp } = await import(moduleUrl);
                smtp = await startTestSmtp('sales@example.test', process.env.BANI_TEST_SMTP_REPORT);
            }
            const env: NodeJS.ProcessEnv = {
                ...process.env,
                BANI_UI_APP_DIR: website,
                BANI_UI_FIXTURE_DIR: run,
                BANI_UI_TOKEN: token,
                BANI_UI_CATALOGUE_PAGES: cataloguePages ? '1' : '0',
                APP_ENV: 'local',
                APP_URL: origin,
                ASSET_URL: '',
                APP_DEBUG: 'false',
                APP_KEY: 'base64:' + randomBytes(32).toString('base64'),
                APP_PREVIOUS_KEYS: '',
                APP_CONFIG_CACHE: run + '/config.php',
                APP_SERVICES_CACHE: run + '/services.php',
                APP_PACKAGES_CACHE: run + '/packages.php',
                APP_EVENTS_CACHE: run + '/events.php',
                APP_ROUTES_CACHE: run + '/routes.php',
                APP_MAINTENANCE_DRIVER: 'file',
                DB_CONNECTION: 'sqlite',
                DB_DATABASE: run + '/fixture.sqlite',
                DB_URL: '',
                SESSION_DRIVER: 'file',
                SESSION_COOKIE: 'bani_ui_' + port,
                SESSION_DOMAIN: '',
                SESSION_SECURE_COOKIE: 'false',
                CACHE_STORE: 'file',
                CACHE_STORAGE_PATH: run + '/storage/framework/cache/data',
                VIEW_COMPILED_PATH: run + '/storage/framework/views',
                FILESYSTEM_DISK: 'local',
                QUEUE_CONNECTION: 'sync',
                MAIL_MAILER: smtp ? 'smtp' : 'array',
                BANI_UI_SMTP_PORT: smtp ? String(smtp.port) : '',
                MAIL_SCHEME: 'smtp',
                MAIL_HOST: '127.0.0.1',
                MAIL_PORT: smtp ? String(smtp.port) : '',
                MAIL_URL: '(null)',
                MAIL_USERNAME: '',
                MAIL_PASSWORD: '',
                MAIL_FROM_ADDRESS: 'sales@example.test',
                LOG_CHANNEL: 'single',
                BCRYPT_ROUNDS: '4',
                BANI_FACEBOOK_URL: fixtureChannels.facebook,
                BANI_MESSENGER_URL: fixtureChannels.messenger,
                BANI_ZALO_URL: fixtureChannels.zalo,
            };
            delete env.PHP_CLI_SERVER_WORKERS;
            const options = { cwd: website, env, windowsHide: true, timeout: 15_000 };
            await runFile(php, [router, 'init'], options);

            let diagnostics = '';
            let started = false;
            child = spawn(php, ['-S', '127.0.0.1:' + port, '-t', 'public', router], {
                cwd: website, env, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
            });
            child.on('error', error => { diagnostics += error.message; });
            child.stderr?.on('data', bytes => { diagnostics = (diagnostics + bytes).slice(0, 4000); });
            for (let attempt = 0; attempt < 40 && child.exitCode === null; attempt += 1) {
                const result = await fetch(origin + '/__bani-ui-fixture', { signal: AbortSignal.timeout(350) }).catch(() => null);
                if (result?.ok && await result.text() === token) {
                    started = true;
                    break;
                }
                if (result && result.status >= 500) {
                    await delay(50);
                    break;
                }
                await delay(150);
            }
            if (!started) throw new Error('Không xác minh được Laravel SQLite riêng.\n' + diagnostics);

            await use({
                origin,
                staffPassword: token,
                countInquiries: async submissionToken => {
                    const { stdout } = await runFile(php, [router, 'count', submissionToken], options);
                    const count = Number(stdout.trim());
                    if (!Number.isSafeInteger(count)) throw new Error('SQLite fixture trả số lượng không hợp lệ.');
                    return count;
                },
            });
        } finally {
            if (child) await stop(child);
            if (smtp) await smtp.close();
            await rm(run, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
        }
    }, { scope: 'worker', timeout: 30_000 }],
});

export { expect } from '@playwright/test';
