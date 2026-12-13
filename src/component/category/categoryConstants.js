// A feature is a named rule set inside a category; every product belongs to one feature of its category.
export const EMPTY_FEATURE = { featureId: null, featureName: '', description: '', regenerable: false, usable: true, damageReturnToStore: false };

export const EMPTY_CATEGORY = {
  categoryId: null,
  categoryName: '',
  description: '',
  features: [{ ...EMPTY_FEATURE, featureName: 'Standard' }],
};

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

// short text of a feature's rules, e.g. "Reusable, Usable, Damage return"
export const featureRules = (feature) => [
  feature.regenerable ? 'Reusable' : 'Single use',
  feature.usable ? 'Usable' : 'Not usable',
  ...(feature.damageReturnToStore ? ['Damage return'] : []),
].join(', ');

// { category, feature } for a feature id, from the category list
export const findFeature = (categories, featureId) => {
  for (const category of categories) {
    const feature = (category.features || []).find(f => String(f.featureId) === String(featureId));
    if (feature) return { category, feature };
  }
  return { category: null, feature: null };
};
