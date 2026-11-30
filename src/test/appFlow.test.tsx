import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '../App'

describe('KAAMKA PROOF end-to-end flows', () => {
  it('renders simple mic-first UI and report graphs, extracts work, edits, saves, and persists', () => {
    const { unmount } = render(<App />)

    // Verify simplified Mic button & live Report/Graphs are visible immediately
    expect(
      screen.getByRole('button', { name: /Start voice mic to speak work or ask report/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Rozana Kamai Graph/i)).toBeInTheDocument()
    expect(screen.getByText(/Payment Status Graph/i)).toBeInTheDocument()
    expect(screen.getByText(/Thekedar Hisaab Graph/i)).toBeInTheDocument()

    // Simulate Wispr Flow / voice inserting text into the input field
    const input = screen.getByLabelText(/Speak Your Work via Wispr Flow/i)
    fireEvent.change(input, {
      target: {
        value:
          'Aaj main Raj Builders ki Sector 62 site par 8 ghante kaam kiya. Meri daily wage 600 rupaye hai.',
      },
    })

    // Trigger extraction
    fireEvent.click(screen.getByRole('button', { name: /Samjho/i }))

    // Confirmation card appears with extracted summary; NOT saved yet
    const reviewRegion = screen.getByLabelText(/Review and confirm extracted work entry/i)
    expect(within(reviewRegion).getByText(/Raj Builders · Sector 62/i)).toBeInTheDocument()

    // Open Edit Details and adjust overtime hours to 2 -> total becomes ₹900
    fireEvent.click(within(reviewRegion).getByRole('button', { name: /Edit Details/i }))
    const otInput = within(reviewRegion).getByLabelText(/Overtime Hours/i)
    fireEvent.change(otInput, { target: { value: '2' } })
    expect(within(reviewRegion).getByText('₹900')).toBeInTheDocument()

    // Explicit confirmation button saves the entry and updates the report
    fireEvent.click(within(reviewRegion).getByRole('button', { name: /Sahi Hai, Save Karo/i }))

    expect(screen.getByText(/Saved! Raj Builders/i)).toBeInTheDocument()
    expect(screen.getByText(/Recent Work Entries · हाल का काम \(7\)/i)).toBeInTheDocument()

    // Simulate page refresh by unmounting and remounting App (reads from localStorage)
    unmount()
    render(<App />)
    expect(screen.getByText(/Recent Work Entries · हाल का काम \(7\)/i)).toBeInTheDocument()
  })

  it('answers voice financial questions directly from the unified input', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /Ask: Kitna Pending Hai\?/i }))
    expect(screen.getByText(/Pending payment:/i)).toBeInTheDocument()
  })

  it('allows contractor confirmation and dispute without overwriting worker original submission', () => {
    render(<App />)

    // Navigate to Thekedar tab
    fireEvent.click(screen.getAllByRole('button', { name: /Thekedar/i })[0])

    // Find the first Pending entry and dispute it
    const disputeButtons = screen.getAllByRole('button', { name: /Dispute Entry/i })
    fireEvent.click(disputeButtons[0])

    const reasonInput = screen.getByLabelText(/Dispute Reason/i)
    fireEvent.change(reasonInput, { target: { value: 'Left site 1 hour early' } })
    const contractorOt = screen.getByLabelText(/Contractor OT Hours/i)
    fireEvent.change(contractorOt, { target: { value: '0' } })

    fireEvent.click(screen.getByRole('button', { name: /Submit Dispute/i }))

    // Both Worker Reported original proof AND Contractor Reported values are preserved
    expect(screen.getByText(/Reason: Left site 1 hour early/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Worker Reported \(Original Proof\)/i).length).toBeGreaterThan(0)
  })
})
