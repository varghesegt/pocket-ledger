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
  Coffee,
  ShoppingCart,
  CreditCard,
  Banknote,
  Landmark,
  Zap,
  Music,
  BookOpen,
  PawPrint,
  Wrench,
  Shield,
  Repeat,
  LucideIcon,
} from 'lucide-react';

export type CategoryType = 'expense' | 'income' | 'both';
export type ExpenseEssentiality = 'essential' | 'flexible' | 'discretionary';

export interface Category {
  id: string;
  name: string;
  icon: LucideIcon;
  iconName?: string;
  color: string;
  type: CategoryType;
  essentiality?: ExpenseEssentiality;
  isCustom?: boolean;
}

export interface CustomCategoryDef {
  id: string;
  name: string;
  iconName: string;
  color: string;
  type: 'expense' | 'income';
}

export type PaymentMethodId = 'upi' | 'cash' | 'card' | 'bank' | 'wallet';

export interface PaymentMethod {
  id: PaymentMethodId;
  name: string;
  shortName: string;
  icon: LucideIcon;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'upi', name: 'UPI / Instant', shortName: 'UPI', icon: Smartphone },
  { id: 'cash', name: 'Cash', shortName: 'Cash', icon: Banknote },
  { id: 'card', name: 'Debit / Credit Card', shortName: 'Card', icon: CreditCard },
  { id: 'bank', name: 'Bank Transfer', shortName: 'Bank', icon: Landmark },
  { id: 'wallet', name: 'Digital Wallet', shortName: 'Wallet', icon: Wallet },
];

export function getPaymentMethodById(id?: string): PaymentMethod {
  return PAYMENT_METHODS.find((m) => m.id === id) ?? PAYMENT_METHODS[0];
}

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Utensils,
  Coffee,
  ShoppingCart,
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
  Zap,
  Music,
  BookOpen,
  PawPrint,
  Wrench,
  Shield,
  Repeat,
  MoreHorizontal,
};

export const CUSTOM_CATEGORY_COLORS = [
  'hsl(160 84% 39%)',
  'hsl(350 89% 60%)',
  'hsl(43 96% 56%)',
  'hsl(199 89% 48%)',
  'hsl(280 65% 60%)',
  'hsl(20 90% 55%)',
  'hsl(330 80% 55%)',
  'hsl(174 72% 45%)',
];

export const categories: Category[] = [
  // Expense categories
  { id: 'food', name: 'Food & Dining', icon: Utensils, iconName: 'Utensils', color: 'hsl(var(--chart-3))', type: 'expense', essentiality: 'flexible' },
  { id: 'groceries', name: 'Groceries', icon: ShoppingCart, iconName: 'ShoppingCart', color: 'hsl(142 71% 45%)', type: 'expense', essentiality: 'essential' },
  { id: 'transport', name: 'Transport', icon: Car, iconName: 'Car', color: 'hsl(var(--chart-4))', type: 'expense', essentiality: 'flexible' },
  { id: 'rent', name: 'Rent & Housing', icon: Home, iconName: 'Home', color: 'hsl(var(--chart-5))', type: 'expense', essentiality: 'essential' },
  { id: 'utilities', name: 'Bills & Utilities', icon: Zap, iconName: 'Zap', color: 'hsl(280 65% 60%)', type: 'expense', essentiality: 'essential' },
  { id: 'shopping', name: 'Shopping', icon: ShoppingBag, iconName: 'ShoppingBag', color: 'hsl(var(--chart-6))', type: 'expense', essentiality: 'discretionary' },
  { id: 'health', name: 'Health & Fitness', icon: Heart, iconName: 'Heart', color: 'hsl(350 89% 60%)', type: 'expense', essentiality: 'essential' },
  { id: 'gaming', name: 'Entertainment', icon: Gamepad2, iconName: 'Gamepad2', color: 'hsl(var(--chart-2))', type: 'expense', essentiality: 'discretionary' },
  { id: 'education', name: 'Education', icon: GraduationCap, iconName: 'GraduationCap', color: 'hsl(var(--chart-1))', type: 'expense', essentiality: 'essential' },
  { id: 'travel', name: 'Travel', icon: Plane, iconName: 'Plane', color: 'hsl(199 89% 48%)', type: 'expense', essentiality: 'discretionary' },
  { id: 'gifts', name: 'Gifts & Social', icon: Gift, iconName: 'Gift', color: 'hsl(340 82% 52%)', type: 'expense', essentiality: 'discretionary' },

  // Income categories
  { id: 'salary', name: 'Salary', icon: Briefcase, iconName: 'Briefcase', color: 'hsl(var(--chart-1))', type: 'income' },
  { id: 'freelance', name: 'Freelance', icon: Wallet, iconName: 'Wallet', color: 'hsl(var(--chart-4))', type: 'income' },
  { id: 'investment', name: 'Investments', icon: TrendingUp, iconName: 'TrendingUp', color: 'hsl(var(--chart-3))', type: 'income' },
  { id: 'business', name: 'Business', icon: Building2, iconName: 'Building2', color: 'hsl(var(--chart-5))', type: 'income' },

  // Both
  { id: 'other', name: 'Other', icon: MoreHorizontal, iconName: 'MoreHorizontal', color: 'hsl(var(--muted-foreground))', type: 'both', essentiality: 'flexible' },
];

export function resolveCategories(customDefs: CustomCategoryDef[] = []): Category[] {
  const custom: Category[] = customDefs.map((def) => ({
    id: def.id,
    name: def.name,
    icon: CATEGORY_ICONS[def.iconName] ?? MoreHorizontal,
    iconName: def.iconName,
    color: def.color,
    type: def.type,
    essentiality: def.type === 'expense' ? 'flexible' : undefined,
    isCustom: true,
  }));

  const otherIndex = categories.findIndex((c) => c.id === 'other');
  if (otherIndex === -1) return [...categories, ...custom];
  return [
    ...categories.slice(0, otherIndex),
    ...custom,
    ...categories.slice(otherIndex),
  ];
}

export function getCategoryById(id: string, allCategories: Category[] = categories): Category | undefined {
  return allCategories.find((c) => c.id === id);
}

export function getCategoriesByType(type: 'income' | 'expense', allCategories: Category[] = categories): Category[] {
  return allCategories.filter((c) => c.type === type || c.type === 'both');
}

export function getCategoryColor(id: string, allCategories: Category[] = categories): string {
  return getCategoryById(id, allCategories)?.color || 'hsl(var(--muted-foreground))';
}
