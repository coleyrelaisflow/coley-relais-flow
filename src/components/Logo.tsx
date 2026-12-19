/** Logo de l'application (même image que l'icône du téléphone). */
export function Logo({ className }: { className?: string }) {
  return <img src="/icon-192.png" alt="" width={192} height={192} className={className} />;
}
