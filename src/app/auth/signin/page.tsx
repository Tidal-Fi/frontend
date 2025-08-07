'use client'

import { useState, useEffect } from 'react'
import { signIn, getSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { StarknetAuthService } from '@/services/starknetAuth'
import { EncryptedSessionStorage } from '@/services/sessionStorage'
import { useStarknetWallet } from '@/hooks/useStarknetWallet'

export default function SignInPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard'
  const error = searchParams.get('error')

  const { connect, disconnect, account, isConnected, chainId } = useStarknetWallet()
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    // Check if already authenticated
    getSession().then(session => {
      if (session?.user?.starknetAddress) {
        router.push(callbackUrl)
      }
    })
  }, [router, callbackUrl])

  const handleStarknetAuth = async () => {
    if (!isConnected || !account?.address || !chainId) {
      setAuthError('Please connect your Starknet wallet first')
      return
    }

    setIsAuthenticating(true)
    setAuthError(null)

    try {
      // Get currently connected wallet from the hook
      const { starknetWalletObject } = useStarknetWallet()
      
      if (!starknetWalletObject) {
        throw new Error('Wallet not available')
      }

      // Authenticate with wallet
      const authData = await StarknetAuthService.authenticateWallet(starknetWalletObject, chainId)
      
      if (!authData) {
        throw new Error('Authentication failed')
      }

      // Store session data
      EncryptedSessionStorage.setSession({
        starknetAddress: authData.address,
        network: chainId as any,
        connectedWallet: starknetWalletObject.id || 'unknown',
        timestamp: Date.now()
      })

      // Sign in with NextAuth
      const result = await signIn('starknet', {
        address: authData.address,
        signature: authData.signature,
        message: authData.message,
        redirect: false
      })

      if (result?.error) {
        throw new Error(result.error)
      }

      if (result?.ok) {
        router.push(callbackUrl)
      }
    } catch (error) {
      console.error('Authentication error:', error)
      setAuthError(error instanceof Error ? error.message : 'Authentication failed')
    } finally {
      setIsAuthenticating(false)
    }
  }

  const handleConnect = async () => {
    try {
      await connect()
    } catch (error) {
      console.error('Connection error:', error)
      setAuthError('Failed to connect wallet')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-6 bg-white rounded-lg shadow-md">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Sign in to Tidal-fi
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Connect your Starknet wallet to access the platform
          </p>
        </div>

        <div className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-600">
                {error === 'authentication_error' 
                  ? 'Authentication failed. Please try again.'
                  : 'An error occurred. Please try again.'
                }
              </p>
            </div>
          )}

          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-600">{authError}</p>
            </div>
          )}

          {!isConnected ? (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 text-center">
                First, connect your Starknet wallet
              </p>
              <Button 
                onClick={handleConnect}
                className="w-full"
                disabled={isAuthenticating}
              >
                Connect Starknet Wallet
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-md p-3">
                <p className="text-sm text-green-600">
                  ✅ Wallet connected: {account?.address.slice(0, 6)}...{account?.address.slice(-4)}
                </p>
              </div>
              
              <Button 
                onClick={handleStarknetAuth}
                className="w-full"
                disabled={isAuthenticating}
              >
                {isAuthenticating ? 'Authenticating...' : 'Sign Message & Continue'}
              </Button>

              <Button 
                onClick={disconnect}
                variant="outline"
                className="w-full"
                disabled={isAuthenticating}
              >
                Disconnect Wallet
              </Button>
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="text-xs text-gray-500">
            By connecting, you agree to our terms of service and privacy policy
          </p>
        </div>
      </div>
    </div>
  )
}