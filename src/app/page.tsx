"use client";

import StarknetWalletConnect from '@/components/web3/StarknetWalletConnect';
import StarknetChainSelector from '@/components/web3/StarknetChainSelector';
import { useStarknetWallet } from '@/hooks/useStarknetWallet';

export default function Home() {
  const { 
    isConnected, 
    address,
    network,
    isSwitchingNetwork,
    error,
    switchNetwork
  } = useStarknetWallet();

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Tidal-fi
          </h1>
          <p className="text-lg text-gray-600">
            Cross-chain DeFi optimization platform
          </p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h2 className="text-xl font-semibold mb-4">Starknet Wallet Connection</h2>
          
          <div className="space-y-4">
            <StarknetWalletConnect />
            
            {isConnected && (
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium">Network</h3>
                  <StarknetChainSelector
                    currentNetwork={network}
                    isConnected={isConnected}
                    isSwitchingNetwork={isSwitchingNetwork}
                    onNetworkSwitch={switchNetwork}
                  />
                </div>
                
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-gray-500">Address:</span>
                    <span className="ml-2 font-mono">{address}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Network:</span>
                    <span className="ml-2 capitalize">{network}</span>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}
          </div>
        </div>

        <div className="text-center text-sm text-gray-500">
          <p>Connect your Starknet wallet to get started with cross-chain DeFi optimization</p>
        </div>
      </div>
    </div>
  );
}
