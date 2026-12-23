import { defineConfig, devices } from '@playwright/test';

// Runs against the built site (`pnpm build` first). CI uses Chromium only.
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4321', trace: 'retain-on-failure' },
  // Club editing and the roster change shared seed data, so they run after everything else,
  // and the roster (which replaces everyone's access) runs last.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /(club-edit|admin-clubs|transition-execs|admin-recipients|admin-people)\.spec\.ts/ },
    { name: 'club-edit', use: { ...devices['Desktop Chrome'] }, testMatch: /club-edit\.spec\.ts/, dependencies: ['chromium'] },
    { name: 'roster', use: { ...devices['Desktop Chrome'] }, testMatch: /admin-clubs\.spec\.ts/, dependencies: ['club-edit'] },
    // Applying a transition report adds a page editor, which would change the roster test's counts.
    { name: 'transition', use: { ...devices['Desktop Chrome'] }, testMatch: /transition-execs\.spec\.ts/, dependencies: ['roster'] },
    // Empties a booking list for a moment, so nothing else runs alongside it.
    { name: 'recipients', use: { ...devices['Desktop Chrome'] }, testMatch: /admin-recipients\.spec\.ts/, dependencies: ['transition'] },
    // Changes roles and removes seed accounts, so it runs after everything else.
    { name: 'people', use: { ...devices['Desktop Chrome'] }, testMatch: /admin-people\.spec\.ts/, dependencies: ['recipients'] },
  ],
  webServer: {
    command: 'pnpm exec wrangler pages dev dist --port 4321',
    url: 'http://localhost:4321/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
