import { AES, enc } from 'crypto-js'

const STORAGE_KEY = 'starknet_session'
const ENCRYPTION_KEY = process.env.NEXT_PUBLIC_SESSION_ENCRYPTION_KEY || 'default-key-change-in-production'

export interface SessionData {
  starknetAddress: string
  network: 'SN_MAIN' | 'SN_SEPOLIA'
  connectedWallet: string
  timestamp: number
}

export class EncryptedSessionStorage {
  private static encrypt(data: string): string {
    return AES.encrypt(data, ENCRYPTION_KEY).toString()
  }

  private static decrypt(encryptedData: string): string {
    const bytes = AES.decrypt(encryptedData, ENCRYPTION_KEY)
    return bytes.toString(enc.Utf8)
  }

  static setSession(data: SessionData): void {
    try {
      const sessionData = {
        ...data,
        timestamp: Date.now()
      }
      const encrypted = this.encrypt(JSON.stringify(sessionData))
      localStorage.setItem(STORAGE_KEY, encrypted)
    } catch (error) {
      console.error('Failed to store encrypted session:', error)
    }
  }

  static getSession(): SessionData | null {
    try {
      const encrypted = localStorage.getItem(STORAGE_KEY)
      if (!encrypted) return null

      const decrypted = this.decrypt(encrypted)
      const data = JSON.parse(decrypted) as SessionData

      // Check if session is expired (24 hours)
      const isExpired = Date.now() - data.timestamp > 24 * 60 * 60 * 1000
      if (isExpired) {
        this.clearSession()
        return null
      }

      return data
    } catch (error) {
      console.error('Failed to retrieve encrypted session:', error)
      this.clearSession()
      return null
    }
  }

  static clearSession(): void {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.error('Failed to clear session:', error)
    }
  }

  static updateSession(updates: Partial<SessionData>): void {
    const existing = this.getSession()
    if (existing) {
      this.setSession({ ...existing, ...updates })
    }
  }

  static isSessionValid(): boolean {
    const session = this.getSession()
    return session !== null
  }
}