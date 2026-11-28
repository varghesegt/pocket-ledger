import { Sun } from 'lucide-react';

export function ThemeToggle() {
  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-secondary rounded-xl text-xs font-medium text-foreground">
      <Sun className="w-3.5 h-3.5 text-amber-500" />
      <span>Light</span>
    </div>
  );
}
