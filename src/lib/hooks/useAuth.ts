'use client'

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Profile, UserRole } from '@/types'

interface AuthState {
  user: Profile | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
  setUser: (user: Profile | null) => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,

      login: async (email: string, _password: string) => {
        try {
          const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: _password })
          })

          const data = await response.json()

          if (data.success && data.user) {
            set({ 
              user: data.user, 
              isAuthenticated: true, 
              isLoading: false 
            })
            return { success: true }
          }

          return { success: false, error: data.error || 'Login gagal' }
        } catch (error) {
          console.error('Login error:', error)
          return { success: false, error: 'Terjadi kesalahan saat login' }
        }
      },

      logout: async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST' })
        } catch (error) {
          console.error('Logout error:', error)
        } finally {
          set({ 
            user: null, 
            isAuthenticated: false, 
            isLoading: false 
          })
        }
      },

      checkAuth: async () => {
        try {
          const response = await fetch('/api/auth/me')
          const data = await response.json()

          if (data.success && data.user) {
            set({ 
              user: data.user, 
              isAuthenticated: true, 
              isLoading: false 
            })
          } else {
            set({ 
              user: null, 
              isAuthenticated: false, 
              isLoading: false 
            })
          }
        } catch (error) {
          console.error('Auth check error:', error)
          set({ 
            user: null, 
            isAuthenticated: false, 
            isLoading: false 
          })
        }
      },

      setUser: (user) => {
        set({ 
          user, 
          isAuthenticated: !!user, 
          isLoading: false 
        })
      }
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ 
        user: state.user, 
        isAuthenticated: state.isAuthenticated 
      })
    }
  )
)

// Helper hooks
export const useUser = () => useAuth((state) => state.user)
export const useIsAuthenticated = () => useAuth((state) => state.isAuthenticated)
export const useIsAdmin = () => useAuth((state) => state.user?.role === 'admin')
export const useIsCashier = () => useAuth((state) => state.user?.role === 'cashier')

// Role guard component
export function hasRole(user: Profile | null, roles: UserRole[]): boolean {
  if (!user) return false
  return roles.includes(user.role as UserRole)
}

// Check if user can access admin features
export function canAccessAdmin(user: Profile | null): boolean {
  return hasRole(user, ['admin'])
}

// Check if user can access cashier features
export function canAccessCashier(user: Profile | null): boolean {
  return hasRole(user, ['admin', 'cashier'])
}
