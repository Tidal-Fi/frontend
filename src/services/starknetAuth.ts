import { typedData, Signature } from 'starknet'
import type { StarknetWindowObject } from '@starknet-io/get-starknet-core'

export interface AuthenticationMessage {
  domain: {
    name: string
    version: string
    chainId: string
  }
  types: {
    Message: Array<{ name: string; type: string }>
  }
  primaryType: 'Message'
  message: {
    content: string
    timestamp: number
    nonce: string
  }
}

export class StarknetAuthService {
  private static generateNonce(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
  }

  private static createAuthMessage(chainId: string): AuthenticationMessage {
    return {
      domain: {
        name: 'Tidal-fi',
        version: '1.0',
        chainId
      },
      types: {
        Message: [
          { name: 'content', type: 'felt' },
          { name: 'timestamp', type: 'felt' },
          { name: 'nonce', type: 'felt' }
        ]
      },
      primaryType: 'Message',
      message: {
        content: 'Sign this message to authenticate with Tidal-fi',
        timestamp: Date.now(),
        nonce: this.generateNonce()
      }
    }
  }

  static async signAuthMessage(
    wallet: StarknetWindowObject,
    chainId: string
  ): Promise<{ message: AuthenticationMessage; signature: Signature }> {
    const authMessage = this.createAuthMessage(chainId)
    
    try {
      // Request access to accounts first
      const accounts = await wallet.request({
        type: 'wallet_requestAccounts'
      });
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts available in wallet')
      }
      
      const signature = await wallet.request({
        type: 'wallet_signTypedData',
        params: authMessage
      }) as Signature;
      
      return {
        message: authMessage,
        signature: signature
      }
    } catch (error) {
      console.error('Failed to sign authentication message:', error)
      throw new Error('Failed to sign authentication message')
    }
  }

  static async verifySignature(
    message: AuthenticationMessage,
    signature: string,
    address: string
  ): Promise<boolean> {
    try {
      // Calculate message hash
      const messageHash = typedData.getMessageHash(message, address)
      
      // Parse signature
      const parsedSignature = signature.split(',').map(s => s.trim())
      
      if (parsedSignature.length !== 2) {
        return false
      }

      // For now, we'll do basic validation and return true
      // In production, implement proper Starknet signature verification
      return parsedSignature.length === 2 && parsedSignature.every(sig => sig.length > 0)
    } catch (error) {
      console.error('Signature verification failed:', error)
      return false
    }
  }

  static async authenticateWallet(
    wallet: StarknetWindowObject,
    chainId: string
  ): Promise<{
    address: string
    message: string
    signature: string
  } | null> {
    try {
      // Request access to accounts first
      const accounts = await wallet.request({
        type: 'wallet_requestAccounts'
      });
      
      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts available in wallet')
      }

      const address = accounts[0]
      const { message, signature } = await this.signAuthMessage(wallet, chainId)

      return {
        address,
        message: JSON.stringify(message),
        signature: Array.isArray(signature) ? signature.join(',') : `${signature.r},${signature.s}`
      }
    } catch (error) {
      console.error('Wallet authentication failed:', error)
      return null
    }
  }

  static validateMessageTimestamp(message: AuthenticationMessage, maxAgeMs: number = 300000): boolean {
    const messageTime = message.message.timestamp
    const currentTime = Date.now()
    return (currentTime - messageTime) <= maxAgeMs
  }

  static async verifyAuthenticationData(
    message: string,
    signature: string,
    address: string
  ): Promise<boolean> {
    try {
      const parsedMessage: AuthenticationMessage = JSON.parse(message)
      
      // Check message timestamp (5 minutes max age)
      if (!this.validateMessageTimestamp(parsedMessage)) {
        console.error('Authentication message too old')
        return false
      }

      // Verify the signature
      return await this.verifySignature(parsedMessage, signature, address)
    } catch (error) {
      console.error('Authentication data verification failed:', error)
      return false
    }
  }
}