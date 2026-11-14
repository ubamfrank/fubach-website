import styles from './InfoPage.module.css';

/** Shared shell for policy and help pages: one readable column, plain headings. */
export default function InfoPage({ title, updated, intro, children }) {
  return (
    <div className={styles.wrapper}>
      <div className={`container ${styles.column}`}>
        <h1 className={styles.title}>{title}</h1>
        {updated && <p className={styles.updated}>Last updated {updated}</p>}
        {intro && <p className={styles.intro}>{intro}</p>}
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
}
