export type MenuCategory = 'coffee' | 'noncoffee' | 'bakery';

export interface MenuItem {
  id: string;
  name: string;
  englishName: string;
  category: MenuCategory;
  description: string;
  price: number;
  emoji: string;
  background: string;
  badge: string | null;
}

export interface CartLine {
  item: MenuItem;
  quantity: number;
}
