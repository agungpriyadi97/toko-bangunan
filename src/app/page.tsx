import { redirect } from 'next/navigation'

// Check if using placeholder config
function isPlaceholderConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  return !url || url.includes('demo-placeholder') || url.includes('your-project')
}

export default async function Home() {
  // Redirect to setup if using placeholder
  if (isPlaceholderConfig()) {
    redirect('/setup')
  }
  
  // Dynamic import to avoid build errors with placeholder config
  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  // Get user role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role === 'admin') {
    redirect('/dashboard/admin')
  } else {
    redirect('/dashboard/cashier')
  }
}
