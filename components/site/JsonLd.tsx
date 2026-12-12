/**
 * Structured data for search engines, as a plain `<script>` tag.
 *
 * Not `next/script`: JSON-LD is data, not code to execute (see the Next guide
 * in node_modules/next/dist/docs/01-app/02-guides/json-ld.md). `JSON.stringify`
 * does not escape `<`, so a string containing `</script>` would close the tag
 * early; replacing it with its unicode escape keeps the payload inert.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
