import styles from "./Checkbox.module.css";

type Props = { name: string; label: string; defaultChecked?: boolean };

/** Avkrysningsboks med ledetekst til høyre. */
export function Checkbox({ name, label, defaultChecked }: Props) {
  return (
    <label className={styles.checkbox}>
      <input className={styles.input} type="checkbox" name={name} defaultChecked={defaultChecked} />
      {label}
    </label>
  );
}
