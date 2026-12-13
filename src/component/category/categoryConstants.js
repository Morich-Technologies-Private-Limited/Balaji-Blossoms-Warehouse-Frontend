export const EMPTY_CATEGORY = { categoryId: null, categoryName: '', description: '', regenerable: false, usable: true, damageReturnToStore: false };

export const CATEGORY_FLAGS = [
  {
    key: 'regenerable',
    label: 'Reusable',
    help: 'Used quantity can be regenerated back into stock. Off = single time use: once used it never goes back to stock.',
  },
  {
    key: 'usable',
    label: 'Usable',
    help: 'Supervisors can mark stock as used. Off = it can only stay in stock or be marked damaged.',
  },
  {
    key: 'damageReturnToStore',
    label: 'Damaged items return to store',
    help: 'Supervisors can ask the store to take back damaged items. On approval they are removed from the supervisor (store stock unchanged, kept for audit).',
  },
];
