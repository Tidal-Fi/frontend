import { useSession, getSession } from 'next-auth/react'
import { EncryptedSessionStorage } from './sessionStorage'
import { useEffect, useRef } from 'react'

export interface SessionRefreshConfig {
  refreshThresholdMs: number // Refresh when this many ms remain
  maxSessionAge: number // Maximum session age in ms
  checkInterval: number // How often to check session validity
}

const DEFAULT_CONFIG: SessionRefreshConfig = {
  refreshThresholdMs: 15 * 60 * 1000, // 15 minutes
  maxSessionAge: 24 * 60 * 60 * 1000, // 24 hours
  checkInterval: 60 * 1000 // 1 minute
}

export class SessionRefreshService {
  private static refreshInterval: NodeJS.Timeout | null = null
  private static config: SessionRefreshConfig = DEFAULT_CONFIG
  private static onSessionExpiredCallback?: () => void

  static configure(config: Partial<SessionRefreshConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  static setOnSessionExpired(callback: () => void) {
    this.onSessionExpiredCallback = callback
  }

  private static async checkSessionValidity(): Promise<boolean> {
    try {
      const session = await getSession()
      const localSession = EncryptedSessionStorage.getSession()

      if (!session || !localSession) {
        return false
      }

      // Check if session is near expiration
      const sessionAge = Date.now() - localSession.timestamp
      const isNearExpiration = sessionAge > (this.config.maxSessionAge - this.config.refreshThresholdMs)
      
      if (isNearExpiration) {
        console.log('Session near expiration, attempting refresh...')
        return this.refreshSession()
      }

      return true
    } catch (error) {
      console.error('Session validity check failed:', error)
      return false
    }
  }

  private static async refreshSession(): Promise<boolean> {
    try {
      const localSession = EncryptedSessionStorage.getSession()
      if (!localSession) {
        return false
      }

      // Update local session timestamp
      EncryptedSessionStorage.updateSession({
        timestamp: Date.now()
      })

      // Trigger NextAuth session refresh
      const event = new Event('visibilitychange')
      document.dispatchEvent(event)

      return true
    } catch (error) {
      console.error('Session refresh failed:', error)
      return false
    }
  }

  private static async handleSessionExpiry() {
    console.log('Session expired, cleaning up...')
    
    // Clear local storage
    EncryptedSessionStorage.clearSession()
    
    // Call expiration callback
    if (this.onSessionExpiredCallback) {
      this.onSessionExpiredCallback()
    }
    
    // Stop monitoring
    this.stopMonitoring()
  }

  static startMonitoring() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval)
    }

    this.refreshInterval = setInterval(async () => {
      const isValid = await this.checkSessionValidity()
      
      if (!isValid) {
        await this.handleSessionExpiry()
      }
    }, this.config.checkInterval)

    console.log('Session monitoring started')
  }

  static stopMonitoring() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval)
      this.refreshInterval = null
    }
    console.log('Session monitoring stopped')
  }

  static async forceRefresh(): Promise<boolean> {
    return this.refreshSession()
  }

  static getSessionTimeRemaining(): number {
    const localSession = EncryptedSessionStorage.getSession()
    if (!localSession) {
      return 0
    }

    const sessionAge = Date.now() - localSession.timestamp
    return Math.max(0, this.config.maxSessionAge - sessionAge)
  }

  static isSessionNearExpiration(): boolean {
    const timeRemaining = this.getSessionTimeRemaining()
    return timeRemaining <= this.config.refreshThresholdMs
  }
}

// React hook for automatic session management
export function useSessionRefresh(config?: Partial<SessionRefreshConfig>) {
  const { data: session, status } = useSession()
  const hasStartedRef = useRef(false)

  useEffect(() => {
    if (config) {
      SessionRefreshService.configure(config)
    }
  }, [config])

  useEffect(() => {
    if (status === 'authenticated' && session && !hasStartedRef.current) {
      SessionRefreshService.startMonitoring()
      hasStartedRef.current = true
    }

    if (status === 'unauthenticated' && hasStartedRef.current) {
      SessionRefreshService.stopMonitoring()
      hasStartedRef.current = false
    }

    return () => {
      if (hasStartedRef.current) {
        SessionRefreshService.stopMonitoring()
        hasStartedRef.current = false
      }
    }
  }, [status, session])

  return {
    timeRemaining: SessionRefreshService.getSessionTimeRemaining(),
    isNearExpiration: SessionRefreshService.isSessionNearExpiration(),
    forceRefresh: SessionRefreshService.forceRefresh
  }
}