import { AES, enc } from 'crypto-js'
import type { StarknetChain } from '@starknet-io/types-js'

const ENCRYPTION_KEY = process.env.NEXT_PUBLIC_SECURE_STORAGE_KEY || 'default-secure-key-change-in-production'

export interface WalletConnectionState {
  address: string
  walletId: string
  network: StarknetChain
  isConnected: boolean
  lastConnected: number
  sessionId: string
}

export interface SecureStorageItem<T> {
  data: T
  timestamp: number
  expiresAt?: number
}

export class SecureStorage {
  private static encrypt(data: string): string {
    return AES.encrypt(data, ENCRYPTION_KEY).toString()
  }

  private static decrypt(encryptedData: string): string {
    const bytes = AES.decrypt(encryptedData, ENCRYPTION_KEY)
    return bytes.toString(enc.Utf8)
  }

  private static isExpired(item: SecureStorageItem<any>): boolean {
    if (!item.expiresAt) return false
    return Date.now() > item.expiresAt
  }

  static setItem<T>(key: string, data: T, expirationHours?: number): void {
    try {
      const expirationTime = expirationHours ? Date.now() + (expirationHours * 60 * 60 * 1000) : undefined
      const item: SecureStorageItem<T> = {
        data,
        timestamp: Date.now(),
        ...(expirationTime && { expiresAt: expirationTime })
      }

      const encrypted = this.encrypt(JSON.stringify(item))
      localStorage.setItem(`secure_${key}`, encrypted)
    } catch (error) {
      console.error(`Failed to securely store ${key}:`, error)
    }
  }

  static getItem<T>(key: string): T | null {
    try {
      const encrypted = localStorage.getItem(`secure_${key}`)
      if (!encrypted) return null

      const decrypted = this.decrypt(encrypted)
      const item: SecureStorageItem<T> = JSON.parse(decrypted)

      if (this.isExpired(item)) {
        this.removeItem(key)
        return null
      }

      return item.data
    } catch (error) {
      console.error(`Failed to retrieve ${key} from secure storage:`, error)
      this.removeItem(key) // Clean up corrupted data
      return null
    }
  }

  static removeItem(key: string): void {
    try {
      localStorage.removeItem(`secure_${key}`)
    } catch (error) {
      console.error(`Failed to remove ${key} from secure storage:`, error)
    }
  }

  static clear(): void {
    try {
      const keys = Object.keys(localStorage)
      keys.forEach(key => {
        if (key.startsWith('secure_')) {
          localStorage.removeItem(key)
        }
      })
    } catch (error) {
      console.error('Failed to clear secure storage:', error)
    }
  }

  static hasItem(key: string): boolean {
    return this.getItem(key) !== null
  }

  // Wallet-specific methods
  static setWalletConnectionState(state: WalletConnectionState): void {
    this.setItem('wallet_connection', state, 24) // 24 hours expiration
  }

  static getWalletConnectionState(): WalletConnectionState | null {
    return this.getItem<WalletConnectionState>('wallet_connection')
  }

  static clearWalletConnectionState(): void {
    this.removeItem('wallet_connection')
  }

  static updateWalletConnectionState(updates: Partial<WalletConnectionState>): void {
    const existing = this.getWalletConnectionState()
    if (existing) {
      this.setWalletConnectionState({ ...existing, ...updates })
    }
  }

  static setUserPreferences(preferences: Record<string, any>): void {
    this.setItem('user_preferences', preferences)
  }

  static getUserPreferences(): Record<string, any> | null {
    return this.getItem<Record<string, any>>('user_preferences')
  }

  static setLastActivity(): void {
    this.setItem('last_activity', Date.now(), 24)
  }

  static getLastActivity(): number | null {
    return this.getItem<number>('last_activity')
  }

  static isRecentActivity(thresholdMinutes: number = 30): boolean {
    const lastActivity = this.getLastActivity()
    if (!lastActivity) return false
    
    const thresholdMs = thresholdMinutes * 60 * 1000
    return (Date.now() - lastActivity) <= thresholdMs
  }

  // Security audit methods
  static getStorageInfo(): {
    totalItems: number
    items: Array<{ key: string; timestamp: number; expiresAt?: number; size: number }>
  } {
    const keys = Object.keys(localStorage).filter(key => key.startsWith('secure_'))
    const items = keys.map(key => {
      try {
        const encrypted = localStorage.getItem(key)
        if (!encrypted) return null

        const decrypted = this.decrypt(encrypted)
        const item: SecureStorageItem<any> = JSON.parse(decrypted)
        
        return {
          key: key.replace('secure_', ''),
          timestamp: item.timestamp,
          expiresAt: item.expiresAt,
          size: encrypted.length
        }
      } catch {
        return null
      }
    }).filter(Boolean) as Array<{ key: string; timestamp: number; expiresAt?: number; size: number }>

    return {
      totalItems: items.length,
      items
    }
  }

  static cleanup(): void {
    console.log('Running secure storage cleanup...')
    const keys = Object.keys(localStorage).filter(key => key.startsWith('secure_'))
    let cleanedCount = 0

    keys.forEach(key => {
      try {
        const encrypted = localStorage.getItem(key)
        if (!encrypted) return

        const decrypted = this.decrypt(encrypted)
        const item: SecureStorageItem<any> = JSON.parse(decrypted)

        if (this.isExpired(item)) {
          localStorage.removeItem(key)
          cleanedCount++
        }
      } catch {
        // Remove corrupted items
        localStorage.removeItem(key)
        cleanedCount++
      }
    })

    console.log(`Cleaned up ${cleanedCount} expired/corrupted items from secure storage`)
  }
}