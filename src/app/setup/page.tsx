'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { 
  Database, Key, ExternalLink, Copy, Check, AlertCircle, 
  Terminal, FileCode, UserPlus, Shield, Store
} from 'lucide-react'

export default function SetupPage() {
  const [supabaseUrl, setSupabaseUrl] = useState('')
  const [supabaseKey, setSupabaseKey] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const envContent = `# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=${supabaseUrl || 'https://your-project.supabase.co'}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${supabaseKey || 'your-anon-key-here'}

# App Configuration
NEXT_PUBLIC_APP_NAME="Toko Material"
NEXT_PUBLIC_APP_URL=http://localhost:3000`

  const profileSql = `-- Setelah membuat user via Supabase Auth, jalankan:
INSERT INTO profiles (id, full_name, role) 
VALUES (
  'user-uuid-dari-auth', 
  'Nama Admin', 
  'admin'
);`

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center py-8">
          <div className="mx-auto mb-4 w-16 h-16 bg-primary rounded-2xl flex items-center justify-center shadow-lg">
            <Store className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Setup Toko Material</h1>
          <p className="text-gray-600 mt-2">Konfigurasi Supabase untuk memulai</p>
        </div>

        {/* Alert */}
        <Alert className="bg-yellow-50 border-yellow-200">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          <AlertTitle className="text-yellow-800">Konfigurasi Diperlukan</AlertTitle>
          <AlertDescription className="text-yellow-700">
            Aplikasi memerlukan konfigurasi Supabase untuk berjalan. Ikuti langkah-langkah di bawah ini.
          </AlertDescription>
        </Alert>

        {/* Step 1: Create Supabase Project */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">1</Badge>
              Buat Project Supabase
            </CardTitle>
            <CardDescription>
              Buat project baru di Supabase atau gunakan project yang sudah ada
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3 text-sm">
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">a.</span>
                <span>Kunjungi <a href="https://supabase.com" target="_blank" rel="noopener" className="text-blue-600 hover:underline inline-flex items-center gap-1">supabase.com <ExternalLink className="w-3 h-3" /></a></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">b.</span>
                <span>Klik "New Project" dan isi detail project</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">c.</span>
                <span>Tunggu hingga project selesai dibuat (~2 menit)</span>
              </li>
            </ol>
          </CardContent>
        </Card>

        {/* Step 2: Run Migration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">2</Badge>
              Jalankan SQL Migration
            </CardTitle>
            <CardDescription>
              Buat tabel dan fungsi di database Supabase
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3 text-sm">
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">a.</span>
                <span>Buka project Supabase Anda</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">b.</span>
                <span>Pergi ke <code className="bg-gray-100 px-1 rounded">SQL Editor</code> di sidebar kiri</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">c.</span>
                <span>Buat query baru dan paste konten dari file:</span>
              </li>
            </ol>
            <div className="bg-gray-900 rounded-lg p-4 text-green-400 font-mono text-xs overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-500">supabase/migrations/001_initial_schema.sql</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-gray-400 hover:text-white h-6"
                  onClick={() => copyToClipboard('Copy migration file content from the project', 'migration')}
                >
                  {copied === 'migration' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-gray-500">-- Buka file dan copy seluruh isi ke SQL Editor</p>
            </div>
            <ol className="space-y-3 text-sm" start={4}>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">d.</span>
                <span>Klik "Run" untuk menjalankan migration</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">e.</span>
                <span>Lakukan hal yang sama untuk file <code className="bg-gray-100 px-1 rounded">supabase/seeds/001_seed_data.sql</code></span>
              </li>
            </ol>
          </CardContent>
        </Card>

        {/* Step 3: Get API Keys */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">3</Badge>
              Dapatkan API Keys
            </CardTitle>
            <CardDescription>
              Salin URL dan Anon Key dari project settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3 text-sm">
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">a.</span>
                <span>Pergi ke <code className="bg-gray-100 px-1 rounded">Settings → API</code></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">b.</span>
                <span>Copy "Project URL" dan "anon public" key</span>
              </li>
            </ol>
            
            <div className="grid gap-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="url" className="flex items-center gap-2">
                  <Database className="w-4 h-4" />
                  Project URL
                </Label>
                <Input
                  id="url"
                  placeholder="https://your-project.supabase.co"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="key" className="flex items-center gap-2">
                  <Key className="w-4 h-4" />
                  Anon Key
                </Label>
                <Input
                  id="key"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  value={supabaseKey}
                  onChange={(e) => setSupabaseKey(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Step 4: Configure Environment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">4</Badge>
              Konfigurasi Environment
            </CardTitle>
            <CardDescription>
              Buat file .env.local dengan konfigurasi berikut
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-500">.env.local</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-gray-400 hover:text-white h-6"
                  onClick={() => copyToClipboard(envContent, 'env')}
                >
                  {copied === 'env' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <pre className="text-green-400 whitespace-pre-wrap">{envContent}</pre>
            </div>
            <p className="text-sm text-gray-600 mt-3">
              <Terminal className="w-4 h-4 inline mr-1" />
              File ini harus berada di root folder proyek
            </p>
          </CardContent>
        </Card>

        {/* Step 5: Create User */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">5</Badge>
              Buat User Admin
            </CardTitle>
            <CardDescription>
              Buat akun admin untuk login ke aplikasi
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3 text-sm">
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">a.</span>
                <span>Pergi ke <code className="bg-gray-100 px-1 rounded">Authentication → Users</code></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">b.</span>
                <span>Klik "Add user" → "Create new user"</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">c.</span>
                <span>Isi email dan password untuk admin</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium text-primary">d.</span>
                <span>Copy User ID yang dibuat, lalu jalankan SQL berikut di SQL Editor:</span>
              </li>
            </ol>
            
            <div className="bg-gray-900 rounded-lg p-4 font-mono text-xs overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-500">SQL</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-gray-400 hover:text-white h-6"
                  onClick={() => copyToClipboard(profileSql, 'sql')}
                >
                  {copied === 'sql' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <pre className="text-green-400 whitespace-pre-wrap">{profileSql}</pre>
            </div>
          </CardContent>
        </Card>

        {/* Step 6: Restart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">6</Badge>
              Restart & Mulai
            </CardTitle>
            <CardDescription>
              Jalankan ulang aplikasi setelah konfigurasi
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm">
              <p className="text-gray-500 mb-2"># Restart development server</p>
              <p className="text-green-400">bun run dev</p>
            </div>
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
              <Shield className="w-4 h-4" />
              <span>PIN Admin default: <code className="bg-gray-100 px-2 py-0.5 rounded font-bold">123456</code></span>
            </div>
          </CardContent>
        </Card>

        {/* Done */}
        <div className="text-center py-8">
          <Button size="lg" onClick={() => window.location.reload()}>
            Saya Sudah Konfigurasi - Refresh Halaman
          </Button>
          <p className="text-sm text-gray-500 mt-4">
            Setelah refresh, jika konfigurasi benar, Anda akan diarahkan ke halaman login.
          </p>
        </div>
      </div>
    </div>
  )
}
