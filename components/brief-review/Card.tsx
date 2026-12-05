export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 ${className}`}
      style={{ borderColor: "var(--cm-line)", background: "var(--cm-surface)" }}
    >
      {children}
    </section>
  );
}
