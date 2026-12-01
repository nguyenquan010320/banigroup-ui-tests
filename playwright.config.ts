import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    fullyParallel: true,
    workers: 2,
    timeout: 45_000,
    outputDir: 'test-results',
    reporter: [
        ['list', { printSteps: false }],
        ['html', { open: 'never' }],
        ['json', { outputFile: 'artifacts/run.json' }],
    ],
    snapshotPathTemplate: '{testDir}/visual/baselines/{projectName}/{arg}{ext}',
    updateSnapshots: 'none',
    use: {
        baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:8091',
        browserName: 'chromium',
        channel: process.env.PW_CHANNEL || undefined,
        deviceScaleFactor: 1,
        serviceWorkers: 'block',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
    projects: [
        { name: 'desktop-1280', use: { viewport: { width: 1280, height: 900 } } },
        { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    ],
});
