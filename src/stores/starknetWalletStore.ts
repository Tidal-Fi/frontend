import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { WalletAccount } from 'starknet';
import { constants } from 'starknet';

export type StarknetNetwork = 'mainnet' | 'sepolia';

export interface StarknetWalletState {
  // Connection state
  isConnected: boolean;
  account: WalletAccount | null;
  address: string | null;
  
  // Network state
  network: StarknetNetwork;
  chainId: string | null;
  
  // Connection metadata
  walletId: string | null;
  walletName: string | null;
  
  // Loading states
  isConnecting: boolean;
  isDisconnecting: boolean;
  isSwitchingNetwork: boolean;
  
  // Error state
  error: string | null;
  
  // Actions
  setConnected: (account: WalletAccount, walletId: string, walletName: string) => void;
  setDisconnected: () => void;
  setNetwork: (network: StarknetNetwork) => void;
  setChainId: (chainId: string) => void;
  setConnecting: (isConnecting: boolean) => void;
  setDisconnecting: (isDisconnecting: boolean) => void;
  setSwitchingNetwork: (isSwitching: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const getNetworkFromChainId = (chainId: string): StarknetNetwork => {
  switch (chainId) {
    case constants.StarknetChainId.SN_MAIN:
      return 'mainnet';
    case constants.StarknetChainId.SN_SEPOLIA:
      return 'sepolia';
    default:
      return 'sepolia'; // Default to sepolia for unknown chains
  }
};

const getChainIdFromNetwork = (network: StarknetNetwork): string => {
  switch (network) {
    case 'mainnet':
      return constants.StarknetChainId.SN_MAIN;
    case 'sepolia':
      return constants.StarknetChainId.SN_SEPOLIA;
    default:
      return constants.StarknetChainId.SN_SEPOLIA;
  }
};

export const useStarknetWalletStore = create<StarknetWalletState>()(
  persist(
    (set, get) => ({
      // Initial state
      isConnected: false,
      account: null,
      address: null,
      network: 'sepolia',
      chainId: constants.StarknetChainId.SN_SEPOLIA,
      walletId: null,
      walletName: null,
      isConnecting: false,
      isDisconnecting: false,
      isSwitchingNetwork: false,
      error: null,

      // Actions
      setConnected: (account, walletId, walletName) => {
        const address = account.address;
        // Get chainId from current state or default to sepolia
        const chainId = get().chainId || constants.StarknetChainId.SN_SEPOLIA;
        const network = getNetworkFromChainId(chainId);
        
        set({
          isConnected: true,
          account,
          address,
          walletId,
          walletName,
          chainId,
          network,
          isConnecting: false,
          error: null
        });
      },

      setDisconnected: () => {
        set({
          isConnected: false,
          account: null,
          address: null,
          walletId: null,
          walletName: null,
          isDisconnecting: false,
          error: null
        });
      },

      setNetwork: (network) => {
        const chainId = getChainIdFromNetwork(network);
        set({ network, chainId });
      },

      setChainId: (chainId) => {
        const network = getNetworkFromChainId(chainId);
        set({ chainId, network });
      },

      setConnecting: (isConnecting) => {
        set({ isConnecting, error: isConnecting ? null : get().error });
      },

      setDisconnecting: (isDisconnecting) => {
        set({ isDisconnecting, error: isDisconnecting ? null : get().error });
      },

      setSwitchingNetwork: (isSwitchingNetwork) => {
        set({ isSwitchingNetwork, error: isSwitchingNetwork ? null : get().error });
      },

      setError: (error) => {
        set({ 
          error,
          isConnecting: error ? false : get().isConnecting,
          isDisconnecting: error ? false : get().isDisconnecting,
          isSwitchingNetwork: error ? false : get().isSwitchingNetwork
        });
      },

      reset: () => {
        set({
          isConnected: false,
          account: null,
          address: null,
          network: 'sepolia',
          chainId: constants.StarknetChainId.SN_SEPOLIA,
          walletId: null,
          walletName: null,
          isConnecting: false,
          isDisconnecting: false,
          isSwitchingNetwork: false,
          error: null
        });
      }
    }),
    {
      name: 'starknet-wallet-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist essential connection state, not sensitive data
        isConnected: state.isConnected,
        address: state.address,
        network: state.network,
        chainId: state.chainId,
        walletId: state.walletId,
        walletName: state.walletName
      }),
      version: 1
    }
  )
);