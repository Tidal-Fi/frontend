"use client";

import React from 'react';
import { Button } from '@/components/ui/button';
import { ChevronDown, Loader2 } from 'lucide-react';
import { StarknetNetwork } from '@/stores/starknetWalletStore';

interface StarknetChainSelectorProps {
  currentNetwork: StarknetNetwork;
  isConnected: boolean;
  isSwitchingNetwork: boolean;
  onNetworkSwitch: (network: StarknetNetwork) => void;
  className?: string;
}

const networkConfig = {
  mainnet: {
    name: 'Mainnet',
    color: 'bg-green-500',
    textColor: 'text-green-800',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200'
  },
  sepolia: {
    name: 'Sepolia Testnet',
    color: 'bg-orange-500',
    textColor: 'text-orange-800',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200'
  }
};

export default function StarknetChainSelector({
  currentNetwork,
  isConnected,
  isSwitchingNetwork,
  onNetworkSwitch,
  className = ''
}: StarknetChainSelectorProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const currentConfig = networkConfig[currentNetwork];

  if (!isConnected) {
    return null;
  }

  const handleNetworkSelect = (network: StarknetNetwork) => {
    if (network !== currentNetwork && !isSwitchingNetwork) {
      onNetworkSwitch(network);
    }
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`}>
      <Button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isSwitchingNetwork}
        variant="outline"
        className={`justify-between h-10 ${currentConfig.bgColor} ${currentConfig.borderColor} ${currentConfig.textColor} hover:${currentConfig.bgColor}`}
      >
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${currentConfig.color}`}></div>
          <span className="text-sm font-medium">{currentConfig.name}</span>
        </div>
        {isSwitchingNetwork ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </Button>

      {isOpen && !isSwitchingNetwork && (
        <div className="absolute top-full left-0 right-0 mt-1 py-1 bg-white border border-gray-200 rounded-md shadow-lg z-50">
          {Object.entries(networkConfig).map(([networkKey, config]) => {
            const network = networkKey as StarknetNetwork;
            const isCurrentNetwork = network === currentNetwork;
            
            return (
              <button
                key={network}
                onClick={() => handleNetworkSelect(network)}
                className={`w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center gap-2 ${
                  isCurrentNetwork ? 'bg-gray-100' : ''
                }`}
                disabled={isCurrentNetwork}
              >
                <div className={`w-2 h-2 rounded-full ${config.color}`}></div>
                <span className="text-sm">{config.name}</span>
                {isCurrentNetwork && (
                  <span className="ml-auto text-xs text-gray-500">Current</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Backdrop to close dropdown */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}