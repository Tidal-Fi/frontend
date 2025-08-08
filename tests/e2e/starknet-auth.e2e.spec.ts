import { test, expect, Page } from '@playwright/test';

// Mock wallet interface for testing
interface MockStarknetWallet {
  id: string;
  name: string;
  version: string;
  isConnected: boolean;
  account?: {
    address: string;
  };
  provider: any;
  request: (args: { type: string; params?: any }) => Promise<any>;
}

// Test configuration
const TEST_CONFIG = {
  baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000',
  apiBaseURL: process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:4000',
  timeout: 30000,
  mockWalletData: {
    address: '0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123',
    publicKey: '0x456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123456abc',
    signature: {
      r: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      s: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321'
    }
  }
};

test.describe('Starknet Wallet Authentication E2E', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    
    // Mock the Starknet wallet interface
    await page.addInitScript(() => {
      // Mock get-starknet
      (window as any).starknet_argentX = {
        id: 'argentX',
        name: 'ArgentX',
        version: '5.0.0',
        isConnected: false,
        account: undefined,
        provider: {},
        request: async (args: { type: string; params?: any }) => {
          const mockData = {
            address: '0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123',
            publicKey: '0x456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123456abc',
            signature: {
              r: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
              s: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321'
            }
          };

          switch (args.type) {
            case 'wallet_requestAccounts':
              (window as any).starknet_argentX.isConnected = true;
              (window as any).starknet_argentX.account = { address: mockData.address };
              return [mockData.address];
              
            case 'wallet_signTypedData':
              return mockData.signature;
              
            case 'wallet_getPermissions':
              return ['accounts'];
              
            default:
              throw new Error(`Unknown request type: ${args.type}`);
          }
        }
      };

      // Mock Braavos wallet
      (window as any).starknet_braavos = {
        id: 'braavos',
        name: 'Braavos',
        version: '1.0.0',
        isConnected: false,
        account: undefined,
        provider: {},
        request: async (args: { type: string; params?: any }) => {
          const mockData = {
            address: '0x456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123456789',
            publicKey: '0x789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123456789abc012',
            signature: {
              r: '0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba',
              s: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
            }
          };

          switch (args.type) {
            case 'wallet_requestAccounts':
              (window as any).starknet_braavos.isConnected = true;
              (window as any).starknet_braavos.account = { address: mockData.address };
              return [mockData.address];
              
            case 'wallet_signTypedData':
              return mockData.signature;
              
            case 'wallet_getPermissions':
              return ['accounts'];
              
            default:
              throw new Error(`Unknown request type: ${args.type}`);
          }
        }
      };

      // Mock get-starknet discovery
      (window as any).getAvailableWallets = async () => [
        (window as any).starknet_argentX,
        (window as any).starknet_braavos
      ];
    });

    await page.goto('/');
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('should display wallet connection interface', async () => {
    // Check if the wallet connection component is visible
    await expect(page.locator('[data-testid="starknet-wallet-connect"]')).toBeVisible();
    
    // Check if wallet selection buttons are present
    await expect(page.locator('button:has-text("ArgentX")')).toBeVisible();
    await expect(page.locator('button:has-text("Braavos")')).toBeVisible();
  });

  test('should connect ArgentX wallet successfully', async () => {
    // Click on ArgentX wallet button
    await page.click('button:has-text("ArgentX")');
    
    // Wait for connection process
    await page.waitForTimeout(1000);
    
    // Check if wallet is connected
    await expect(page.locator('[data-testid="wallet-connected"]')).toBeVisible();
    await expect(page.locator('text=0x123abc456def789')).toBeVisible();
    
    // Check if disconnect button is available
    await expect(page.locator('button:has-text("Disconnect")')).toBeVisible();
  });

  test('should connect Braavos wallet successfully', async () => {
    // Click on Braavos wallet button
    await page.click('button:has-text("Braavos")');
    
    // Wait for connection process
    await page.waitForTimeout(1000);
    
    // Check if wallet is connected
    await expect(page.locator('[data-testid="wallet-connected"]')).toBeVisible();
    await expect(page.locator('text=0x456def789ghi012')).toBeVisible();
    
    // Check if disconnect button is available
    await expect(page.locator('button:has-text("Disconnect")')).toBeVisible();
  });

  test('should authenticate user after wallet connection', async () => {
    // Connect wallet first
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Look for authentication success indicator
    await expect(page.locator('[data-testid="auth-status"]')).toContainText('Authenticated');
    
    // Check if user profile information is displayed
    await expect(page.locator('[data-testid="user-profile"]')).toBeVisible();
  });

  test('should handle network switching', async () => {
    // Connect wallet first
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Check if network selector is available
    await expect(page.locator('[data-testid="network-selector"]')).toBeVisible();
    
    // Test network switching
    await page.click('[data-testid="network-selector"]');
    await page.click('text=Testnet');
    
    // Verify network change
    await expect(page.locator('[data-testid="current-network"]')).toContainText('sepolia');
  });

  test('should disconnect wallet and clear session', async () => {
    // Connect wallet first
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Disconnect wallet
    await page.click('button:has-text("Disconnect")');
    
    // Verify disconnection
    await expect(page.locator('button:has-text("ArgentX")')).toBeVisible();
    await expect(page.locator('[data-testid="wallet-connected"]')).not.toBeVisible();
    
    // Verify session is cleared
    await expect(page.locator('[data-testid="auth-status"]')).toContainText('Not authenticated');
  });

  test('should handle connection errors gracefully', async () => {
    // Mock wallet to reject connection
    await page.evaluate(() => {
      (window as any).starknet_argentX.request = async () => {
        throw new Error('User rejected connection');
      };
    });
    
    // Attempt connection
    await page.click('button:has-text("ArgentX")');
    
    // Check error handling
    await expect(page.locator('[data-testid="error-message"]')).toContainText('User rejected connection');
    
    // Verify wallet is not connected
    await expect(page.locator('[data-testid="wallet-connected"]')).not.toBeVisible();
  });

  test('should persist wallet connection across page reloads', async () => {
    // Connect wallet
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Verify connection
    await expect(page.locator('[data-testid="wallet-connected"]')).toBeVisible();
    
    // Reload page
    await page.reload();
    
    // Check if connection is restored
    await expect(page.locator('[data-testid="wallet-connected"]')).toBeVisible();
    await expect(page.locator('text=0x123abc456def789')).toBeVisible();
  });

  test('should handle multiple wallet installations', async () => {
    // Check that both wallets are detected
    await expect(page.locator('button:has-text("ArgentX")')).toBeVisible();
    await expect(page.locator('button:has-text("Braavos")')).toBeVisible();
    
    // Should be able to choose between wallets
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(500);
    
    // Switch to different wallet
    await page.click('button:has-text("Disconnect")');
    await page.click('button:has-text("Braavos")');
    await page.waitForTimeout(500);
    
    // Verify different wallet is connected
    await expect(page.locator('text=0x456def789ghi012')).toBeVisible();
  });
});

test.describe('Authentication Flow Integration', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    
    // Mock successful backend authentication responses
    await page.route('**/api/auth/starknet', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'test-user-id',
              starknetAddress: '0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123',
              lastLoginAt: new Date().toISOString(),
              createdAt: new Date().toISOString()
            },
            tokens: {
              accessToken: 'mock-access-token',
              refreshToken: 'mock-refresh-token',
              expiresAt: new Date(Date.now() + 3600000).toISOString()
            }
          }
        })
      });
    });

    await page.route('**/api/auth/profile', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'test-user-id',
              starknetAddress: '0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123',
              lastLoginAt: new Date().toISOString(),
              createdAt: new Date().toISOString()
            }
          }
        })
      });
    });

    // Add wallet mocks
    await page.addInitScript(() => {
      (window as any).starknet_argentX = {
        id: 'argentX',
        name: 'ArgentX',
        version: '5.0.0',
        isConnected: false,
        account: undefined,
        provider: {},
        request: async (args: { type: string; params?: any }) => {
          const mockData = {
            address: '0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123',
            publicKey: '0x456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123456abc',
            signature: {
              r: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
              s: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321'
            }
          };

          switch (args.type) {
            case 'wallet_requestAccounts':
              (window as any).starknet_argentX.isConnected = true;
              (window as any).starknet_argentX.account = { address: mockData.address };
              return [mockData.address];
              
            case 'wallet_signTypedData':
              return mockData.signature;
              
            default:
              throw new Error(`Unknown request type: ${args.type}`);
          }
        }
      };
    });

    await page.goto('/');
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('should complete full authentication flow', async () => {
    // Connect wallet
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Verify authentication completed
    await expect(page.locator('[data-testid="auth-status"]')).toContainText('Authenticated');
    
    // Verify user profile is loaded
    await expect(page.locator('[data-testid="user-profile"]')).toBeVisible();
    await expect(page.locator('text=0x123abc456def789')).toBeVisible();
    
    // Check that authentication tokens are stored
    const localStorage = await page.evaluate(() => window.localStorage);
    expect(localStorage).toBeDefined();
  });

  test('should handle authentication errors', async () => {
    // Mock authentication failure
    await page.route('**/api/auth/starknet', (route) => {
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: 'Invalid signature'
        })
      });
    });
    
    // Attempt connection
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Verify error is displayed
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Invalid signature');
    
    // Verify user is not authenticated
    await expect(page.locator('[data-testid="auth-status"]')).not.toContainText('Authenticated');
  });

  test('should handle token refresh', async () => {
    // Mock refresh token endpoint
    await page.route('**/api/auth/refresh', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            tokens: {
              accessToken: 'new-mock-access-token',
              refreshToken: 'new-mock-refresh-token',
              expiresAt: new Date(Date.now() + 3600000).toISOString()
            }
          }
        })
      });
    });
    
    // Connect and authenticate
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(1000);
    
    // Simulate token refresh trigger (this would normally be automatic)
    await page.evaluate(() => {
      // Trigger token refresh logic
      const refreshEvent = new CustomEvent('tokenRefresh');
      window.dispatchEvent(refreshEvent);
    });
    
    // Wait for refresh to complete
    await page.waitForTimeout(500);
    
    // Verify user remains authenticated
    await expect(page.locator('[data-testid="auth-status"]')).toContainText('Authenticated');
  });
});

test.describe('Error Handling and Edge Cases', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    await page.goto('/');
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('should handle no wallet installed scenario', async () => {
    // Mock scenario where no wallets are available
    await page.addInitScript(() => {
      (window as any).getAvailableWallets = async () => [];
    });
    
    await page.reload();
    
    // Should display no wallets message
    await expect(page.locator('text=No Starknet wallets detected')).toBeVisible();
    await expect(page.locator('text=Please install ArgentX or Braavos')).toBeVisible();
  });

  test('should handle wallet locked scenario', async () => {
    // Mock locked wallet
    await page.addInitScript(() => {
      (window as any).starknet_argentX = {
        id: 'argentX',
        name: 'ArgentX',
        version: '5.0.0',
        isConnected: false,
        request: async () => {
          throw new Error('Wallet is locked. Please unlock your wallet and try again.');
        }
      };
    });
    
    await page.click('button:has-text("ArgentX")');
    
    // Should display appropriate error message
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Wallet is locked');
  });

  test('should handle network errors', async () => {
    // Mock network failure
    await page.route('**/api/auth/starknet', (route) => {
      route.abort();
    });
    
    await page.addInitScript(() => {
      (window as any).starknet_argentX = {
        id: 'argentX',
        name: 'ArgentX',
        version: '5.0.0',
        isConnected: false,
        request: async (args: { type: string }) => {
          if (args.type === 'wallet_requestAccounts') {
            return ['0x123abc456def789ghi012jkl345mno678pqr901stu234vwx567yz890abcdef123'];
          }
          return { r: '0x123', s: '0x456' };
        }
      };
    });
    
    await page.click('button:has-text("ArgentX")');
    await page.waitForTimeout(2000);
    
    // Should display network error message
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Network error');
  });
});