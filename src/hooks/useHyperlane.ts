'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  HyperlaneCore, 
  MultiProvider, 
  ChainName, 
  WarpCore 
} from '@hyperlane-xyz/sdk';
import { useAccount, useWalletClient } from 'wagmi';

interface HyperlaneConfig {
  supportedChains: ChainName[];
  defaultChain: ChainName;
}

interface CrossChainMessage {
  messageId: string;
  sourceChain: ChainName;
  destinationChain: ChainName;
  status: 'pending' | 'delivered' | 'failed';
  type: 'asset_transfer' | 'yield_optimization' | 'rebalance';
  timestamp: number;
  amount?: string;
  token?: string;
}

interface AssetTransferParams {
  destinationChain: ChainName;
  tokenSymbol: string;
  amount: string;
  recipientAddress: string;
}

interface YieldOptimizationParams {
  destinationChain: ChainName;
  protocolId: string;
  stakingAmount: string;
  expectedYield: string;
  duration: number;
}

export const useHyperlane = (config?: Partial<HyperlaneConfig>) => {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  
  const [hyperlaneCore, setHyperlaneCore] = useState<HyperlaneCore | null>(null);
  const [warpCore, setWarpCore] = useState<WarpCore | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<CrossChainMessage[]>([]);

  const defaultConfig: HyperlaneConfig = {
    supportedChains: ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base'],
    defaultChain: 'ethereum',
    ...config,
  };

  /**
   * Initialize Hyperlane SDK
   */
  const initializeHyperlane = useCallback(async () => {
    if (!walletClient || !isConnected) return;

    try {
      setIsLoading(true);
      setError(null);

      // Initialize MultiProvider
      const multiProvider = new MultiProvider({
        ethereum: {
          rpcUrls: [{ http: process.env.NEXT_PUBLIC_ETHEREUM_RPC_URL! }],
          nativeToken: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        },
        arbitrum: {
          rpcUrls: [{ http: process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL! }],
          nativeToken: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        },
        optimism: {
          rpcUrls: [{ http: process.env.NEXT_PUBLIC_OPTIMISM_RPC_URL! }],
          nativeToken: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        },
        polygon: {
          rpcUrls: [{ http: process.env.NEXT_PUBLIC_POLYGON_RPC_URL! }],
          nativeToken: { name: 'Matic', symbol: 'MATIC', decimals: 18 },
        },
        base: {
          rpcUrls: [{ http: process.env.NEXT_PUBLIC_BASE_RPC_URL! }],
          nativeToken: { name: 'Ether', symbol: 'ETH', decimals: 18 },
        },
      });

      // Initialize Hyperlane Core
      const core = HyperlaneCore.fromEnvironment('mainnet', multiProvider);
      setHyperlaneCore(core);

      // Initialize Warp Core for asset transfers
      const warpConfig = await loadWarpConfig(core);
      const warp = WarpCore.FromConfig(multiProvider, warpConfig);
      setWarpCore(warp);

      setIsInitialized(true);
    } catch (err) {
      console.error('Failed to initialize Hyperlane:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize Hyperlane');
    } finally {
      setIsLoading(false);
    }
  }, [walletClient, isConnected]);

  /**
   * Load Warp Route configuration
   */
  const loadWarpConfig = async (core: HyperlaneCore) => {
    try {
      // This would typically be loaded from a registry or configuration
      return {
        ethereum: {
          type: 'collateral',
          token: '0xA0b86a33E6442B71C4e16F3f8BEE4dd18e10B5F9', // USDC
          mailbox: await core.getContracts('ethereum').mailbox.address,
        },
        arbitrum: {
          type: 'synthetic',
          mailbox: await core.getContracts('arbitrum').mailbox.address,
        },
      };
    } catch (error) {
      console.error('Failed to load Warp config:', error);
      // Return basic config if loading fails
      return {};
    }
  };

  /**
   * Initiate cross-chain asset transfer
   */
  const initiateAssetTransfer = useCallback(async (params: AssetTransferParams) => {
    if (!warpCore || !hyperlaneCore || !address) {
      throw new Error('Hyperlane not initialized or wallet not connected');
    }

    try {
      setIsLoading(true);
      setError(null);

      // Estimate transfer cost
      const estimatedCost = await warpCore.estimateTransferRemoteGas(
        defaultConfig.defaultChain,
        params.destinationChain,
        params.tokenSymbol,
        params.amount
      );

      // Initiate transfer
      const transferId = await warpCore.transferRemote(
        defaultConfig.defaultChain,
        params.destinationChain,
        params.tokenSymbol,
        params.amount,
        params.recipientAddress
      );

      // Add to local message tracking
      const newMessage: CrossChainMessage = {
        messageId: transferId,
        sourceChain: defaultConfig.defaultChain,
        destinationChain: params.destinationChain,
        status: 'pending',
        type: 'asset_transfer',
        timestamp: Date.now(),
        amount: params.amount,
        token: params.tokenSymbol,
      };

      setMessages(prev => [newMessage, ...prev]);

      return {
        transferId,
        estimatedCost: estimatedCost.toString(),
      };
    } catch (err) {
      console.error('Asset transfer failed:', err);
      setError(err instanceof Error ? err.message : 'Asset transfer failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [warpCore, hyperlaneCore, address, defaultConfig.defaultChain]);

  /**
   * Dispatch yield optimization message
   */
  const dispatchYieldOptimization = useCallback(async (params: YieldOptimizationParams) => {
    if (!hyperlaneCore || !address) {
      throw new Error('Hyperlane not initialized or wallet not connected');
    }

    try {
      setIsLoading(true);
      setError(null);

      // Encode message body
      const messageBody = JSON.stringify({
        type: 'YIELD_OPTIMIZATION',
        protocolId: params.protocolId,
        expectedYield: params.expectedYield,
        stakingAmount: params.stakingAmount,
        duration: params.duration,
        userAddress: address,
      });

      // Send message
      const messageId = await hyperlaneCore.sendMessage(
        params.destinationChain,
        address,
        messageBody
      );

      // Add to local message tracking
      const newMessage: CrossChainMessage = {
        messageId,
        sourceChain: defaultConfig.defaultChain,
        destinationChain: params.destinationChain,
        status: 'pending',
        type: 'yield_optimization',
        timestamp: Date.now(),
        amount: params.stakingAmount,
      };

      setMessages(prev => [newMessage, ...prev]);

      return { messageId };
    } catch (err) {
      console.error('Yield optimization dispatch failed:', err);
      setError(err instanceof Error ? err.message : 'Yield optimization failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [hyperlaneCore, address, defaultConfig.defaultChain]);

  /**
   * Check message delivery status
   */
  const checkMessageStatus = useCallback(async (messageId: string) => {
    if (!hyperlaneCore) return null;

    try {
      const delivered = await hyperlaneCore.isDelivered(messageId);
      
      // Update local message status
      setMessages(prev => 
        prev.map(msg => 
          msg.messageId === messageId 
            ? { ...msg, status: delivered ? 'delivered' : 'pending' }
            : msg
        )
      );

      return delivered;
    } catch (err) {
      console.error('Failed to check message status:', err);
      return null;
    }
  }, [hyperlaneCore]);

  /**
   * Get estimated cost for cross-chain operation
   */
  const getEstimatedCost = useCallback(async (
    destinationChain: ChainName, 
    operationType: 'message' | 'transfer',
    amount?: string,
    token?: string
  ): Promise<string | null> => {
    if (!hyperlaneCore && operationType === 'message') return null;
    if (!warpCore && operationType === 'transfer') return null;

    try {
      if (operationType === 'transfer' && warpCore && amount && token) {
        const cost = await warpCore.estimateTransferRemoteGas(
          defaultConfig.defaultChain,
          destinationChain,
          token,
          amount
        );
        return cost.toString();
      } else if (operationType === 'message' && hyperlaneCore) {
        const gasLimit = 200000; // Default gas limit
        const quote = await hyperlaneCore.quoteGasPayment(destinationChain, gasLimit);
        return quote.toString();
      }

      return null;
    } catch (err) {
      console.error('Failed to get estimated cost:', err);
      return null;
    }
  }, [hyperlaneCore, warpCore, defaultConfig.defaultChain]);

  /**
   * Get available tokens for a chain
   */
  const getAvailableTokens = useCallback(async (chain: ChainName): Promise<string[]> => {
    if (!warpCore) return [];

    try {
      return await warpCore.getTokensForChain(chain);
    } catch (err) {
      console.error(`Failed to get tokens for ${chain}:`, err);
      return [];
    }
  }, [warpCore]);

  // Initialize on wallet connection
  useEffect(() => {
    if (isConnected && walletClient && !isInitialized) {
      initializeHyperlane();
    }
  }, [isConnected, walletClient, isInitialized, initializeHyperlane]);

  // Periodically check message statuses
  useEffect(() => {
    if (!hyperlaneCore || messages.length === 0) return;

    const interval = setInterval(() => {
      messages
        .filter(msg => msg.status === 'pending')
        .forEach(msg => checkMessageStatus(msg.messageId));
    }, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, [hyperlaneCore, messages, checkMessageStatus]);

  return {
    // State
    isInitialized,
    isLoading,
    error,
    messages,
    supportedChains: defaultConfig.supportedChains,

    // Actions
    initiateAssetTransfer,
    dispatchYieldOptimization,
    checkMessageStatus,
    getEstimatedCost,
    getAvailableTokens,

    // Utils
    clearError: () => setError(null),
    refreshMessages: () => {
      // Refresh message statuses
      messages.forEach(msg => checkMessageStatus(msg.messageId));
    },
  };
};