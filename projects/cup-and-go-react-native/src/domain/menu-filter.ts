import type { MenuCategory, MenuItem } from '../types/menu';

export type CategoryFilter = MenuCategory | 'all';

export function filterMenu(items: MenuItem[], category: CategoryFilter, search: string): MenuItem[] {
  const query = search.trim().toLowerCase();
  return items.filter(item =>
    (category === 'all' || item.category === category) &&
    `${item.name} ${item.englishName}`.toLowerCase().includes(query));
}
