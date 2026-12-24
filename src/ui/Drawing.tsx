/** Puts a drawing made by our own code on the page. Never pass it text from a person or from the model. */
export function Drawing({ html, className }: { html: string; className: string }) {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: made from numbers and fixed words, see domain/plans
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
