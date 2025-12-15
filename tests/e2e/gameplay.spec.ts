import { test, expect, Page } from '@playwright/test';

// Helper function to wait for game to be ready
async function waitForGame(page: Page) {
  await page.waitForSelector('#main-menu:not(.hidden)', { timeout: 10000 });
}

// Helper to start a game with test mode
async function startTestGame(page: Page) {
  // Navigate with test mode enabled
  await page.goto('/?test=1');
  await waitForGame(page);
  
  // Click play button
  await page.click('#btn-play');
  
  // Wait for click-to-start overlay
  await page.waitForSelector('#click-to-start:not(.hidden)', { timeout: 5000 });
  
  // Click to start and lock pointer (in test mode, we skip actual pointer lock)
  await page.click('#click-to-start');
  
  // Wait for HUD to be visible
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 5000 });
}

test.describe('Arena Shooter 3D', () => {
  test.describe('Main Menu', () => {
    test('should display main menu on load', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      // Check main menu elements are visible
      await expect(page.locator('.game-title')).toBeVisible();
      await expect(page.locator('#btn-play')).toBeVisible();
      await expect(page.locator('#btn-settings')).toBeVisible();
      await expect(page.locator('#btn-controls')).toBeVisible();
      await expect(page.locator('#btn-credits')).toBeVisible();
    });

    test('should navigate to settings menu', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      await page.click('#btn-settings');
      
      await expect(page.locator('#settings-menu')).not.toHaveClass(/hidden/);
      await expect(page.locator('#setting-sensitivity')).toBeVisible();
      await expect(page.locator('#setting-volume')).toBeVisible();
      await expect(page.locator('#setting-fov')).toBeVisible();
    });

    test('should navigate to controls menu', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      await page.click('#btn-controls');
      
      await expect(page.locator('#controls-menu')).not.toHaveClass(/hidden/);
      await expect(page.locator('.controls-container')).toBeVisible();
    });

    test('should navigate to credits menu', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      await page.click('#btn-credits');
      
      await expect(page.locator('#credits-menu')).not.toHaveClass(/hidden/);
      await expect(page.locator('.credits-container')).toBeVisible();
    });

    test('should navigate back from settings', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      await page.click('#btn-settings');
      await page.click('#btn-settings-back');
      
      await expect(page.locator('#main-menu')).not.toHaveClass(/hidden/);
      await expect(page.locator('#settings-menu')).toHaveClass(/hidden/);
    });
  });

  test.describe('Settings Persistence', () => {
    test('should save and load settings', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      // Go to settings
      await page.click('#btn-settings');
      
      // Change sensitivity
      await page.locator('#setting-sensitivity').fill('2');
      await page.locator('#setting-sensitivity').dispatchEvent('input');
      
      // Change volume
      await page.locator('#setting-volume').fill('0.5');
      await page.locator('#setting-volume').dispatchEvent('input');
      
      // Go back
      await page.click('#btn-settings-back');
      
      // Reload page
      await page.reload();
      await waitForGame(page);
      
      // Go to settings again
      await page.click('#btn-settings');
      
      // Verify values persisted
      const sensitivityValue = await page.locator('#setting-sensitivity').inputValue();
      const volumeValue = await page.locator('#setting-volume').inputValue();
      
      expect(sensitivityValue).toBe('2');
      expect(volumeValue).toBe('0.5');
    });
  });

  test.describe('Game Start', () => {
    test('should show click-to-start overlay after clicking play', async ({ page }) => {
      await page.goto('/');
      await waitForGame(page);
      
      await page.click('#btn-play');
      
      await expect(page.locator('#click-to-start')).not.toHaveClass(/hidden/);
    });

    test('should show HUD after starting game', async ({ page }) => {
      await startTestGame(page);
      
      // Verify HUD elements
      await expect(page.locator('#hud')).not.toHaveClass(/hidden/);
      await expect(page.locator('.hud-health')).toBeVisible();
      await expect(page.locator('.hud-ammo')).toBeVisible();
      await expect(page.locator('#score-value')).toBeVisible();
      await expect(page.locator('#wave-value')).toBeVisible();
    });
  });

  test.describe('In-Game', () => {
    test('should display initial game state', async ({ page }) => {
      await startTestGame(page);
      
      // Check initial values
      const healthText = await page.locator('#health-text').textContent();
      const ammoText = await page.locator('#ammo-current').textContent();
      const scoreText = await page.locator('#score-value').textContent();
      const waveText = await page.locator('#wave-value').textContent();
      
      expect(healthText).toBe('100');
      expect(ammoText).toBe('30'); // Rifle magazine size
      expect(scoreText).toBe('0');
      expect(waveText).toBe('1');
    });

    test('should show pause menu on ESC key', async ({ page }) => {
      await startTestGame(page);
      
      // Press ESC to pause
      await page.keyboard.press('Escape');
      
      // Check pause menu is visible
      await expect(page.locator('#pause-menu')).not.toHaveClass(/hidden/);
      await expect(page.locator('#btn-resume')).toBeVisible();
      await expect(page.locator('#btn-quit')).toBeVisible();
    });

    test('should resume game from pause menu', async ({ page }) => {
      await startTestGame(page);
      
      // Press ESC to pause
      await page.keyboard.press('Escape');
      
      // Wait for pause menu
      await expect(page.locator('#pause-menu')).not.toHaveClass(/hidden/);
      
      // Click resume
      await page.click('#btn-resume');
      
      // Pause menu should be hidden
      await expect(page.locator('#pause-menu')).toHaveClass(/hidden/);
    });

    test('should return to main menu from pause', async ({ page }) => {
      await startTestGame(page);
      
      // Press ESC to pause
      await page.keyboard.press('Escape');
      
      // Click quit to menu
      await page.click('#btn-quit');
      
      // Should be back at main menu
      await expect(page.locator('#main-menu')).not.toHaveClass(/hidden/);
    });
  });

  test.describe('Game Over', () => {
    test('should show game over screen when player dies', async ({ page }) => {
      await startTestGame(page);
      
      // In test mode, press K to instant kill player
      await page.keyboard.press('k');
      
      // Wait for game over screen
      await expect(page.locator('#gameover-screen')).not.toHaveClass(/hidden/, { timeout: 5000 });
      
      // Verify game over elements
      await expect(page.locator('#final-score')).toBeVisible();
      await expect(page.locator('#final-wave')).toBeVisible();
      await expect(page.locator('#btn-restart')).toBeVisible();
      await expect(page.locator('#btn-gameover-menu')).toBeVisible();
    });

    test('should restart game from game over screen', async ({ page }) => {
      await startTestGame(page);
      
      // Kill player
      await page.keyboard.press('k');
      
      // Wait for game over
      await expect(page.locator('#gameover-screen')).not.toHaveClass(/hidden/, { timeout: 5000 });
      
      // Click restart
      await page.click('#btn-restart');
      
      // HUD should be visible again
      await expect(page.locator('#hud')).not.toHaveClass(/hidden/);
      await expect(page.locator('#gameover-screen')).toHaveClass(/hidden/);
    });

    test('should return to main menu from game over screen', async ({ page }) => {
      await startTestGame(page);
      
      // Kill player
      await page.keyboard.press('k');
      
      // Wait for game over
      await expect(page.locator('#gameover-screen')).not.toHaveClass(/hidden/, { timeout: 5000 });
      
      // Click back to menu
      await page.click('#btn-gameover-menu');
      
      // Should be at main menu
      await expect(page.locator('#main-menu')).not.toHaveClass(/hidden/);
    });
  });

  test.describe('HUD Updates', () => {
    test('should display crosshair', async ({ page }) => {
      await startTestGame(page);
      
      await expect(page.locator('.crosshair')).toBeVisible();
      await expect(page.locator('.crosshair-dot')).toBeVisible();
    });

    test('should display weapon name', async ({ page }) => {
      await startTestGame(page);
      
      const weaponName = await page.locator('#weapon-name').textContent();
      expect(weaponName).toBe('RIFLE');
    });
  });

  test.describe('Wave Announcement', () => {
    test('should show wave announcement at game start', async ({ page }) => {
      await page.goto('/?test=1');
      await waitForGame(page);
      
      await page.click('#btn-play');
      await page.waitForSelector('#click-to-start:not(.hidden)');
      await page.click('#click-to-start');
      
      // Wave announcement should appear briefly
      // Wait a bit for it to show up
      await page.waitForTimeout(500);
      
      // Check wave value in HUD (should be 1)
      const waveText = await page.locator('#wave-value').textContent();
      expect(waveText).toBe('1');
    });
  });
});

