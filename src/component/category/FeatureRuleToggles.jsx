import styles from './Category.module.css';
import { CATEGORY_FLAGS } from './categoryConstants';

// The rule switches of one feature. value: the feature, onChange(next feature)
const FeatureRuleToggles = ({ value, onChange, compact = false }) => (
  <div className={styles.toggles}>
    {CATEGORY_FLAGS.map(flag => {
      const on = !!value[flag.key];
      return (
        <label key={flag.key} className={on ? styles.toggleOn : styles.toggle}>
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => onChange({ ...value, [flag.key]: e.target.checked })}
          />
          <span className={styles.switch} aria-hidden="true" />
          <span>
            <div className={styles.toggleTitle}>{flag.label}</div>
            {!compact && <div className={styles.toggleHelp}>{flag.help}</div>}
          </span>
        </label>
      );
    })}
  </div>
);

export default FeatureRuleToggles;
