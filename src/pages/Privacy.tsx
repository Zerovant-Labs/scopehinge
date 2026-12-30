import { Link } from 'react-router'
import { useScrollReveal } from '../fx/hooks.ts'

export function Privacy() {
  const revealRef = useScrollReveal()
  return (
    <div ref={revealRef} className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="page-title mb-2" tabIndex={-1}>Privacy & limits</h1>
        <p className="text-[16px]" style={{ color: 'var(--color-secondary)' }}>
          What stays in your browser, what a client link sends, and the limits.
        </p>
      </div>

      <section className="surface-panel p-6 grid gap-x-10 gap-y-5 md:grid-cols-2 text-sm leading-relaxed">
        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Nothing is saved by default
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Your request, edits, notes and drafts stay in this tab until you choose Save on this device or create a client link. There is no account and no project database. Unsaved work is lost when you refresh or close the tab.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Saving on this device
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Saved projects and the keys for your client links are kept in this browser’s storage, unencrypted. Anyone who can use this browser profile can open them. Use a trusted device. Clearing site data removes them.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            What the server receives
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Review runs in your browser. Creating a question link sends only the selected questions. Sharing a proposal sends only the previewed title, version, scope, exclusions, dependencies, delivery criteria, proposed terms and unresolved fields. The original message, private notes and predictions are not sent.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Client links
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Anyone who holds a link can respond. ScopeHinge does not verify identity, and a response is not a signature or a payment. A room accepts one response and expires after 72 hours.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Deletion
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Closing a link deletes its server record. Replies you already imported stay in your project. Deleting a local project does not close an open link unless you choose to close it.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Exported files
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            A private backup is an unencrypted file with the original client message and private notes. It never includes link keys. Share only the separate agreement file, after you read its preview.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            AI suggestions (Groq)
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Nothing is sent until you press Get AI suggestions. That press sends your request text and a short review summary to Groq through this site’s server, with no further prompt. Private notes and agreements are not sent. Read Groq’s data controls at console.groq.com/docs/your-data. Do not assume zero retention.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Known limits
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            The review engine uses rules for common English wording. It can miss or misread details, so check the original. It is not legal advice and does not invent prices or years.
          </p>
        </div>

        <div className="pt-2">
          <Link to="/" className="btn-secondary">Back to home</Link>
        </div>
      </section>
    </div>
  )
}
