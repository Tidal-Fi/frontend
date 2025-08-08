import { renderHook, act, waitFor } from '@testing-library/react';
import { useHyperlane } from '../useHyperlane';
import { useAccount, useWalletClient } from 'wagmi';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Mock wagmi hooks
vi.mock('wagmi', () => ({
  useAccount: vi.fn(),
  useWalletClient: vi.fn(),
}));

// Mock Hyperlane SDK
vi.mock('@hyperlane-xyz/sdk', () => ({
  HyperlaneCore: {
    fromEnvironment: vi.fn().mockReturnValue({
      sendMessage: vi.fn().mockResolvedValue('0x1234567890abcdef'),
      isDelivered: vi.fn().mockResolvedValue(true),
      quoteGasPayment: vi.fn().mockResolvedValue(BigInt('1000000000000000')),
      getContracts: vi.fn().mockReturnValue({
        mailbox: { address: '0xmailbox' },
      }),
    }),
  },
  MultiProvider: vi.fn().mockImplementation(() => ({})),
  WarpCore: {
    FromConfig: vi.fn().mockReturnValue({
      estimateTransferRemoteGas: vi.fn().mockResolvedValue(BigInt('2000000000000000')),
      transferRemote: vi.fn().mockResolvedValue('0xtransfer123'),
      getTokensForChain: vi.fn().mockResolvedValue(['USDC', 'WETH']),
    }),
  },
}));

// Mock environment variables
Object.defineProperty(process, 'env', {
  value: {
    NEXT_PUBLIC_ETHEREUM_RPC_URL: 'https://eth-mainnet.example.com',
    NEXT_PUBLIC_ARBITRUM_RPC_URL: 'https://arbitrum.example.com',
    NEXT_PUBLIC_OPTIMISM_RPC_URL: 'https://optimism.example.com',
    NEXT_PUBLIC_POLYGON_RPC_URL: 'https://polygon.example.com',
    NEXT_PUBLIC_BASE_RPC_URL: 'https://base.example.com',
  },
});

describe('useHyperlane', () => {
  const mockAccount = {
    address: '0x1234567890123456789012345678901234567890',
    isConnected: true,
  };

  const mockWalletClient = {
    account: mockAccount,
    chain: { id: 1 },
  };

  beforeEach(() => {
    vi.mocked(useAccount).mockReturnValue(mockAccount as any);
    vi.mocked(useWalletClient).mockReturnValue({ data: mockWalletClient } as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize with default state', () => {
      // Mock disconnected wallet for this test
      vi.mocked(useAccount).mockReturnValue({ isConnected: false } as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: null } as any);
      
      const { result } = renderHook(() => useHyperlane());

      expect(result.current.isInitialized).toBe(false);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBe(null);
      expect(result.current.messages).toEqual([]);
      expect(result.current.supportedChains).toEqual([
        'ethereum',
        'arbitrum',
        'optimism',
        'polygon',
        'base',
      ]);
    });

    it('should initialize Hyperlane when wallet is connected', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      expect(result.current.error).toBe(null);
    });

    it('should handle initialization errors', async () => {
      // Mock HyperlaneCore to throw error
      const { HyperlaneCore } = await import('@hyperlane-xyz/sdk');
      vi.mocked(HyperlaneCore.fromEnvironment).mockImplementationOnce(() => {
        throw new Error('Initialization failed');
      });

      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.error).toBe('Initialization failed');
      });

      expect(result.current.isInitialized).toBe(false);
    });
  });

  describe('Asset Transfer', () => {
    it('should initiate asset transfer successfully', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      let transferResult: any;

      await act(async () => {
        transferResult = await result.current.initiateAssetTransfer({
          destinationChain: 'arbitrum',
          tokenSymbol: 'USDC',
          amount: '1000.50',
          recipientAddress: '0x1234567890123456789012345678901234567890',
        });
      });

      expect(transferResult).toEqual({
        transferId: '0xtransfer123',
        estimatedCost: '2000000000000000',
      });

      expect(result.current.messages).toHaveLength(1);
      expect(result.current.messages[0]).toMatchObject({
        messageId: '0xtransfer123',
        sourceChain: 'ethereum',
        destinationChain: 'arbitrum',
        type: 'asset_transfer',
        status: 'pending',
        amount: '1000.50',
        token: 'USDC',
      });
    });

    it('should throw error when not initialized', async () => {
      vi.mocked(useAccount).mockReturnValue({ isConnected: false } as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: null } as any);

      const { result } = renderHook(() => useHyperlane());

      await act(async () => {
        await expect(
          result.current.initiateAssetTransfer({
            destinationChain: 'arbitrum',
            tokenSymbol: 'USDC',
            amount: '1000.50',
            recipientAddress: '0x1234567890123456789012345678901234567890',
          })
        ).rejects.toThrow('Hyperlane not initialized or wallet not connected');
      });
    });

    it('should handle transfer errors', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Mock transferRemote to throw error
      const { WarpCore } = await import('@hyperlane-xyz/sdk');
      const mockWarpCore = WarpCore.FromConfig() as any;
      mockWarpCore.transferRemote = vi.fn().mockRejectedValue(new Error('Transfer failed'));

      await act(async () => {
        await expect(
          result.current.initiateAssetTransfer({
            destinationChain: 'arbitrum',
            tokenSymbol: 'USDC',
            amount: '1000.50',
            recipientAddress: '0x1234567890123456789012345678901234567890',
          })
        ).rejects.toThrow('Transfer failed');
      });

      expect(result.current.error).toBe('Transfer failed');
    });
  });

  describe('Yield Optimization', () => {
    it('should dispatch yield optimization message successfully', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      let dispatchResult: any;

      await act(async () => {
        dispatchResult = await result.current.dispatchYieldOptimization({
          destinationChain: 'polygon',
          protocolId: 'aave',
          stakingAmount: '5000',
          expectedYield: '4.5',
          duration: 86400,
        });
      });

      expect(dispatchResult).toEqual({
        messageId: '0x1234567890abcdef',
      });

      expect(result.current.messages).toHaveLength(1);
      expect(result.current.messages[0]).toMatchObject({
        messageId: '0x1234567890abcdef',
        sourceChain: 'ethereum',
        destinationChain: 'polygon',
        type: 'yield_optimization',
        status: 'pending',
        amount: '5000',
      });
    });

    it('should handle yield optimization errors', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Mock sendMessage to throw error
      const { HyperlaneCore } = await import('@hyperlane-xyz/sdk');
      const mockHyperlaneCore = HyperlaneCore.fromEnvironment() as any;
      mockHyperlaneCore.sendMessage = vi.fn().mockRejectedValue(new Error('Dispatch failed'));

      await act(async () => {
        await expect(
          result.current.dispatchYieldOptimization({
            destinationChain: 'polygon',
            protocolId: 'aave',
            stakingAmount: '5000',
            expectedYield: '4.5',
            duration: 86400,
          })
        ).rejects.toThrow('Dispatch failed');
      });

      expect(result.current.error).toBe('Dispatch failed');
    });
  });

  describe('Message Status Tracking', () => {
    it('should check message status and update local state', async () => {
      // Reset to working mocks for this test
      vi.mocked(useAccount).mockReturnValue(mockAccount as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: mockWalletClient } as any);
      
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // First dispatch a message
      await act(async () => {
        await result.current.dispatchYieldOptimization({
          destinationChain: 'polygon',
          protocolId: 'aave',
          stakingAmount: '5000',
          expectedYield: '4.5',
          duration: 86400,
        });
      });

      expect(result.current.messages[0].status).toBe('pending');

      // Check message status
      let statusResult: any;
      await act(async () => {
        statusResult = await result.current.checkMessageStatus('0x1234567890abcdef');
      });

      expect(statusResult).toBe(true);
      expect(result.current.messages[0].status).toBe('delivered');
    });

    it('should handle status check errors', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Mock isDelivered to throw error
      const { HyperlaneCore } = await import('@hyperlane-xyz/sdk');
      const mockHyperlaneCore = HyperlaneCore.fromEnvironment() as any;
      mockHyperlaneCore.isDelivered = vi.fn().mockRejectedValue(new Error('Status check failed'));

      let statusResult: any;
      await act(async () => {
        statusResult = await result.current.checkMessageStatus('0xinvalid');
      });

      expect(statusResult).toBe(null);
    });
  });

  describe('Cost Estimation', () => {
    it('should estimate costs for messages', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      let estimatedCost: any;
      await act(async () => {
        estimatedCost = await result.current.getEstimatedCost(
          'arbitrum',
          'message'
        );
      });

      expect(estimatedCost).toBe('1000000000000000');
    });

    it('should estimate costs for transfers', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      let estimatedCost: any;
      await act(async () => {
        estimatedCost = await result.current.getEstimatedCost(
          'arbitrum',
          'transfer',
          '1000',
          'USDC'
        );
      });

      expect(estimatedCost).toBe('2000000000000000');
    });

    it('should return null for uninitialized core', async () => {
      vi.mocked(useAccount).mockReturnValue({ isConnected: false } as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: null } as any);

      const { result } = renderHook(() => useHyperlane());

      let estimatedCost: any;
      await act(async () => {
        estimatedCost = await result.current.getEstimatedCost(
          'arbitrum',
          'message'
        );
      });

      expect(estimatedCost).toBe(null);
    });
  });

  describe('Available Tokens', () => {
    it('should get available tokens for chain', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      let availableTokens: any;
      await act(async () => {
        availableTokens = await result.current.getAvailableTokens('ethereum');
      });

      expect(availableTokens).toEqual(['USDC', 'WETH']);
    });

    it('should return empty array for uninitialized warp core', async () => {
      vi.mocked(useAccount).mockReturnValue({ isConnected: false } as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: null } as any);

      const { result } = renderHook(() => useHyperlane());

      let availableTokens: any;
      await act(async () => {
        availableTokens = await result.current.getAvailableTokens('ethereum');
      });

      expect(availableTokens).toEqual([]);
    });

    it('should handle token fetch errors', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Mock getTokensForChain to throw error
      const { WarpCore } = await import('@hyperlane-xyz/sdk');
      const mockWarpCore = WarpCore.FromConfig() as any;
      mockWarpCore.getTokensForChain = vi.fn().mockRejectedValue(new Error('Tokens fetch failed'));

      let availableTokens: any;
      await act(async () => {
        availableTokens = await result.current.getAvailableTokens('invalid-chain');
      });

      expect(availableTokens).toEqual([]);
    });
  });

  describe('Utility Functions', () => {
    it('should clear errors', async () => {
      // Reset to working mocks for this test
      vi.mocked(useAccount).mockReturnValue(mockAccount as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: mockWalletClient } as any);
      
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Set an error by triggering a failed operation - modify the mock directly
      const { HyperlaneCore } = await import('@hyperlane-xyz/sdk');
      vi.mocked(HyperlaneCore.fromEnvironment).mockReturnValue({
        sendMessage: vi.fn().mockRejectedValue(new Error('Test error')),
        isDelivered: vi.fn().mockResolvedValue(true),
        quoteGasPayment: vi.fn().mockResolvedValue(BigInt('1000000000000000')),
        getContracts: vi.fn().mockReturnValue({
          mailbox: { address: '0xmailbox' },
        }),
      } as any);

      await act(async () => {
        try {
          await result.current.dispatchYieldOptimization({
            destinationChain: 'polygon',
            protocolId: 'aave',
            stakingAmount: '5000',
            expectedYield: '4.5',
            duration: 86400,
          });
        } catch (e) {
          // Expected to fail
        }
      });

      expect(result.current.error).toBe('Test error');

      await act(async () => {
        result.current.clearError();
      });

      expect(result.current.error).toBe(null);
    });

    it('should refresh messages', async () => {
      const { result } = renderHook(() => useHyperlane());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Add a message first
      await act(async () => {
        await result.current.dispatchYieldOptimization({
          destinationChain: 'polygon',
          protocolId: 'aave',
          stakingAmount: '5000',
          expectedYield: '4.5',
          duration: 86400,
        });
      });

      expect(result.current.messages[0].status).toBe('pending');

      // Refresh messages
      await act(async () => {
        result.current.refreshMessages();
      });

      // Status should be updated to delivered
      await waitFor(() => {
        expect(result.current.messages[0].status).toBe('delivered');
      });
    });
  });

  describe('Configuration', () => {
    it('should accept custom configuration', () => {
      // Mock disconnected wallet for this test
      vi.mocked(useAccount).mockReturnValue({ isConnected: false } as any);
      vi.mocked(useWalletClient).mockReturnValue({ data: null } as any);
      
      const customConfig = {
        supportedChains: ['ethereum', 'arbitrum'],
        defaultChain: 'arbitrum',
      };

      const { result } = renderHook(() => useHyperlane(customConfig));

      expect(result.current.supportedChains).toEqual(['ethereum', 'arbitrum']);
    });
  });
});