/**
 * Renders a JSON-LD structured-data script tag. Content is `application/ld+json`
 * (not executable JS) so no CSP change is needed.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
