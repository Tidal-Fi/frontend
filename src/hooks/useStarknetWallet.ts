import { useCallback, useEffect } from 'react';
import { connect, disconnect } from '@starknet-io/get-starknet';
import { getStarknet } from '@starknet-io/get-starknet-core';
import { WalletAccount } from 'starknet';
import { useStarknetWalletStore, StarknetNetwork } from '@/stores/starknetWalletStore';

interface UseStarknetWalletReturn {
  // State
  isConnected: boolean;
  account: WalletAccount | null;
  address: string | null;
  network: StarknetNetwork;
  chainId: string | null;
  walletId: string | null;
  walletName: string | null;
  isConnecting: boolean;
  isDisconnecting: boolean;
  isSwitchingNetwork: boolean;
  error: string | null;
  
  // Actions
  connect: (walletId?: string) => Promise<void>;
  disconnect: () => Promise<void>;
  switchNetwork: (network: StarknetNetwork) => Promise<void>;
  clearError: () => void;
  
  // Utils
  isWalletAvailable: (walletId: string) => boolean;
  getAvailableWallets: () => Array<{id: string; name: string; icon: string}>;
}

export const useStarknetWallet = (): UseStarknetWalletReturn => {
  const {
    isConnected,
    account,
    address,
    network,
    chainId,
    walletId,
    walletName,
    isConnecting,
    isDisconnecting,
    isSwitchingNetwork,
    error,
    setConnected,
    setDisconnected,
    setNetwork,
    setConnecting,
    setDisconnecting,
    setSwitchingNetwork,
    setError
  } = useStarknetWalletStore();

  // Check for existing connection on mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        const starknet = getStarknet();
        const lastConnected = await starknet.getLastConnectedWallet();
        
        if (lastConnected) {
          const accounts = await lastConnected.request({
            type: 'wallet_requestAccounts'
          });
          
          if (accounts && accounts.length > 0) {
            const connectedAccount = {
              address: accounts[0]
            } as WalletAccount;
            
            const detectedWalletId = lastConnected.id || 'unknown';
            const detectedWalletName = lastConnected.name || 'Unknown Wallet';
            
            setConnected(connectedAccount, detectedWalletId, detectedWalletName);
          }
        }
      } catch (err) {
        console.error('Error checking existing connection:', err);
      }
    };

    checkConnection();
  }, [setConnected]);

  const connectWallet = useCallback(async (targetWalletId?: string) => {
    setConnecting(true);
    setError(null);

    try {
      const starknet = getStarknet();
      
      if (!starknet) {
        throw new Error('Starknet provider not available');
      }

      const availableWallets = await starknet.getAvailableWallets();
      
      if (availableWallets.length === 0) {
        throw new Error('No Starknet wallets detected. Please install ArgentX or Braavos.');
      }

      let targetWallet;
      if (targetWalletId) {
        targetWallet = availableWallets.find((w) => 
          w.id.toLowerCase().includes(targetWalletId.toLowerCase())
        );
        if (!targetWallet) {
          throw new Error(`${targetWalletId} wallet not found. Please install it first.`);
        }
      }

      // Connect using get-starknet
      const connection = await connect({
        modalMode: targetWallet ? 'neverAsk' : 'canAsk',
        modalTheme: 'system',
        ...(targetWallet && { include: [targetWallet.id] })
      });

      if (!connection) {
        throw new Error('Failed to connect to wallet');
      }

      // Request accounts from the connected wallet
      const accounts = await connection.request({
        type: 'wallet_requestAccounts'
      });
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found in connected wallet');
      }

      const walletAccount = {
        address: accounts[0]
      } as WalletAccount;

      const connectedWalletId = connection.id || targetWalletId || 'unknown';
      const connectedWalletName = connection.name || 'Unknown Wallet';

      setConnected(walletAccount, connectedWalletId, connectedWalletName);

    } catch (err) {
      const errorMessage = (err as Error)?.message || 'Failed to connect wallet';
      setError(errorMessage);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [setConnected, setConnecting, setError]);

  const disconnectWallet = useCallback(async () => {
    setDisconnecting(true);
    setError(null);

    try {
      await disconnect();
      setDisconnected();
    } catch (err) {
      const errorMessage = (err as Error)?.message || 'Failed to disconnect wallet';
      setError(errorMessage);
      throw err;
    } finally {
      setDisconnecting(false);
    }
  }, [setDisconnected, setDisconnecting, setError]);

  const switchNetwork = useCallback(async (targetNetwork: StarknetNetwork) => {
    if (!account) {
      throw new Error('No wallet connected');
    }

    setSwitchingNetwork(true);
    setError(null);

    try {
      // For now, we'll update the local state
      // TODO: Implement actual wallet network switching once supported
      setNetwork(targetNetwork);
      
      // Simulate network switch delay
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (err) {
      const errorMessage = (err as Error)?.message || 'Failed to switch network';
      setError(errorMessage);
      throw err;
    } finally {
      setSwitchingNetwork(false);
    }
  }, [account, setNetwork, setSwitchingNetwork, setError]);

  const clearError = useCallback(() => {
    setError(null);
  }, [setError]);

  const isWalletAvailable = useCallback((_walletId: string): boolean => {
    try {
      // Simple check based on window object
      return !!(window as Record<string, unknown>).starknet_argentX || !!(window as Record<string, unknown>).starknet_braavos;
    } catch {
      return false;
    }
  }, []);

  const getAvailableWallets = useCallback(() => {
    try {
      const wallets = [];
      if ((window as Record<string, unknown>).starknet_argentX) {
        wallets.push({ id: 'argentX', name: 'Argent X', icon: '🔷' });
      }
      if ((window as Record<string, unknown>).starknet_braavos) {
        wallets.push({ id: 'braavos', name: 'Braavos', icon: '🛡️' });
      }
      return wallets;
    } catch {
      return [];
    }
  }, []);

  return {
    // State
    isConnected,
    account,
    address,
    network,
    chainId,
    walletId,
    walletName,
    isConnecting,
    isDisconnecting,
    isSwitchingNetwork,
    error,
    
    // Actions
    connect: connectWallet,
    disconnect: disconnectWallet,
    switchNetwork,
    clearError,
    
    // Utils
    isWalletAvailable,
    getAvailableWallets
  };
};