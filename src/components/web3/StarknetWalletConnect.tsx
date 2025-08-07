"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { connect, disconnect } from '@starknet-io/get-starknet';
import { getStarknet } from '@starknet-io/get-starknet-core';
import { WalletAccount } from 'starknet';
import { Button } from '@/components/ui/button';
import { Wallet, AlertCircle, Loader2 } from 'lucide-react';

interface StarknetWallet {
  id: string;
  name: string;
  icon: string;
  isDetected: boolean;
}

interface StarknetWalletConnectProps {
  onConnect?: (account: WalletAccount) => void;
  onDisconnect?: () => void;
  onError?: (error: string) => void;
}

// Known Starknet wallets (focusing on ArgentX and Braavos as requested)
const KNOWN_WALLETS: StarknetWallet[] = [
  {
    id: 'argentX',
    name: 'Argent X',
    icon: '🔷',
    isDetected: false
  },
  {
    id: 'braavos',
    name: 'Braavos',
    icon: '🛡️',
    isDetected: false
  }
];

export default function StarknetWalletConnect({ 
  onConnect, 
  onDisconnect, 
  onError 
}: StarknetWalletConnectProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [account, setAccount] = useState<WalletAccount | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [availableWallets, setAvailableWallets] = useState<StarknetWallet[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);

  const checkAvailableWallets = useCallback(async () => {
    try {
      const starknet = getStarknet();
      const availableWallets = await starknet.getAvailableWallets();
      
      const detected = KNOWN_WALLETS.map(wallet => ({
        ...wallet,
        isDetected: !!availableWallets.find((w) => 
          w.id.toLowerCase().includes(wallet.id.toLowerCase())
        )
      }));
      setAvailableWallets(detected);
    } catch (err) {
      console.error('Error checking available wallets:', err);
    }
  }, []);

  const checkExistingConnection = useCallback(async () => {
    try {
      const starknet = getStarknet();
      const lastConnected = await starknet.getLastConnectedWallet();
      
      if (lastConnected) {
        // Try to access the account through request
        const accounts = await lastConnected.request({
          type: 'wallet_requestAccounts'
        });
        
        if (accounts && accounts.length > 0) {
          const connectedAccount = {
            address: accounts[0]
          } as WalletAccount;
          
          setAccount(connectedAccount);
          setIsConnected(true);
          onConnect?.(connectedAccount);
        }
      }
    } catch (err) {
      console.error('Error checking existing connection:', err);
    }
  }, [onConnect]);

  useEffect(() => {
    checkAvailableWallets();
    checkExistingConnection();
  }, [checkAvailableWallets, checkExistingConnection]);

  const connectWallet = async (walletId: string) => {
    setIsConnecting(true);
    setError(null);
    setSelectedWallet(walletId);

    try {
      const starknet = getStarknet();
      const availableWallets = await starknet.getAvailableWallets();
      const targetWallet = availableWallets.find((w) => 
        w.id.toLowerCase().includes(walletId.toLowerCase())
      );

      if (!targetWallet) {
        const walletName = KNOWN_WALLETS.find(w => w.id === walletId)?.name || walletId;
        throw new Error(`${walletName} wallet not detected. Please install it first.`);
      }

      // Use the connect function from get-starknet
      const connection = await connect({
        modalMode: 'neverAsk',
        modalTheme: 'system',
        include: [targetWallet.id]
      });

      if (!connection) {
        throw new Error('Failed to connect to wallet');
      }

      // Request accounts from the connected wallet
      const accounts = await connection.request({
        type: 'wallet_requestAccounts'
      });
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found in wallet');
      }

      const walletAccount = {
        address: accounts[0]
      } as WalletAccount;

      setAccount(walletAccount);
      setIsConnected(true);
      onConnect?.(walletAccount);
      
    } catch (err) {
      const errorMessage = (err as Error)?.message || 'Failed to connect wallet';
      setError(errorMessage);
      onError?.(errorMessage);
      console.error('Wallet connection error:', err);
    } finally {
      setIsConnecting(false);
      setSelectedWallet(null);
    }
  };

  const disconnectWallet = async () => {
    try {
      await disconnect();
      setAccount(null);
      setIsConnected(false);
      setError(null);
      onDisconnect?.();
    } catch (err) {
      const errorMessage = (err as Error)?.message || 'Failed to disconnect wallet';
      setError(errorMessage);
      onError?.(errorMessage);
    }
  };

  const retryConnection = () => {
    setError(null);
    checkAvailableWallets();
  };

  if (isConnected && account) {
    return (
      <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <span className="text-sm font-medium text-green-800">Connected</span>
        </div>
        <div className="flex-1">
          <div className="text-sm font-mono text-gray-600">
            {account.address.slice(0, 8)}...{account.address.slice(-6)}
          </div>
        </div>
        <Button 
          onClick={disconnectWallet}
          variant="outline" 
          size="sm"
          className="text-red-600 border-red-200 hover:bg-red-50"
        >
          Disconnect
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center">
        <Wallet className="mx-auto h-8 w-8 text-gray-400 mb-2" />
        <h3 className="text-lg font-semibold text-gray-900">Connect Starknet Wallet</h3>
        <p className="text-sm text-gray-500 mt-1">
          Choose your preferred Starknet wallet to connect
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-800">{error}</p>
          </div>
          <Button 
            onClick={retryConnection}
            variant="outline" 
            size="sm"
            className="text-red-600 border-red-200 hover:bg-red-100"
          >
            Retry
          </Button>
        </div>
      )}

      <div className="grid gap-3">
        {availableWallets.map((wallet) => (
          <Button
            key={wallet.id}
            onClick={() => connectWallet(wallet.id)}
            disabled={!wallet.isDetected || isConnecting}
            variant={wallet.isDetected ? "outline" : "ghost"}
            className={`w-full justify-start h-12 ${
              wallet.isDetected 
                ? "hover:bg-blue-50 border-blue-200" 
                : "opacity-50 cursor-not-allowed"
            }`}
          >
            <div className="flex items-center gap-3 w-full">
              <span className="text-2xl">{wallet.icon}</span>
              <div className="flex-1 text-left">
                <div className="font-medium">{wallet.name}</div>
                <div className="text-xs text-gray-500">
                  {wallet.isDetected ? "Detected" : "Not installed"}
                </div>
              </div>
              {isConnecting && selectedWallet === wallet.id && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
            </div>
          </Button>
        ))}
      </div>

      {availableWallets.every(w => !w.isDetected) && (
        <div className="text-center p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            No Starknet wallets detected. Please install{" "}
            <a 
              href="https://chrome.google.com/webstore/detail/argent-x/dlcobpjiigpikoobohmabehhmhfoodbb" 
              target="_blank" 
              rel="noopener noreferrer"
              className="underline hover:text-yellow-900"
            >
              Argent X
            </a>
            {" or "}
            <a 
              href="https://chrome.google.com/webstore/detail/braavos-smart-wallet/jnlgamecbpmbajjfhmmmlhejkemejdma" 
              target="_blank" 
              rel="noopener noreferrer"
              className="underline hover:text-yellow-900"
            >
              Braavos
            </a>
            {" "}wallet extension.
          </p>
        </div>
      )}
    </div>
  );
}