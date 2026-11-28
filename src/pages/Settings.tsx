import { useState, useRef } from 'react';
import {
  Download,
  Upload,
  Trash2,
  Shield,
  Sun,
  Eye,
  EyeOff,
  Check,
  FileSpreadsheet,
  Plus,
  Coins,
  CreditCard,
  Tags,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  exportData,
  exportTransactionsCSV,
  importData,
  clearAllData,
} from '@/lib/db';
import { useApp } from '@/contexts/AppContext';
import { CURRENCIES, CurrencyCode, PRIMARY_SALARY_CURRENCIES } from '@/lib/format';
import {
  CUSTOM_CATEGORY_COLORS,
  getCategoryById,
  PAYMENT_METHODS,
  PaymentMethodId,
} from '@/lib/categories';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export default function Settings() {
  const {
    refresh,
    allTransactions,
    preferences,
    updatePreferences,
    fxSnapshot,
    fxRefreshing,
    refreshFxRates,
    customCategoryDefs,
    addCustomCategory,
    deleteCustomCategory,
    allCategories,
  } = useApp();

  const [importing, setImporting] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');
  const [catColor, setCatColor] = useState(CUSTOM_CATEGORY_COLORS[0]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJSON = async () => {
    try {
      const data = await exportData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocket-ledger-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('JSON backup downloaded');
    } catch {
      toast.error('Failed to export backup');
    }
  };

  const handleExportCSV = () => {
    try {
      const csv = exportTransactionsCSV(
        allTransactions,
        (id) => getCategoryById(id, allCategories)?.name ?? id
      );
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocket-ledger-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('CSV spreadsheet downloaded');
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const result = await importData(text, importMode);
      if (result.success) {
        const suffix = result.skipped > 0 ? ` (${result.skipped} skipped)` : '';
        toast.success(`Imported ${result.imported} transactions${suffix}`);
        await refresh();
      } else {
        toast.error(result.error || 'Failed to import backup');
      }
    } catch {
      toast.error('Failed to import backup');
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClearData = async () => {
    try {
      await clearAllData();
      await refresh();
      toast.success('All local data cleared');
    } catch {
      toast.error('Failed to clear data');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) return;
    await addCustomCategory({
      name: trimmed,
      type: catType,
      color: catColor,
      iconName: catType === 'expense' ? 'ShoppingBag' : 'Wallet',
    });
    setCatName('');
    toast.success(`Added "${trimmed}" category`);
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold">Settings</h1>
        <p className="text-xs md:text-sm text-muted-foreground">
          Customize your personal ledger
        </p>
      </div>

      {/* Preferences: Currency & Default Method */}
      <div className="glass-card rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Coins className="w-5 h-5 text-primary" />
          <h3 className="text-base md:text-lg font-semibold">Currency &amp; Defaults</h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">
              Currency
            </label>
            <select
              value={preferences.currency}
              onChange={(e) => {
                void updatePreferences({ currency: e.target.value as CurrencyCode });
                toast.success('Currency updated');
              }}
              className="input-field py-2.5 text-sm"
            >
              {Object.values(CURRENCIES).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">
              <span className="inline-flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5" />
                Default Payment Method
              </span>
            </label>
            <select
              value={preferences.defaultPaymentMethod}
              onChange={(e) => {
                void updatePreferences({ defaultPaymentMethod: e.target.value as PaymentMethodId });
                toast.success('Default payment method updated');
              }}
              className="input-field py-2.5 text-sm"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Exchange Rates to INR */}
        <div className="p-3.5 rounded-xl bg-secondary/50 border border-border/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Exchange Rates to INR ({fxSnapshot.source})
              </p>
              <p className="text-[11px] text-muted-foreground">
                Auto-refreshes every 6h • Last updated {format(new Date(fxSnapshot.updatedAt), 'MMM d, h:mm a')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshFxRates(true)}
              disabled={fxRefreshing}
              className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 min-h-[34px]"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', fxRefreshing && 'animate-spin')} />
              Refresh
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PRIMARY_SALARY_CURRENCIES.filter((c) => c !== 'INR').map((code) => (
              <div
                key={code}
                className="p-2 rounded-lg bg-white border border-border/70 text-xs tabular-nums"
              >
                <span className="text-muted-foreground font-medium">1 {code}</span>
                <p className="font-bold text-foreground">
                  ₹{(fxSnapshot.ratesToInr[code] ?? 0).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Appearance & Privacy */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <h3 className="text-base md:text-lg font-semibold">Appearance &amp; Display</h3>
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-secondary/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <Sun className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium">Clean Light Theme</p>
              <p className="text-xs text-muted-foreground">High-contrast daylight design active</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            Active
          </span>
        </div>

        <button
          type="button"
          onClick={() => void updatePreferences({ hideBalances: !preferences.hideBalances })}
          className="w-full flex items-center justify-between p-3.5 rounded-xl bg-secondary/60 hover:bg-secondary transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              {preferences.hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </div>
            <div>
              <p className="text-sm font-medium">Privacy Balance Mask</p>
              <p className="text-xs text-muted-foreground">Hide amounts across cards and charts</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-primary">
            {preferences.hideBalances ? 'Hidden' : 'Visible'}
          </span>
        </button>
      </div>

      {/* Custom Categories */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tags className="w-5 h-5 text-primary" />
          <h3 className="text-base md:text-lg font-semibold">Custom Categories</h3>
        </div>

        <form onSubmit={handleCreateCategory} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g., Pet Care, Side Hustle..."
              maxLength={32}
              className="input-field py-2.5 text-sm flex-1"
            />
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as 'expense' | 'income')}
              className="input-field py-2.5 text-sm sm:w-32"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <button type="submit" className="btn-primary py-2.5 px-4 text-sm flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Color:</span>
            <div className="flex gap-1.5 flex-wrap">
              {CUSTOM_CATEGORY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setCatColor(color)}
                  aria-label={`Select color ${color}`}
                  className={cn(
                    'w-6 h-6 rounded-full border-2 transition-transform',
                    catColor === color ? 'border-foreground scale-110' : 'border-transparent'
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </form>

        {customCategoryDefs.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {customCategoryDefs.map((cat) => (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-secondary text-xs font-medium"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                <span>{cat.name}</span>
                <span className="text-[10px] text-muted-foreground uppercase">{cat.type}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCustomCategory(cat.id);
                    toast.success(`Removed "${cat.name}"`);
                  }}
                  aria-label={`Delete ${cat.name}`}
                  className="text-muted-foreground hover:text-destructive ml-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data Management */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <h3 className="text-base md:text-lg font-semibold">Data &amp; Backups</h3>

        <div className="p-4 rounded-xl bg-secondary/50 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total entries stored</span>
          <span className="text-xl font-bold tabular-nums">{allTransactions.length}</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors text-left"
          >
            <div className="w-10 h-10 rounded-full bg-income/10 flex items-center justify-center flex-shrink-0">
              <Download className="w-5 h-5 text-income" />
            </div>
            <div>
              <p className="font-medium text-sm">Export JSON Backup</p>
              <p className="text-xs text-muted-foreground">Full restore-ready archive</p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors text-left"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Export CSV</p>
              <p className="text-xs text-muted-foreground">Open in Excel or Sheets</p>
            </div>
          </button>
        </div>

        {/* Import */}
        <div className="p-4 rounded-xl bg-secondary/50 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Import Mode</span>
            <div className="flex gap-1.5">
              {(['merge', 'replace'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setImportMode(m)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors',
                    importMode === m ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground'
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <label className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-background hover:bg-background/80 transition-colors cursor-pointer border border-border/60">
            <div className="w-10 h-10 rounded-full bg-chart-4/10 flex items-center justify-center flex-shrink-0">
              <Upload className="w-5 h-5 text-chart-4" />
            </div>
            <div>
              <p className="font-medium text-sm">{importing ? 'Importing...' : 'Import JSON Backup'}</p>
              <p className="text-xs text-muted-foreground">
                {importMode === 'merge' ? 'Add & update entries from backup' : 'Wipe current data and restore'}
              </p>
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
        </div>

        {/* Clear Data with AlertDialog */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              type="button"
              className="w-full flex items-center gap-3 p-4 rounded-xl bg-destructive/10 hover:bg-destructive/20 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-full bg-destructive/15 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <p className="font-medium text-sm text-destructive">Clear All Data</p>
                <p className="text-xs text-muted-foreground">Permanently erase local transactions &amp; budgets</p>
              </div>
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Erase all local data?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes all {allTransactions.length} transactions, recurring schedules, budgets, and custom categories from this browser. Export a JSON backup first if you want to keep a copy.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void handleClearData()}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete Everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Privacy */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2.5 mb-3">
          <Shield className="w-5 h-5 text-income" />
          <h3 className="text-base md:text-lg font-semibold">Privacy &amp; Offline Storage</h3>
        </div>
        <div className="space-y-2 text-xs md:text-sm text-muted-foreground">
          {[
            'All ledger data is stored locally in your browser IndexedDB',
            'Works offline with zero server sync or account required',
            'No tracking, ads, or third-party analytics',
            'Export JSON or CSV anytime for full ownership',
          ].map((line) => (
            <p key={line} className="flex items-center gap-2">
              <Check className="w-4 h-4 text-income flex-shrink-0" />
              <span>{line}</span>
            </p>
          ))}
        </div>
      </div>

      {/* About */}
      <div className="glass-card rounded-2xl p-5">
        <h3 className="text-base md:text-lg font-semibold mb-2">About Pocket Ledger</h3>
        <div className="space-y-1 text-xs md:text-sm text-muted-foreground">
          <p><strong className="text-foreground">Pocket Ledger</strong> — Personal Edition</p>
          <p>Offline-first personal expense, budget, and cashflow tracker.</p>
        </div>
      </div>
    </div>
  );
}
