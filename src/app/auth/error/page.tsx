'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

const ERROR_MESSAGES: Record<string, { title: string; description: string }> = {
  Configuration: {
    title: 'Server Configuration Error',
    description: 'There is a problem with the server configuration. Please contact support.'
  },
  AccessDenied: {
    title: 'Access Denied',
    description: 'You do not have permission to sign in with this wallet address.'
  },
  Verification: {
    title: 'Verification Failed',
    description: 'The signature verification failed. Please try connecting your wallet again.'
  },
  CredentialsSignin: {
    title: 'Authentication Failed',
    description: 'The wallet signature could not be verified. Please ensure your wallet is properly connected.'
  },
  SessionRequired: {
    title: 'Session Required',
    description: 'You must be signed in to view this page.'
  },
  Callback: {
    title: 'Authentication Error',
    description: 'There was an error during the authentication process. Please try again.'
  },
  Default: {
    title: 'Authentication Error',
    description: 'An unexpected error occurred during authentication. Please try again.'
  }
}

export default function AuthErrorPage() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error') || 'Default'
  const callbackUrl = searchParams.get('callbackUrl')

  const errorInfo = ERROR_MESSAGES[error] || ERROR_MESSAGES.Default

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-6 bg-white rounded-lg shadow-md">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <svg
              className="h-6 w-6 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          
          <h2 className="mt-4 text-center text-2xl font-bold text-gray-900">
            {errorInfo.title}
          </h2>
          
          <p className="mt-2 text-center text-sm text-gray-600">
            {errorInfo.description}
          </p>
          
          {error && error !== 'Default' && (
            <div className="mt-4 p-3 bg-gray-50 rounded-md">
              <p className="text-xs text-gray-500">
                Error code: {error}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Button asChild className="w-full">
            <Link href={callbackUrl ? `/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}` : '/auth/signin'}>
              Try Again
            </Link>
          </Button>
          
          <Button asChild variant="outline" className="w-full">
            <Link href="/">
              Return to Home
            </Link>
          </Button>
        </div>

        <div className="mt-6 text-center">
          <p className="text-xs text-gray-500">
            If this problem persists, please{' '}
            <a href="mailto:support@tidal-fi.com" className="text-blue-600 hover:text-blue-500">
              contact support
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}