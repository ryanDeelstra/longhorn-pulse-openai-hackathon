import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ImporterPanel from './ImporterPanel'

describe('ImporterPanel', () => {
  it('keeps screenshot import disabled before authentication', () => {
    render(
      <ImporterPanel
        canClose={false}
        importState="idle"
        messages={[]}
        onClose={vi.fn()}
        onConnect={vi.fn()}
        onImportText={vi.fn()}
        onLoadDemo={vi.fn()}
        onTextChange={vi.fn()}
        onUpload={vi.fn()}
        scheduleText=""
      />,
    )

    expect(screen.getByRole('button', { name: 'Continue with UT EID' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Choose Screenshot' })).toBeDisabled()
  })

  it('opens the developer override parser when requested', () => {
    const onImportText = vi.fn()

    const { container } = render(
      <ImporterPanel
        canClose
        importState="awaiting-file"
        messages={['Approve Duo']}
        onClose={vi.fn()}
        onConnect={vi.fn()}
        onImportText={onImportText}
        onLoadDemo={vi.fn()}
        onTextChange={vi.fn()}
        onUpload={vi.fn()}
        scheduleText="Mon | 9:00 AM - 10:00 AM | CS 311 | GDC 2.216"
      />,
    )

    const summary = container.querySelector('summary')
    if (!summary) {
      throw new Error('Expected the developer override summary to exist.')
    }

    fireEvent.click(summary)
    fireEvent.click(screen.getByRole('button', { name: 'Parse override' }))

    expect(screen.getByRole('button', { name: 'Choose Screenshot' })).toBeEnabled()
    expect(onImportText).toHaveBeenCalledTimes(1)
  })
})
