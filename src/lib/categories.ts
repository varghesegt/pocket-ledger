import {
  Utensils,
  Car,
  Home,
  GraduationCap,
  Gamepad2,
  ShoppingBag,
  Briefcase,
  Heart,
  Plane,
  Smartphone,
  Gift,
  Wallet,
  TrendingUp,
  Building2,
  MoreHorizontal,
  LucideIcon,
} from 'lucide-react';

export interface Category {
  id: string;
  name: string;
  icon: LucideIcon;
  color: string;
  type: 'expense' | 'income' | 'both';
}

export const categories: Category[] = [
  // Expense categories
  { id: 'food', name: 'Food & Dining', icon: Utensils, color: 'hsl(var(--chart-3))', type: 'expense' },
  { id: 'transport', name: 'Transportation', icon: Car, color: 'hsl(var(--chart-4))', type: 'expense' },
  { id: 'rent', name: 'Rent & Housing', icon: Home, color: 'hsl(var(--chart-5))', type: 'expense' },
  { id: 'education', name: 'Education', icon: GraduationCap, color: 'hsl(var(--chart-1))', type: 'expense' },
  { id: 'gaming', name: 'Gaming & Entertainment', icon: Gamepad2, color: 'hsl(var(--chart-2))', type: 'expense' },
  { id: 'shopping', name: 'Shopping', icon: ShoppingBag, color: 'hsl(var(--chart-6))', type: 'expense' },
  { id: 'health', name: 'Health & Fitness', icon: Heart, color: 'hsl(350 89% 60%)', type: 'expense' },
  { id: 'travel', name: 'Travel', icon: Plane, color: 'hsl(199 89% 48%)', type: 'expense' },
  { id: 'utilities', name: 'Utilities & Bills', icon: Smartphone, color: 'hsl(280 65% 60%)', type: 'expense' },
  { id: 'gifts', name: 'Gifts & Donations', icon: Gift, color: 'hsl(340 82% 52%)', type: 'expense' },
  
  // Income categories
  { id: 'salary', name: 'Salary', icon: Briefcase, color: 'hsl(var(--chart-1))', type: 'income' },
  { id: 'freelance', name: 'Freelance', icon: Wallet, color: 'hsl(var(--chart-4))', type: 'income' },
  { id: 'investment', name: 'Investment Returns', icon: TrendingUp, color: 'hsl(var(--chart-3))', type: 'income' },
  { id: 'business', name: 'Business Income', icon: Building2, color: 'hsl(var(--chart-5))', type: 'income' },
  
  // Both
  { id: 'other', name: 'Other', icon: MoreHorizontal, color: 'hsl(var(--muted-foreground))', type: 'both' },
];

export function getCategoryById(id: string): Category | undefined {
  return categories.find(c => c.id === id);
}

export function getCategoriesByType(type: 'income' | 'expense'): Category[] {
  return categories.filter(c => c.type === type || c.type === 'both');
}

export function getCategoryColor(id: string): string {
  return getCategoryById(id)?.color || 'hsl(var(--muted-foreground))';
}
