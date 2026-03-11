import { useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { ImportState } from '../types'

interface ImporterPanelProps {
  canClose: boolean
  importState: ImportState
  messages: string[]
  onClose: () => void
  onConnect: () => void
  onImportText: () => void
  onLoadDemo: () => void
  onTextChange: (value: string) => void
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void
  scheduleText: string
}

function ImporterPanel({
  canClose,
  importState,
  messages,
  onClose,
  onConnect,
  onImportText,
  onLoadDemo,
  onTextChange,
  onUpload,
  scheduleText,
}: ImporterPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const isAuthenticating = importState === 'authenticating'
  const isUploading = importState === 'uploading'
  const canChooseFile = importState === 'awaiting-file' || importState === 'uploading'

  useEffect(() => {
    if (importState === 'awaiting-file') {
      fileInputRef.current?.click()
    }
  }, [importState])

  return (
    <section className="launch-card">
      <div className="launch-card-header">
        <div>
          <p className="eyebrow">Longhorn Pulse</p>
          <h1>Import once. Route all week.</h1>
          <p className="launch-copy">
            The app only does one job: pull in your class schedule and show your paths across UT in a clean, route-first campus view.
          </p>
        </div>
        {canClose ? (
          <button type="button" className="ghost-button" onClick={onClose}>
            Close
          </button>
        ) : null}
      </div>

      <div className="launch-grid">
        <div className="launch-primary">
          <div className="step-stack">
            <StepCard
              isActive={importState === 'idle' || importState === 'authenticating'}
              label="1"
              title="Continue with UT EID"
              body="This is the Duo-style shell for the real import flow."
            />
            <StepCard
              isActive={canChooseFile}
              label="2"
              title="Choose MyUT screenshot"
              body="Pick one screenshot or PDF from Photos or Files. HEIC is converted automatically."
            />
            <StepCard
              isActive={importState === 'uploading'}
              label="3"
              title="Parse and land on the map"
              body="Longhorn Pulse extracts your meetings and drops you directly into the route view."
            />
          </div>

          <div className="launch-actions">
            <button type="button" className="primary-button" onClick={onConnect} disabled={isAuthenticating || isUploading}>
              {isAuthenticating ? 'Waiting for Duo…' : 'Continue with UT EID'}
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!canChooseFile}
            >
              {isUploading ? 'Importing screenshot…' : 'Choose Screenshot'}
            </button>

            <button type="button" className="secondary-button" onClick={onLoadDemo} disabled={isAuthenticating || isUploading}>
              Use Demo Schedule
            </button>
          </div>

          <input
            ref={fileInputRef}
            className="hidden-input"
            type="file"
            accept="image/*,.heic,.heif,application/pdf"
            onChange={onUpload}
          />

          <div className="status-list">
            {messages.length === 0 ? <div className="status-chip">Ready for import.</div> : null}
            {messages.map((message) => (
              <div key={message} className="status-chip">
                {message}
              </div>
            ))}
          </div>
        </div>

        <aside className="support-card">
          <p className="eyebrow">What Ships</p>
          <ul className="support-list">
            <li>`Live Now` points to the next class based on the actual time and date.</li>
            <li>`Week` shows Monday through Friday with route legs between every class.</li>
            <li>The map stays route-specific: buildings, pins, and walking lines only.</li>
          </ul>

          <div className="import-callout">
            <span className="import-callout-label">Phone-first import</span>
            <strong>Works best with a MyUT schedule screenshot from your camera roll.</strong>
          </div>
        </aside>
      </div>

      <details className="developer-tools">
        <summary>Developer override</summary>
        <p className="developer-copy">
          Keep this collapsed in demos. It is only here so schedule logic and the map can still be tested without OCR.
        </p>
        <textarea
          className="schedule-input"
          value={scheduleText}
          onChange={(event) => onTextChange(event.target.value)}
          spellCheck={false}
        />
        <button type="button" className="secondary-button developer-button" onClick={onImportText}>
          Parse override
        </button>
      </details>
    </section>
  )
}

interface StepCardProps {
  body: string
  isActive: boolean
  label: string
  title: string
}

function StepCard({ body, isActive, label, title }: StepCardProps) {
  return (
    <div className={isActive ? 'step-card step-card-active' : 'step-card'}>
      <strong>{label}</strong>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
    </div>
  )
}

export default ImporterPanel
