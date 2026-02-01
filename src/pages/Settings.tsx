import { useState, useRef } from 'react';
import { Download, Upload, Trash2, Shield, Moon, Sun, Info } from 'lucide-react';
import { exportData, importData, clearAllData } from '@/lib/db';
import { useTheme } from '@/hooks/useTheme';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { refresh, allTransactions } = useApp();
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      const data = await exportData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `myfinance-vault-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Data exported successfully!');
    } catch (error) {
      toast.error('Failed to export data');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const result = await importData(text);
      if (result.success) {
        toast.success(`Successfully imported ${result.imported} transactions!`);
        await refresh();
      } else {
        toast.error('Failed to import data. Invalid file format.');
      }
    } catch (error) {
      toast.error('Failed to import data');
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to delete ALL data? This cannot be undone!')) {
      if (window.confirm('This will permanently delete all your transactions. Continue?')) {
        try {
          await clearAllData();
          await refresh();
          toast.success('All data cleared');
        } catch (error) {
          toast.error('Failed to clear data');
        }
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your preferences</p>
      </div>

      {/* Theme */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in">
        <h3 className="text-lg font-semibold mb-4">Appearance</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'light', icon: Sun, label: 'Light' },
            { id: 'dark', icon: Moon, label: 'Dark' },
            { id: 'system', icon: Info, label: 'System' },
          ].map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => setTheme(id as 'light' | 'dark' | 'system')}
              className={cn(
                'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200',
                theme === id ? 'border-primary bg-primary/10' : 'border-transparent bg-secondary hover:border-border'
              )}
            >
              <Icon className="w-6 h-6" />
              <span className="text-sm font-medium">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Data Management */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-1">
        <h3 className="text-lg font-semibold mb-4">Data Management</h3>
        <div className="space-y-4">
          {/* Stats */}
          <div className="p-4 rounded-xl bg-secondary/50">
            <p className="text-sm text-muted-foreground">Total transactions stored</p>
            <p className="text-2xl font-bold">{allTransactions.length}</p>
          </div>

          {/* Export */}
          <button
            onClick={handleExport}
            className="w-full flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-income/10 flex items-center justify-center">
              <Download className="w-5 h-5 text-income" />
            </div>
            <div className="text-left">
              <p className="font-medium">Export Data</p>
              <p className="text-sm text-muted-foreground">Download JSON backup</p>
            </div>
          </button>

          {/* Import */}
          <label className="w-full flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors cursor-pointer">
            <div className="w-10 h-10 rounded-full bg-chart-4/10 flex items-center justify-center">
              <Upload className="w-5 h-5 text-chart-4" />
            </div>
            <div className="text-left">
              <p className="font-medium">{importing ? 'Importing...' : 'Import Data'}</p>
              <p className="text-sm text-muted-foreground">Restore from JSON backup</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              disabled={importing}
              className="hidden"
            />
          </label>

          {/* Clear Data */}
          <button
            onClick={handleClearData}
            className="w-full flex items-center gap-3 p-4 rounded-xl bg-destructive/10 hover:bg-destructive/20 transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-destructive" />
            </div>
            <div className="text-left">
              <p className="font-medium text-destructive">Clear All Data</p>
              <p className="text-sm text-muted-foreground">Delete everything permanently</p>
            </div>
          </button>
        </div>
      </div>

      {/* Privacy */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-2">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-6 h-6 text-income" />
          <h3 className="text-lg font-semibold">Privacy & Security</h3>
        </div>
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>✓ All data is stored locally on your device</p>
          <p>✓ No internet connection required</p>
          <p>✓ No tracking or analytics</p>
          <p>✓ No ads or third-party access</p>
          <p>✓ Your data never leaves your device</p>
        </div>
      </div>

      {/* About */}
      <div className="glass-card rounded-2xl p-6 opacity-0 animate-fade-in stagger-3">
        <h3 className="text-lg font-semibold mb-4">About</h3>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p><strong className="text-foreground">MyFinance Vault</strong></p>
          <p>Version 1.0.0</p>
          <p className="italic">"Your Money. Your Control."</p>
          <p className="pt-2">A premium, offline-first expense tracker. No account required, no data shared.</p>
        </div>
      </div>
    </div>
  );
}
