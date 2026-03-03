import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './types'

// Check if using placeholder config
const isPlaceholder = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  return !url || url.includes('demo-placeholder') || url.includes('your-project')
}

// Placeholder client for demo mode
function createPlaceholderClient() {
  return {
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      signInWithPassword: async () => ({ data: { user: null }, error: { message: 'Demo mode - configure Supabase first' } }),
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: () => ({
      select: () => ({ data: [], error: null, single: async () => ({ data: null, error: null }) }),
      insert: () => ({ data: null, error: null }),
      update: () => ({ data: null, error: null }),
      delete: () => ({ data: null, error: null }),
      upsert: () => ({ data: null, error: null }),
      eq: function() { return this },
      neq: function() { return this },
      gt: function() { return this },
      gte: function() { return this },
      lt: function() { return this },
      lte: function() { return this },
      like: function() { return this },
      ilike: function() { return this },
      in: function() { return this },
      order: function() { return this },
      limit: function() { return this },
      single: async () => ({ data: null, error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
    }),
    rpc: async () => ({ data: null, error: { message: 'Demo mode - configure Supabase first' } }),
  } as unknown as ReturnType<typeof createBrowserClient<Database>>
}

export function createClient() {
  if (isPlaceholder()) {
    return createPlaceholderClient()
  }

  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
