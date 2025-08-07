import NextAuth from 'next-auth'
import type { NextAuthConfig } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { StarknetAuthService } from '@/services/starknetAuth'

export const config: NextAuthConfig = {
  providers: [
    CredentialsProvider({
      id: 'starknet',
      name: 'Starknet Wallet',
      credentials: {
        address: { label: 'Address', type: 'text' },
        signature: { label: 'Signature', type: 'text' },
        message: { label: 'Message', type: 'text' }
      },
      async authorize(credentials) {
        try {
          if (!credentials?.address || !credentials?.signature || !credentials?.message) {
            return null
          }

          const { address, signature, message } = credentials

          // Verify the signature using our Starknet authentication service
          const isValid = await StarknetAuthService.verifyAuthenticationData(
            message as string,
            signature as string,
            address as string
          )

          if (!isValid) {
            return null
          }

          // Return user object for successful authentication
          return {
            id: address as string,
            starknetAddress: address as string,
            name: `Starknet User ${(address as string).slice(0, 6)}...${(address as string).slice(-4)}`,
          }
        } catch (error) {
          console.error('Starknet authentication error:', error)
          return null
        }
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  jwt: {
    maxAge: 24 * 60 * 60, // 24 hours
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.starknetAddress = user.starknetAddress
      }
      return token
    },
    async session({ session, token }) {
      session.user.starknetAddress = token.starknetAddress as string
      session.user.id = token.starknetAddress as string
      return session
    }
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error'
  },
  secret: process.env.NEXTAUTH_SECRET || 'development-secret-change-in-production',
}

export const { handlers, auth, signIn, signOut } = NextAuth(config)