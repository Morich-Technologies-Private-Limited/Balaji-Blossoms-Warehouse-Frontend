import { featureRules } from './categoryConstants';

/**
 * <option>s for a <select> whose value is a feature id: one group per category, one option per feature.
 * Use findFeature(categories, value) to get the category and feature back.
 */
const FeatureOptions = ({ categories }) =>
  categories.map(category => (
    <optgroup key={category.categoryId} label={category.categoryName}>
      {(category.features || []).map(feature => (
        <option key={feature.featureId} value={String(feature.featureId)}>
          {category.categoryName} / {feature.featureName} ({featureRules(feature)})
        </option>
      ))}
    </optgroup>
  ));

export default FeatureOptions;
