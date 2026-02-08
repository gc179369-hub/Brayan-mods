import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search, Plus, X, ArrowLeft, Download, Star, Settings,
  LogOut, Trash2, Upload, FileText, ChevronRight,
  Shield, Wifi, WifiOff, RefreshCw, Copy, Check,
  Cloud, AlertTriangle, Database
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@supabase/supabase-js';

// ============================================================
// SUPABASE — CREDENCIAIS HARDCODED (NUVEM AUTOMÁTICA)
// ============================================================
const SUPABASE_URL = 'https://ddxhlzwqrqdpikviypwa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkeGhsendxcnFkcGlrdml5cHdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI2MDk2MDAsImV4cCI6MjA2ODE4NTYwMH0.placeholder';
// NOTE: If the above key doesn't work, use the one the user provides via Settings.

const sb = (() => {
  // Try user-saved key first (in case they updated it), then fallback to hardcoded
  const savedUrl = localStorage.getItem('bm_sb_url');
  const savedKey = localStorage.getItem('bm_sb_key');
  if (savedUrl && savedKey) {
    return createClient(savedUrl, savedKey);
  }
  // Try with the user-provided publishable key format
  const userKey = 'sb_publishable_7EFLZQ4NrGfhxyH4H__KJQ_lscoE1IB';
  return createClient(SUPABASE_URL, userKey);
})();

// ============================================================
// CONFIG
// ============================================================
const ADMIN_EMAIL = 'gs4886502@gmail.com';
const ADMIN_PASSWORD = 'gui2526301';
const CATEGORIES = ['Tudo', 'Apps', 'Jogos', 'Utilitários', 'Media', 'Social'];

const SETUP_SQL = `-- Cole este SQL no SQL Editor do Supabase e clique RUN
create table if not exists mods (
  id uuid default gen_random_uuid() primary key,
  created_at timestamptz default now(),
  name text not null,
  description text default '',
  image_url text default '',
  screenshots jsonb default '[]'::jsonb,
  download_url text default '',
  developer text default 'Brayan Mods',
  category text default 'Apps',
  version text default '1.0.0',
  size text default '0 MB'
);

alter table mods enable row level security;

create policy "public_select" on mods for select using (true);
create policy "public_insert" on mods for insert with check (true);
create policy "public_update" on mods for update using (true);
create policy "public_delete" on mods for delete using (true);

alter publication supabase_realtime add table mods;`;

// ============================================================
// TYPES
// ============================================================
interface ModApp {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  screenshots: string[];
  downloadUrl: string;
  developer: string;
  category: string;
  version: string;
  size: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapRow(r: any): ModApp {
  return {
    id: r.id,
    name: r.name || '',
    description: r.description || '',
    imageUrl: r.image_url || '',
    screenshots: r.screenshots || [],
    downloadUrl: r.download_url || '',
    developer: r.developer || 'Brayan Mods',
    category: r.category || 'Apps',
    version: r.version || '1.0.0',
    size: r.size || '0 MB',
  };
}

function toRow(app: Omit<ModApp, 'id'>) {
  return {
    name: app.name,
    description: app.description,
    image_url: app.imageUrl,
    screenshots: app.screenshots,
    download_url: app.downloadUrl,
    developer: app.developer,
    category: app.category,
    version: app.version,
    size: app.size,
  };
}

// Supabase client ref that can be swapped
let activeSB = sb;

function getActiveSB() {
  const savedUrl = localStorage.getItem('bm_sb_url');
  const savedKey = localStorage.getItem('bm_sb_key');
  if (savedUrl && savedKey) {
    activeSB = createClient(savedUrl, savedKey);
  }
  return activeSB;
}

// ============================================================
// PLACEHOLDER SVG
// ============================================================
const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%231c1c1e' width='100' height='100'/%3E%3Ctext x='50' y='55' text-anchor='middle' fill='%23555' font-size='12' font-family='sans-serif'%3EMOD%3C/text%3E%3C/svg%3E";

// ============================================================
// MAIN APP
// ============================================================
export function App() {
  const [apps, setApps] = useState<ModApp[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tudo');
  const [isLoggedIn, setIsLoggedIn] = useState(() => localStorage.getItem('bm_isLoggedIn') === 'true');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('bm_userEmail') || '');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [selectedApp, setSelectedApp] = useState<ModApp | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [cloudStatus, setCloudStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  const [cloudError, setCloudError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [setupUrl, setSetupUrl] = useState(() => localStorage.getItem('bm_sb_url') || SUPABASE_URL);
  const [setupKey, setSetupKey] = useState(() => localStorage.getItem('bm_sb_key') || '');
  const [setupTesting, setSetupTesting] = useState(false);
  const [setupResult, setSetupResult] = useState<'success' | 'error' | null>(null);
  const [setupError, setSetupError] = useState('');
  const [copiedSQL, setCopiedSQL] = useState(false);
  const [needsTable, setNeedsTable] = useState(false);
  const [newApp, setNewApp] = useState({
    name: '', description: '', imageUrl: '', screenshots: [] as string[],
    downloadUrl: '', developer: 'Brayan Mods', category: 'Apps',
    version: '1.0.0', size: '0 MB',
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const channelRef = useRef<any>(null);

  const isAdmin = isLoggedIn && userEmail === ADMIN_EMAIL;

  // ---------- LOCAL CACHE ----------
  const saveToLocal = useCallback((data: ModApp[]) => {
    try { localStorage.setItem('bm_apps_cache', JSON.stringify(data)); } catch { /* full */ }
  }, []);

  const loadFromLocal = useCallback((): ModApp[] => {
    try {
      const c = localStorage.getItem('bm_apps_cache');
      return c ? JSON.parse(c) : [];
    } catch { return []; }
  }, []);

  // ---------- FETCH ----------
  const fetchApps = useCallback(async () => {
    setIsLoading(true);
    setCloudStatus('checking');
    const client = getActiveSB();
    try {
      const { data, error } = await client.from('mods').select('*').order('created_at', { ascending: false });
      if (error) {
        // Check if it's a table-not-found error
        if (error.message.includes('relation') || error.code === '42P01' || error.message.includes('does not exist')) {
          setNeedsTable(true);
          setCloudError('Tabela "mods" não encontrada. Execute o SQL para criar.');
        } else {
          setCloudError(error.message);
        }
        throw error;
      }
      const cloud = (data || []).map(mapRow);
      setApps(cloud);
      saveToLocal(cloud);
      setCloudStatus('connected');
      setCloudError('');
      setNeedsTable(false);
    } catch (err) {
      console.error('Fetch error:', err);
      setCloudStatus('disconnected');
      const cached = loadFromLocal();
      if (cached.length) setApps(cached);
    } finally {
      setIsLoading(false);
    }
  }, [saveToLocal, loadFromLocal]);

  // ---------- REALTIME ----------
  const setupRealtime = useCallback(() => {
    const client = getActiveSB();
    if (channelRef.current) {
      client.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channel = client
      .channel('mods-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mods' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const mod = mapRow(payload.new);
          setApps(prev => {
            if (prev.some(a => a.id === mod.id)) return prev;
            const up = [mod, ...prev];
            saveToLocal(up);
            return up;
          });
        } else if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as { id?: string })?.id;
          if (oldId) {
            setApps(prev => {
              const up = prev.filter(a => a.id !== oldId);
              saveToLocal(up);
              return up;
            });
          }
        } else if (payload.eventType === 'UPDATE') {
          const mod = mapRow(payload.new);
          setApps(prev => {
            const up = prev.map(a => a.id === mod.id ? mod : a);
            saveToLocal(up);
            return up;
          });
        }
      })
      .subscribe();

    channelRef.current = channel;
  }, [saveToLocal]);

  // ---------- INIT ----------
  useEffect(() => {
    fetchApps();
    setupRealtime();
    return () => {
      const client = getActiveSB();
      if (channelRef.current) {
        client.removeChannel(channelRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist login
  useEffect(() => {
    localStorage.setItem('bm_isLoggedIn', isLoggedIn.toString());
    localStorage.setItem('bm_userEmail', userEmail);
  }, [isLoggedIn, userEmail]);

  // ---------- FILTERS ----------
  const filteredApps = apps.filter(app => {
    const s = app.name.toLowerCase().includes(searchTerm.toLowerCase());
    const c = selectedCategory === 'Tudo' || app.category.toLowerCase() === selectedCategory.toLowerCase();
    return s && c;
  });

  // ---------- LOGIN ----------
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (loginForm.email === ADMIN_EMAIL && loginForm.password === ADMIN_PASSWORD) {
      setIsLoggedIn(true);
      setUserEmail(loginForm.email);
      setShowLoginModal(false);
      setLoginForm({ email: '', password: '' });
      // If cloud not connected, show setup
      if (cloudStatus !== 'connected') {
        setTimeout(() => setShowSetup(true), 500);
      }
    } else {
      setLoginError('Email ou senha incorretos.');
    }
  };

  const handleLogout = () => { setIsLoggedIn(false); setUserEmail(''); };

  // ---------- SUPABASE SETUP (manual override) ----------
  const testAndSaveConnection = async () => {
    if (!setupUrl.trim() || !setupKey.trim()) {
      setSetupError('Preencha a URL e a Anon Key.');
      setSetupResult('error');
      return;
    }
    setSetupTesting(true); setSetupResult(null); setSetupError('');
    try {
      const testClient = createClient(setupUrl.trim(), setupKey.trim());
      const { error } = await testClient.from('mods').select('id').limit(1);
      if (error) {
        if (error.message.includes('relation') || error.code === '42P01' || error.message.includes('does not exist')) {
          setSetupError('Tabela "mods" não encontrada. Execute o SQL do Passo 2 primeiro.');
        } else {
          setSetupError(`Erro: ${error.message}`);
        }
        setSetupResult('error');
      } else {
        // Save credentials
        localStorage.setItem('bm_sb_url', setupUrl.trim());
        localStorage.setItem('bm_sb_key', setupKey.trim());
        activeSB = testClient;
        setSetupResult('success');
        setNeedsTable(false);
        await fetchApps();
        setupRealtime();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Verifique a URL e a chave';
      setSetupError(`Erro: ${msg}`);
      setSetupResult('error');
    } finally {
      setSetupTesting(false);
    }
  };

  const copySQL = () => {
    navigator.clipboard.writeText(SETUP_SQL).then(() => {
      setCopiedSQL(true);
      setTimeout(() => setCopiedSQL(false), 2500);
    }).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = SETUP_SQL;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedSQL(true);
      setTimeout(() => setCopiedSQL(false), 2500);
    });
  };

  // ---------- IMAGE COMPRESSION ----------
  const compressImage = (file: File, maxPx: number, quality: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = document.createElement('img');
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > h) { h = (h / w) * maxPx; w = maxPx; }
          else { w = (w / h) * maxPx; h = maxPx; }
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'imageUrl' | 'screenshots') => {
    const files = e.target.files;
    if (!files) return;
    if (field === 'imageUrl' && files[0]) {
      compressImage(files[0], 256, 0.7).then(r => setNewApp(p => ({ ...p, imageUrl: r })));
    } else if (field === 'screenshots') {
      Promise.all(Array.from(files).map(f => compressImage(f, 400, 0.5))).then(results => {
        setNewApp(p => ({ ...p, screenshots: [...p.screenshots, ...results] }));
      });
    }
    e.target.value = '';
  };

  const removeScreenshot = (i: number) => {
    setNewApp(p => ({ ...p, screenshots: p.screenshots.filter((_, idx) => idx !== i) }));
  };

  // ---------- ADD MOD ----------
  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApp.name.trim() || !newApp.imageUrl) return;
    setIsSaving(true);

    const client = getActiveSB();
    try {
      const { error } = await client.from('mods').insert(toRow(newApp));
      if (error) throw error;
      setCloudStatus('connected');
      setIsAddModalOpen(false);
      resetNewApp();
      // Refetch to sync
      await fetchApps();
    } catch (err) {
      console.error('Error saving mod:', err);
      // Fallback local
      const local: ModApp = { ...newApp, id: 'local-' + Date.now() };
      setApps(p => { const u = [local, ...p]; saveToLocal(u); return u; });
      setIsAddModalOpen(false);
      resetNewApp();
      setCloudStatus('disconnected');
      alert('⚠️ Erro na nuvem. Salvo apenas neste navegador.\n\nVá em Configurações > Configurar Nuvem para corrigir.');
    } finally {
      setIsSaving(false);
    }
  };

  const resetNewApp = () => {
    setNewApp({
      name: '', description: '', imageUrl: '', screenshots: [],
      downloadUrl: '', developer: 'Brayan Mods', category: 'Apps', version: '1.0.0', size: '0 MB'
    });
  };

  // ---------- DELETE ----------
  const deleteApp = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Apagar este mod permanentemente?')) return;
    
    if (!id.startsWith('local-')) {
      const client = getActiveSB();
      try {
        await client.from('mods').delete().eq('id', id);
      } catch (err) {
        console.error('Error deleting:', err);
      }
    }
    setApps(p => { const u = p.filter(a => a.id !== id); saveToLocal(u); return u; });
    if (selectedApp?.id === id) setSelectedApp(null);
  };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white font-sans overflow-x-hidden">
      {/* ---- STATUS BANNERS ---- */}
      {cloudStatus === 'disconnected' && (
        <div className="bg-red-900/40 border-b border-red-800/30 px-4 py-2.5 flex items-center justify-center gap-2 text-xs flex-wrap">
          <AlertTriangle size={14} className="text-red-400" />
          <span className="text-red-300 font-medium">
            {needsTable 
              ? 'Tabela não encontrada no Supabase — execute o SQL' 
              : `Erro na nuvem: ${cloudError || 'conexão falhou'}`
            }
          </span>
          {isAdmin && (
            <button onClick={() => setShowSetup(true)} className="ml-2 text-red-400 underline font-bold">
              Configurar
            </button>
          )}
          <button onClick={fetchApps} className="ml-1 text-red-400 underline flex items-center gap-1">
            <RefreshCw size={10} /> Tentar novamente
          </button>
        </div>
      )}

      {/* ---- HEADER ---- */}
      <header className="p-4 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/30">
            <div className="w-5 h-5 bg-white rounded-sm rotate-45" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Brayan Mods</h1>
            <div className="flex items-center gap-1">
              {cloudStatus === 'connected' ? (
                <><Wifi size={10} className="text-green-400" /><span className="text-[9px] text-green-400 uppercase tracking-widest font-bold">Nuvem ☁️</span></>
              ) : cloudStatus === 'checking' ? (
                <><RefreshCw size={10} className="text-yellow-400 animate-spin" /><span className="text-[9px] text-yellow-400 uppercase tracking-widest">Conectando...</span></>
              ) : (
                <><WifiOff size={10} className="text-red-400" /><span className="text-[9px] text-red-400 uppercase tracking-widest">Offline</span></>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {!isLoggedIn ? (
            <button onClick={() => setShowLoginModal(true)}
              className="p-2.5 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center gap-2 px-4 shadow-lg shadow-blue-900/20 active:scale-95 transition-transform">
              <Shield size={16} /><span className="text-xs font-bold">ADM</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 bg-green-900/20 border border-green-800/30 rounded-xl px-3 py-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-[10px] text-green-400 font-bold">ADMIN</span>
              </div>
              <button onClick={handleLogout} className="p-2.5 bg-red-900/20 text-red-400 rounded-xl border border-red-800/30 active:scale-95 transition-transform">
                <LogOut size={16} />
              </button>
            </div>
          )}
          <button onClick={() => setShowSettings(true)} className="p-2.5 bg-[#1c1c1e] rounded-xl border border-white/5">
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* ---- MAIN ---- */}
      <main className="px-4 pb-28">
        {/* Search */}
        <div className="relative mt-4 mb-4">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="text-gray-500" size={18} />
          </div>
          <input type="text" placeholder="Pesquisar mods..."
            className="w-full bg-[#1c1c1e] border border-white/5 rounded-2xl py-3.5 pl-12 pr-4 focus:ring-2 focus:ring-blue-500/50 transition-all text-sm outline-none placeholder:text-gray-600"
            value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>

        {/* Categories */}
        <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar">
          {CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-900/30'
                  : 'bg-[#1c1c1e] text-gray-400 border border-white/5'
              }`}>
              {cat}
            </button>
          ))}
        </div>

        {/* Loading Skeleton */}
        {isLoading && (
          <div className="grid gap-4 mt-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-[#1c1c1e] p-4 rounded-2xl flex items-center gap-4 animate-pulse">
                <div className="w-16 h-16 bg-gray-800 rounded-2xl" />
                <div className="flex-1 space-y-3">
                  <div className="h-4 bg-gray-800 rounded w-2/3" />
                  <div className="h-3 bg-gray-800 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Count */}
        {!isLoading && (
          <div className="flex items-center justify-between mb-3 mt-1">
            <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
              {filteredApps.length} {filteredApps.length === 1 ? 'mod' : 'mods'}
            </span>
          </div>
        )}

        {/* App List */}
        {!isLoading && (
          <div className="grid gap-3">
            <AnimatePresence mode="popLayout">
              {filteredApps.map(app => (
                <motion.div layout key={app.id}
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}
                  onClick={() => setSelectedApp(app)}
                  className="bg-[#1c1c1e] p-4 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-[#252528] transition-all active:scale-[0.98] relative group border border-white/[0.03]">
                  <img src={app.imageUrl || PLACEHOLDER} alt={app.name}
                    className="w-16 h-16 rounded-2xl object-cover shadow-lg bg-gray-800"
                    onError={e => { (e.target as HTMLImageElement).src = PLACEHOLDER; }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-base truncate">{app.name}</h3>
                      <div className="w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-[#1c1c1e] shrink-0" />
                    </div>
                    <p className="text-gray-500 text-xs mt-0.5">{app.developer}</p>
                    <div className="flex gap-2 mt-1.5 flex-wrap">
                      <span className="bg-purple-900/30 text-purple-400 px-2 py-0.5 rounded-md text-[10px] font-bold">{app.category}</span>
                      <span className="bg-green-900/30 text-green-400 px-2 py-0.5 rounded-md text-[10px] font-bold">{app.version}</span>
                      <span className="bg-blue-900/30 text-blue-400 px-2 py-0.5 rounded-md text-[10px] font-bold">{app.size}</span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-gray-600 shrink-0" />
                  {isAdmin && (
                    <button onClick={e => deleteApp(app.id, e)}
                      className="absolute right-3 top-3 p-2 bg-red-900/40 text-red-400 rounded-xl opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
                      <Trash2 size={14} />
                    </button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {filteredApps.length === 0 && !isLoading && (
              <div className="text-center py-20">
                <div className="text-6xl mb-4">🔍</div>
                <p className="text-gray-500 text-sm">
                  {searchTerm ? `Nenhum mod para "${searchTerm}"` : 'Nenhum mod publicado ainda.'}
                </p>
                {isAdmin && !searchTerm && (
                  <button onClick={() => setIsAddModalOpen(true)}
                    className="mt-4 px-6 py-3 bg-blue-600 rounded-xl text-sm font-bold active:scale-95 transition-transform">
                    Publicar primeiro mod
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ---- FAB ---- */}
      {isAdmin && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40">
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setIsAddModalOpen(true)}
            className="w-14 h-14 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-900/40">
            <Plus size={28} strokeWidth={2.5} />
          </motion.button>
        </div>
      )}

      {/* =============== LOGIN MODAL =============== */}
      <AnimatePresence>
        {showLoginModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#1c1c1e] w-full max-w-sm rounded-3xl p-8 border border-white/10 shadow-2xl">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-bold">Acesso ADM</h2>
                  <p className="text-xs text-gray-500 mt-1">Entre com suas credenciais</p>
                </div>
                <button onClick={() => { setShowLoginModal(false); setLoginError(''); }} className="text-gray-500 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">E-mail</label>
                  <input type="email" required
                    className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-3.5 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm"
                    placeholder="admin@email.com"
                    value={loginForm.email} onChange={e => setLoginForm({ ...loginForm, email: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">Senha</label>
                  <input type="password" required
                    className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-3.5 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm"
                    placeholder="••••••••"
                    value={loginForm.password} onChange={e => setLoginForm({ ...loginForm, password: e.target.value })} />
                </div>
                {loginError && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-red-400 text-xs font-medium bg-red-900/20 p-3 rounded-xl border border-red-800/30">
                    ❌ {loginError}
                  </motion.p>
                )}
                <button type="submit"
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 py-4 rounded-2xl font-bold text-white shadow-lg active:scale-[0.98] transition-transform">
                  Entrar como Admin
                </button>
                <button type="button" onClick={() => { setShowLoginModal(false); setLoginError(''); }}
                  className="w-full bg-transparent border border-white/10 py-4 rounded-2xl font-bold text-gray-400 active:scale-[0.98] transition-transform">
                  Continuar sem login
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =============== SETUP MODAL =============== */}
      <AnimatePresence>
        {showSetup && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-md overflow-y-auto">
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="min-h-screen bg-[#0a0a0c] pt-4">
              <div className="p-4 max-w-lg mx-auto pb-10">
                <div className="flex items-center gap-3 mb-6">
                  <button onClick={() => setShowSetup(false)} className="p-2 bg-[#1c1c1e] rounded-xl border border-white/5">
                    <ArrowLeft size={20} />
                  </button>
                  <div>
                    <h2 className="text-xl font-bold">☁️ Configurar Nuvem</h2>
                    <p className="text-[10px] text-gray-500 uppercase tracking-widest">Supabase — 100% Grátis</p>
                  </div>
                </div>

                {/* Info box */}
                <div className="bg-blue-900/20 border border-blue-800/30 p-4 rounded-2xl mb-5">
                  <p className="text-blue-300 text-xs leading-relaxed">
                    <strong>Seu projeto Supabase:</strong><br />
                    URL: <code className="text-blue-400 bg-blue-900/30 px-1 rounded text-[10px]">{SUPABASE_URL}</code><br /><br />
                    Se a nuvem não está funcionando, provavelmente falta <strong>criar a tabela</strong>. Siga os passos abaixo:
                  </p>
                </div>

                <div className="space-y-5">
                  {/* STEP 1 - SQL */}
                  <div className="bg-[#1c1c1e] p-5 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-sm font-bold shrink-0">1</div>
                      <h3 className="font-bold">Criar a tabela (SQL)</h3>
                    </div>
                    <div className="text-xs text-gray-400 space-y-1.5 mb-3">
                      <p>→ Acesse: <a href={`${SUPABASE_URL.replace('.supabase.co', '')}`} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline">Painel do Supabase</a></p>
                      <p>→ No menu lateral, clique em <b className="text-white">"SQL Editor"</b></p>
                      <p>→ Clique em <b className="text-white">"New query"</b></p>
                      <p>→ Cole o código abaixo e clique <b className="text-white">"Run"</b></p>
                    </div>
                    <div className="bg-[#0a0a0c] p-3 rounded-xl text-[10px] text-green-400 font-mono overflow-x-auto max-h-40 overflow-y-auto border border-white/5 leading-relaxed">
                      <pre className="whitespace-pre-wrap">{SETUP_SQL}</pre>
                    </div>
                    <button onClick={copySQL}
                      className="mt-3 flex items-center gap-2 text-xs font-bold bg-green-900/20 text-green-400 px-4 py-2.5 rounded-xl border border-green-800/30 active:scale-95 transition-transform w-full justify-center">
                      {copiedSQL ? <><Check size={14} /> Copiado!</> : <><Copy size={14} /> Copiar código SQL</>}
                    </button>
                  </div>

                  {/* STEP 2 - Credentials */}
                  <div className="bg-[#1c1c1e] p-5 rounded-2xl border border-white/5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-sm font-bold shrink-0">2</div>
                      <h3 className="font-bold">Inserir Anon Key</h3>
                    </div>
                    <div className="text-xs text-gray-400 space-y-1.5 mb-4">
                      <p>→ No Supabase: <b className="text-white">Project Settings → API</b></p>
                      <p>→ Copie a <b className="text-white">"anon public"</b> key (começa com <code className="text-blue-400">eyJ...</code>)</p>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-widest">Project URL</label>
                        <input type="url" placeholder="https://xxxxx.supabase.co"
                          className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm"
                          value={setupUrl} onChange={e => { setSetupUrl(e.target.value); setSetupResult(null); }} />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5 tracking-widest">Anon Key (chave pública)</label>
                        <input type="text" placeholder="eyJhbGciOiJIUzI1NiIs..."
                          className="w-full bg-[#0a0a0c] border border-white/5 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm font-mono text-[11px]"
                          value={setupKey} onChange={e => { setSetupKey(e.target.value); setSetupResult(null); }} />
                      </div>
                    </div>
                  </div>

                  {/* Result */}
                  {setupResult === 'success' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      className="bg-green-900/20 border border-green-800/30 p-4 rounded-2xl flex items-center gap-3">
                      <Check size={20} className="text-green-400 shrink-0" />
                      <div>
                        <p className="text-green-400 font-bold text-sm">✅ Conectado com sucesso!</p>
                        <p className="text-green-400/60 text-xs">Dados salvos na nuvem automaticamente</p>
                      </div>
                    </motion.div>
                  )}
                  {setupResult === 'error' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      className="bg-red-900/20 border border-red-800/30 p-4 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <AlertTriangle size={20} className="text-red-400 shrink-0" />
                        <p className="text-red-400 font-bold text-sm">Erro na conexão</p>
                      </div>
                      <p className="text-red-400/60 text-xs mt-2">{setupError}</p>
                    </motion.div>
                  )}

                  {/* Actions */}
                  <button onClick={testAndSaveConnection} disabled={setupTesting || !setupUrl.trim() || !setupKey.trim()}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 py-4 rounded-2xl font-bold text-white shadow-lg active:scale-[0.98] transition-transform disabled:opacity-50 flex items-center justify-center gap-2">
                    {setupTesting ? (
                      <><RefreshCw size={16} className="animate-spin" /> Testando conexão...</>
                    ) : (
                      <><Database size={16} /> Testar e Conectar</>
                    )}
                  </button>

                  {setupResult === 'success' && (
                    <button onClick={() => setShowSetup(false)}
                      className="w-full bg-green-600 py-4 rounded-2xl font-bold text-white shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2">
                      <Check size={16} /> Pronto! Começar a usar
                    </button>
                  )}

                  <button onClick={() => setShowSetup(false)}
                    className="w-full bg-transparent border border-white/10 py-3 rounded-2xl font-bold text-gray-500 active:scale-[0.98] transition-transform">
                    Fechar
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =============== ADD MOD MODAL =============== */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md overflow-y-auto">
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="min-h-screen bg-[#0a0a0c] pt-4">
              <div className="p-4 max-w-lg mx-auto">
                <div className="flex items-center gap-3 mb-6">
                  <button onClick={() => setIsAddModalOpen(false)} className="p-2 bg-[#1c1c1e] rounded-xl border border-white/5">
                    <ArrowLeft size={20} />
                  </button>
                  <div>
                    <h2 className="text-xl font-bold">Publicar Mod</h2>
                    <p className="text-[10px] uppercase tracking-widest"
                      style={{ color: cloudStatus === 'connected' ? '#4ade80' : '#f59e0b' }}>
                      {cloudStatus === 'connected' ? '☁️ Salvando na nuvem' : '⚠️ Nuvem desconectada'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddApp} className="space-y-5">
                  {/* Title */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">
                      <FileText size={10} className="inline mr-1" /> Título *
                    </label>
                    <input type="text" required placeholder="Nome do mod/app"
                      className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3.5 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm"
                      value={newApp.name} onChange={e => setNewApp({ ...newApp, name: e.target.value })} />
                  </div>

                  {/* Cover */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">
                      Capa do App *
                    </label>
                    {newApp.imageUrl ? (
                      <div className="relative inline-block">
                        <img src={newApp.imageUrl} alt="Cover" className="w-24 h-24 rounded-2xl object-cover border border-white/10" />
                        <button type="button" onClick={() => setNewApp({ ...newApp, imageUrl: '' })}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 rounded-full flex items-center justify-center">
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <label className="w-full bg-[#1c1c1e] border-2 border-dashed border-white/10 rounded-xl py-8 flex flex-col items-center cursor-pointer hover:border-blue-500/50 transition-colors">
                        <Upload size={24} className="text-gray-500 mb-2" />
                        <span className="text-xs text-gray-500">Carregar imagem de capa</span>
                        <input type="file" accept="image/*" className="hidden" onChange={e => handleFileUpload(e, 'imageUrl')} />
                      </label>
                    )}
                  </div>

                  {/* Screenshots */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">
                      Prints do App (opcional)
                    </label>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                      {newApp.screenshots.map((src, i) => (
                        <div key={i} className="relative shrink-0">
                          <img src={src} alt={`Print ${i + 1}`} className="w-20 h-36 rounded-xl object-cover border border-white/10" />
                          <button type="button" onClick={() => removeScreenshot(i)}
                            className="absolute -top-2 -right-2 w-5 h-5 bg-red-600 rounded-full flex items-center justify-center">
                            <X size={10} />
                          </button>
                        </div>
                      ))}
                      <label className="w-20 h-36 bg-[#1c1c1e] border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-500/50 transition-colors shrink-0">
                        <Plus size={20} className="text-gray-500" />
                        <span className="text-[8px] text-gray-600 mt-1">Adicionar</span>
                        <input type="file" accept="image/*" multiple className="hidden" onChange={e => handleFileUpload(e, 'screenshots')} />
                      </label>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">
                      Descrição (opcional)
                    </label>
                    <textarea rows={3} placeholder="Descrição do mod..."
                      className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm resize-none"
                      value={newApp.description} onChange={e => setNewApp({ ...newApp, description: e.target.value })} />
                  </div>

                  {/* Download URL */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">
                      Link de Download (HTTPS) *
                    </label>
                    <input type="url" required placeholder="https://exemplo.com/download"
                      className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3.5 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none text-sm"
                      value={newApp.downloadUrl} onChange={e => setNewApp({ ...newApp, downloadUrl: e.target.value })} />
                  </div>

                  {/* Category + Version */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">Categoria</label>
                      <select className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3 px-3 outline-none text-sm"
                        value={newApp.category} onChange={e => setNewApp({ ...newApp, category: e.target.value })}>
                        <option value="Apps">Apps</option>
                        <option value="Jogos">Jogos</option>
                        <option value="Utilitários">Utilitários</option>
                        <option value="Media">Media</option>
                        <option value="Social">Social</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">Versão</label>
                      <input type="text" placeholder="v1.0.0"
                        className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3 px-3 outline-none text-sm"
                        value={newApp.version} onChange={e => setNewApp({ ...newApp, version: e.target.value })} />
                    </div>
                  </div>

                  {/* Developer + Size */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">Desenvolvedor</label>
                      <input type="text" placeholder="Brayan Mods"
                        className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3 px-3 outline-none text-sm"
                        value={newApp.developer} onChange={e => setNewApp({ ...newApp, developer: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2 ml-1 tracking-widest">Tamanho</label>
                      <input type="text" placeholder="50 MB"
                        className="w-full bg-[#1c1c1e] border border-white/5 rounded-xl py-3 px-3 outline-none text-sm"
                        value={newApp.size} onChange={e => setNewApp({ ...newApp, size: e.target.value })} />
                    </div>
                  </div>

                  {/* Submit */}
                  <button type="submit" disabled={isSaving || !newApp.name.trim() || !newApp.imageUrl}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 py-4 rounded-2xl font-bold text-white shadow-lg active:scale-[0.98] transition-transform disabled:opacity-50 flex items-center justify-center gap-2 mt-4">
                    {isSaving ? (
                      <><RefreshCw size={18} className="animate-spin" /> Salvando...</>
                    ) : (
                      <><Upload size={18} /> Publicar Mod</>
                    )}
                  </button>

                  <button type="button" onClick={() => setIsAddModalOpen(false)}
                    className="w-full bg-transparent border border-white/10 py-3 rounded-2xl font-bold text-gray-500 active:scale-[0.98] transition-transform">
                    Cancelar
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =============== APP DETAILS MODAL =============== */}
      <AnimatePresence>
        {selectedApp && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-0 bg-[#0a0a0c] z-50 overflow-y-auto">
            <div className="p-4 max-w-2xl mx-auto pb-10">
              <div className="flex justify-between items-center mb-6">
                <button onClick={() => setSelectedApp(null)} className="p-2.5 bg-[#1c1c1e] rounded-xl border border-white/5">
                  <ArrowLeft size={20} />
                </button>
                {isAdmin && (
                  <button onClick={e => deleteApp(selectedApp.id, e)}
                    className="p-2.5 bg-red-900/20 text-red-400 rounded-xl border border-red-800/30">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>

              <div className="flex flex-col items-center">
                <img src={selectedApp.imageUrl || PLACEHOLDER} alt={selectedApp.name}
                  className="w-28 h-28 rounded-3xl object-cover shadow-2xl shadow-black/50 mb-4 border border-white/10 bg-gray-800"
                  onError={e => { (e.target as HTMLImageElement).src = PLACEHOLDER; }} />
                <h2 className="text-2xl font-bold text-center">{selectedApp.name}</h2>
                <div className="flex items-center gap-1.5 text-blue-400 mb-3 mt-1">
                  <span className="text-sm">{selectedApp.developer}</span>
                  <Star size={12} fill="currentColor" />
                </div>
                <div className="flex gap-3 mt-1">
                  <span className="bg-purple-900/30 text-purple-400 px-3 py-1.5 rounded-lg text-xs font-bold uppercase">{selectedApp.category}</span>
                  <span className="bg-green-900/30 text-green-400 px-3 py-1.5 rounded-lg text-xs font-bold uppercase">{selectedApp.version}</span>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3 w-full mt-6">
                  <div className="bg-[#1c1c1e] p-4 rounded-2xl flex flex-col items-center border border-white/[0.03]">
                    <span className="text-gray-500 text-[9px] font-bold uppercase tracking-widest mb-1">Android</span>
                    <span className="text-sm font-bold">10+</span>
                  </div>
                  <div className="bg-[#1c1c1e] p-4 rounded-2xl flex flex-col items-center border border-white/[0.03]">
                    <span className="text-gray-500 text-[9px] font-bold uppercase tracking-widest mb-1">Versão</span>
                    <span className="text-sm font-bold">{selectedApp.version}</span>
                  </div>
                  <div className="bg-[#1c1c1e] p-4 rounded-2xl flex flex-col items-center border border-white/[0.03]">
                    <span className="text-gray-500 text-[9px] font-bold uppercase tracking-widest mb-1">Tamanho</span>
                    <span className="text-sm font-bold">{selectedApp.size}</span>
                  </div>
                </div>

                {/* Screenshots */}
                {selectedApp.screenshots && selectedApp.screenshots.length > 0 && (
                  <div className="w-full mt-6">
                    <h3 className="font-bold mb-3 text-sm">📸 Capturas de Tela</h3>
                    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                      {selectedApp.screenshots.map((src, i) => (
                        <img key={i} src={src} alt={`Screenshot ${i + 1}`}
                          className="w-32 h-56 rounded-2xl object-cover shadow-lg border border-white/10 shrink-0 bg-gray-800"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Description */}
                {selectedApp.description && (
                  <div className="w-full mt-6">
                    <h3 className="font-bold mb-3 text-sm">📝 Descrição</h3>
                    <div className="bg-[#1c1c1e] p-4 rounded-2xl border border-white/[0.03]">
                      <p className="text-gray-400 text-sm leading-relaxed whitespace-pre-wrap">{selectedApp.description}</p>
                    </div>
                  </div>
                )}

                {/* Info */}
                <div className="w-full mt-6">
                  <h3 className="font-bold mb-3 text-sm">🛡️ Informações</h3>
                  <div className="bg-[#1c1c1e] rounded-2xl border border-white/[0.03] divide-y divide-white/[0.03]">
                    <div className="p-4 flex justify-between items-center">
                      <span className="text-gray-400 text-xs">Categoria</span>
                      <span className="text-xs font-bold">{selectedApp.category}</span>
                    </div>
                    <div className="p-4 flex justify-between items-center">
                      <span className="text-gray-400 text-xs">Desenvolvedor</span>
                      <span className="text-xs font-bold">{selectedApp.developer}</span>
                    </div>
                    <div className="p-4 flex justify-between items-center">
                      <span className="text-gray-400 text-xs">Versão</span>
                      <span className="text-xs font-bold">{selectedApp.version}</span>
                    </div>
                    <div className="p-4 flex justify-between items-center">
                      <span className="text-gray-400 text-xs">Tamanho</span>
                      <span className="text-xs font-bold">{selectedApp.size}</span>
                    </div>
                  </div>
                </div>

                {/* Download */}
                <a href={selectedApp.downloadUrl || '#'} target="_blank" rel="noopener noreferrer"
                  className="w-full mt-8 bg-gradient-to-r from-green-600 to-emerald-600 py-4 rounded-2xl font-bold text-white shadow-lg shadow-green-900/30 active:scale-[0.98] transition-transform flex items-center justify-center gap-2 text-center no-underline"
                  onClick={e => {
                    if (!selectedApp.downloadUrl) {
                      e.preventDefault();
                      alert('Link de download não disponível.');
                    }
                  }}>
                  <Download size={20} /> Baixar Mod
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =============== SETTINGS MODAL =============== */}
      <AnimatePresence>
        {showSettings && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowSettings(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#1c1c1e] w-full max-w-sm rounded-3xl p-6 border border-white/10"
              onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold">Configurações</h2>
                <button onClick={() => setShowSettings(false)} className="text-gray-500"><X size={20} /></button>
              </div>

              <div className="space-y-4">
                <div className="bg-[#0a0a0c] p-4 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3 mb-2">
                    {cloudStatus === 'connected' ? <Wifi size={16} className="text-green-400" /> :
                      cloudStatus === 'checking' ? <RefreshCw size={16} className="text-yellow-400 animate-spin" /> :
                        <WifiOff size={16} className="text-red-400" />}
                    <span className="text-sm font-bold">Status da Nuvem</span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {cloudStatus === 'connected' ? '✅ Conectado ao Supabase — dados na nuvem' :
                      cloudStatus === 'checking' ? '🔄 Verificando conexão...' :
                        '❌ Não conectado — ' + (cloudError || 'verifique as credenciais')}
                  </p>
                </div>

                <div className="bg-[#0a0a0c] p-4 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3 mb-2">
                    <Shield size={16} className="text-blue-400" />
                    <span className="text-sm font-bold">Conta</span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {isLoggedIn ? `Admin: ${userEmail}` : 'Não logado — apenas visualização'}
                  </p>
                </div>

                <div className="bg-[#0a0a0c] p-4 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-3 mb-2">
                    <FileText size={16} className="text-purple-400" />
                    <span className="text-sm font-bold">Mods</span>
                  </div>
                  <p className="text-xs text-gray-500">{apps.length} mod(s) no catálogo</p>
                </div>

                {isAdmin && (
                  <button onClick={() => { setShowSettings(false); setTimeout(() => setShowSetup(true), 200); }}
                    className="w-full bg-purple-600/20 text-purple-400 border border-purple-800/30 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform">
                    <Cloud size={14} /> Configurar Nuvem ☁️
                  </button>
                )}

                <button onClick={() => { fetchApps(); setShowSettings(false); }}
                  className="w-full bg-blue-600/20 text-blue-400 border border-blue-800/30 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform">
                  <RefreshCw size={14} /> Atualizar dados
                </button>

                {isAdmin && localStorage.getItem('bm_sb_url') && (
                  <button onClick={() => {
                    if (window.confirm('Resetar credenciais da nuvem?')) {
                      localStorage.removeItem('bm_sb_url');
                      localStorage.removeItem('bm_sb_key');
                      setCloudStatus('disconnected');
                      setSetupUrl(SUPABASE_URL);
                      setSetupKey('');
                      window.location.reload();
                    }
                  }}
                    className="w-full bg-red-900/20 text-red-400 border border-red-800/30 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform">
                    <WifiOff size={14} /> Resetar Credenciais
                  </button>
                )}

                <div className="text-center pt-2">
                  <p className="text-[10px] text-gray-600">Brayan Mods v2.0</p>
                  <p className="text-[10px] text-gray-700">Cloud: Supabase</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
