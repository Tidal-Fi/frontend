import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'

// Protected routes that require authentication
const PROTECTED_ROUTES = [
  '/dashboard',
  '/profile',
  '/transactions',
  '/analytics',
  '/api/protected'
]

// Public routes that don't require authentication
const PUBLIC_ROUTES = [
  '/',
  '/auth/signin',
  '/auth/error',
  '/api/auth',
  '/api/health'
]

// API routes that require authentication
const PROTECTED_API_ROUTES = [
  '/api/user',
  '/api/transactions',
  '/api/analytics',
  '/api/protected'
]

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some(route => pathname.startsWith(route))
}

function isPublicRoute(pathname: string): boolean {
  // Check exact matches for public routes
  if (PUBLIC_ROUTES.includes(pathname)) {
    return true
  }
  
  // Check if it's a NextAuth API route
  if (pathname.startsWith('/api/auth/')) {
    return true
  }
  
  return false
}

function isProtectedAPIRoute(pathname: string): boolean {
  return PROTECTED_API_ROUTES.some(route => pathname.startsWith(route))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // Skip middleware for static files and Next.js internals
  if (
    pathname.includes('._next/') ||
    pathname.includes('/favicon.ico') ||
    pathname.includes('/api/_next') ||
    pathname.startsWith('/_next/') ||
    pathname.includes('.') && !pathname.includes('/api/')
  ) {
    return NextResponse.next()
  }

  try {
    // Get the session
    const session = await auth()
    const isAuthenticated = !!session?.user?.starknetAddress

    // Handle API routes
    if (pathname.startsWith('/api/')) {
      if (isProtectedAPIRoute(pathname)) {
        if (!isAuthenticated) {
          return NextResponse.json(
            { error: 'Unauthorized - Starknet wallet authentication required' },
            { status: 401 }
          )
        }
        
        // Add user info to headers for API routes
        const response = NextResponse.next()
        response.headers.set('x-user-address', session!.user.starknetAddress)
        response.headers.set('x-user-id', session!.user.id || session!.user.starknetAddress)
        return response
      }
      
      // Public API routes
      return NextResponse.next()
    }

    // Handle protected page routes
    if (isProtectedRoute(pathname)) {
      if (!isAuthenticated) {
        const url = request.nextUrl.clone()
        url.pathname = '/auth/signin'
        url.searchParams.set('callbackUrl', pathname)
        return NextResponse.redirect(url)
      }
    }

    // Handle public routes
    if (isPublicRoute(pathname)) {
      // If user is authenticated and trying to access signin, redirect to dashboard
      if (pathname === '/auth/signin' && isAuthenticated) {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
      
      return NextResponse.next()
    }

    // Handle authenticated users on root
    if (pathname === '/' && isAuthenticated) {
      // Optional: redirect authenticated users to dashboard
      // Uncomment if you want this behavior
      // const url = request.nextUrl.clone()
      // url.pathname = '/dashboard'
      // return NextResponse.redirect(url)
    }

    return NextResponse.next()
    
  } catch (error) {
    console.error('Middleware error:', error)
    
    // On authentication errors, redirect to signin for protected routes
    if (isProtectedRoute(pathname)) {
      const url = request.nextUrl.clone()
      url.pathname = '/auth/signin'
      url.searchParams.set('error', 'authentication_error')
      return NextResponse.redirect(url)
    }
    
    // For API routes, return error
    if (pathname.startsWith('/api/') && isProtectedAPIRoute(pathname)) {
      return NextResponse.json(
        { error: 'Authentication service unavailable' },
        { status: 503 }
      )
    }
    
    return NextResponse.next()
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
}