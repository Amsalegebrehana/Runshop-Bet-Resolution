import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { API_URL } from '../../api/apiClient'
import { OPERATOR_KEY } from '../../app/appState'
import {
  CRICKET_ID,
  FOOTBALL_ID,
  footballResolved,
  NO_BETS_ID,
  RACE_ID,
} from '../../test/data'
import { renderApp } from '../../test/render'
import { failWith, requests, server } from '../../test/server'

const writes = () => requests.filter((r) => r.method === 'PUT' || r.method === 'DELETE')

function serveResolvedFootball() {
  server.use(http.get(`${API_URL}/fixtures/${FOOTBALL_ID}`, () => HttpResponse.json(footballResolved)))
}

async function openFixture(id: number, operator = 'Ann') {
  if (operator) window.sessionStorage.setItem(OPERATOR_KEY, operator)
  const utils = renderApp(`/fixtures?fixture=${id}`)
  const form = await screen.findByRole('form', { name: 'Result form' })
  return { ...utils, form }
}

async function waitForDialogToClose(name: string) {
  await waitFor(() => expect(screen.queryByRole('dialog', { name })).not.toBeInTheDocument())
}

const saveButton = () => screen.getByRole('button', { name: 'Save result' })

describe('ResultForm: fields per fixture', () => {
  it('football shows score, first to score, cards and corners only', async () => {
    const { form } = await openFixture(FOOTBALL_ID)
    const boxes = within(form).getAllByRole('spinbutton').map((el) => el.getAttribute('id') && el.closest('.MuiFormControl-root')?.querySelector('label')?.textContent)
    expect(boxes).toEqual(['Fulham', 'Tottenham Hotspur', 'Total cards', 'Total corners'])
    expect(within(form).getByText('Final score (goals)')).toBeInTheDocument()
    const fts = within(form).getByRole('group', { name: 'First to score' })
    expect(within(fts).getAllByRole('button').map((b) => b.textContent)).toEqual(['Fulham', 'Tottenham Hotspur', 'No goal'])
    expect(within(form).queryByText(/innings/)).not.toBeInTheDocument()
  })

  it('cricket shows score in runs and only the innings it has a market for', async () => {
    const { form } = await openFixture(CRICKET_ID)
    expect(within(form).getByText('Final score (runs)')).toBeInTheDocument()
    expect(within(form).getByRole('spinbutton', { name: 'Runs at 20 overs – 1st innings' })).toBeInTheDocument()
    expect(within(form).queryByRole('spinbutton', { name: /2nd innings/ })).not.toBeInTheDocument()
    expect(within(form).queryByRole('group', { name: 'First to score' })).not.toBeInTheDocument()
  })

  it('racing shows the position choice, pre-filled, plus selections and history', async () => {
    const { form, user } = await openFixture(RACE_ID)
    expect(within(form).queryAllByRole('spinbutton')).toHaveLength(0)
    const group = within(form).getByRole('group', { name: 'Desert Crown finished' })
    expect(within(group).getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
    // the position can't be un-set by pressing it again
    await user.click(within(group).getByRole('button', { name: 'Won' }))
    expect(within(group).getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
    const selections = screen.getByRole('list', { name: 'Selections' })
    expect(within(selections).getByText('Win')).toBeInTheDocument()
    expect(within(selections).getByText('Place')).toBeInTheDocument()
    expect(within(selections).getByText('Won')).toBeInTheDocument()
    expect(within(selections).getByText('Lost')).toBeInTheDocument()
    expect(screen.getByText('Last saved by Bob on 30 Nov, 10:00')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'History (2)' }))
    const history = screen.getByRole('list', { name: 'History' })
    const items = within(history).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Bob · UPDATE')
    expect(items[0]).toHaveTextContent('position: PLACED → WON')
  })

  it('shows the result before history has loaded', async () => {
    server.use(http.get(`${API_URL}/fixtures/${RACE_ID}/history`, () => delay('infinite')))
    await openFixture(RACE_ID)
    expect(screen.getByRole('button', { name: 'History (0)' })).toBeInTheDocument()
  })

  it('a fixture with no bets has nothing to settle', async () => {
    renderApp(`/fixtures?fixture=${NO_BETS_ID}`)
    expect(await screen.findByText('This fixture has no bets to settle.')).toBeInTheDocument()
    expect(screen.getByText('No changes yet.')).toBeInTheDocument()
  })

  it('an unknown fixture shows an error', async () => {
    const { user } = renderApp('/fixtures?fixture=1')
    expect(await screen.findByText(/fixture 1 not found/)).toBeInTheDocument()
    const before = requests.filter((r) => r.path === '/fixtures/1').length
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(requests.filter((r) => r.path === '/fixtures/1').length).toBe(before + 1))
  })
})

describe('ResultForm: operator name', () => {
  it('disables Save without a name and lets the operator type it in the drawer', async () => {
    const { form, user } = await openFixture(FOOTBALL_ID, '')
    await user.type(within(form).getByRole('spinbutton', { name: 'Total cards' }), '3')
    expect(saveButton()).toBeDisabled()
    expect(within(form).getByText('Enter your name to save or clear results.')).toBeInTheDocument()
    await user.type(within(form).getByRole('textbox', { name: 'Operator name' }), 'Cy')
    expect(within(form).getByRole('textbox', { name: 'Operator name' })).toHaveValue('Cy')
    expect(within(form).getByText(/Saving as/)).toHaveTextContent('Saving as Cy')
    expect(within(form).getByText('Results are recorded under this name.')).toBeInTheDocument()
    expect(saveButton()).toBeEnabled()
    expect(window.sessionStorage.getItem(OPERATOR_KEY)).toBe('Cy')
  })

  it('brings the prompt back if the name is cleared while the form is open', async () => {
    const { form } = await openFixture(FOOTBALL_ID, 'Dee')
    expect(within(form).queryByRole('textbox', { name: 'Operator name' })).not.toBeInTheDocument()
    // the drawer traps focus, so change the app-bar field directly
    fireEvent.change(screen.getByRole('textbox', { name: 'Operator name', hidden: true }), {
      target: { value: '' },
    })
    expect(await within(form).findByText('Enter your name to save or clear results.')).toBeInTheDocument()
  })

  it('restores the name from sessionStorage', async () => {
    await openFixture(FOOTBALL_ID, 'Dee')
    expect(screen.getByText(/Saving as/)).toHaveTextContent('Saving as Dee')
    // the app-bar field sits behind the open drawer, so it is hidden from the accessibility tree
    expect(screen.getByRole('textbox', { name: 'Operator name', hidden: true })).toHaveValue('Dee')
  })
})

describe('ResultForm: saving', () => {
  it('sends every required field, blanks as null, and reports what settled', async () => {
    const { form, user } = await openFixture(FOOTBALL_ID)
    expect(saveButton()).toBeDisabled() // unchanged form
    await user.type(within(form).getByRole('spinbutton', { name: 'Fulham' }), '2')
    await user.type(within(form).getByRole('spinbutton', { name: 'Tottenham Hotspur' }), '1')
    await user.click(within(form).getByRole('button', { name: 'Fulham' }))
    await user.click(saveButton())
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0]).toMatchObject({
      method: 'PUT',
      path: `/fixtures/${FOOTBALL_ID}/result`,
      body: {
        operator_name: 'Ann',
        result: {
          kind: 'participant',
          home_score: 2,
          away_score: 1,
          first_to_score: 'HOME',
          total_cards: null,
          total_corners: null,
        },
      },
    })
    expect(await screen.findByText('Settled 29 bets · 1 pending')).toBeInTheDocument()
    // the drawer now shows the saved result and offers Clear
    expect(await screen.findByRole('button', { name: 'Clear result' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
  })

  it('submits with Enter and can un-pick first to score', async () => {
    const { form, user } = await openFixture(FOOTBALL_ID)
    const fts = within(form).getByRole('group', { name: 'First to score' })
    await user.click(within(fts).getByRole('button', { name: 'No goal' }))
    await user.click(within(fts).getByRole('button', { name: 'No goal' }))
    expect(within(fts).getByRole('button', { name: 'No goal' })).toHaveAttribute('aria-pressed', 'false')
    await user.type(within(form).getByRole('spinbutton', { name: 'Total corners' }), '7{Enter}')
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0].body).toMatchObject({ result: { total_corners: 7, first_to_score: null } })
  })

  it('validates while typing and blocks an invalid save', async () => {
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.type(within(form).getByRole('spinbutton', { name: 'Fulham' }), '0')
    await user.type(within(form).getByRole('spinbutton', { name: 'Tottenham Hotspur' }), '0')
    await user.click(within(form).getByRole('button', { name: 'Fulham' }))
    expect(await within(form).findByText('A 0-0 score needs "No goal" as first to score')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
    await user.clear(within(form).getByRole('spinbutton', { name: 'Tottenham Hotspur' }))
    expect(await within(form).findByText('Enter both scores, or neither')).toBeInTheDocument()
  })

  it('pre-fills an existing result for editing', async () => {
    serveResolvedFootball()
    const { form } = await openFixture(FOOTBALL_ID)
    expect(within(form).getByRole('spinbutton', { name: 'Fulham' })).toHaveValue(2)
    expect(within(form).getByRole('spinbutton', { name: 'Tottenham Hotspur' })).toHaveValue(1)
    expect(within(form).getByRole('spinbutton', { name: 'Total cards' })).toHaveValue(4)
    expect(within(form).getByRole('spinbutton', { name: 'Total corners' })).toHaveValue(null)
    expect(within(form).getByRole('button', { name: 'Fulham' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('asks before blanking a field un-settles bets; cancel sends nothing', async () => {
    serveResolvedFootball()
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.clear(within(form).getByRole('spinbutton', { name: 'Total cards' }))
    await user.click(saveButton())
    const dialog = await screen.findByRole('dialog', { name: 'Return bets to Pending?' })
    expect(dialog).toHaveTextContent('Total cards was 4 and is now empty.')
    expect(dialog).toHaveTextContent('9 bets on Total cards · Over 1.5 will go back to Pending.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitForDialogToClose('Return bets to Pending?')
    expect(writes()).toHaveLength(0)
  })

  it('continuing sends the blanked field as null and counts the returned bets', async () => {
    serveResolvedFootball()
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.clear(within(form).getByRole('spinbutton', { name: 'Total cards' }))
    await user.click(saveButton())
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0].body).toMatchObject({ result: { total_cards: null, home_score: 2 } })
    expect(await screen.findByText(/9 returned to pending/)).toBeInTheDocument()
  })

  it('says when a blanked field affects no bets', async () => {
    serveResolvedFootball()
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.click(within(form).getByRole('button', { name: 'Fulham' }))
    await user.click(saveButton())
    const dialog = await screen.findByRole('dialog', { name: 'Return bets to Pending?' })
    expect(dialog).toHaveTextContent('First to score was Fulham and is now empty.')
    expect(dialog).toHaveTextContent('0 bets on First team to score · Home will go back to Pending.')
  })

  it('puts a 422 validation error on the matching field', async () => {
    server.use(
      http.put(`${API_URL}/fixtures/${FOOTBALL_ID}/result`, () =>
        HttpResponse.json(
          { detail: [{ loc: ['body', 'result', 'participant', 'total_cards'], msg: 'Too many cards' }] },
          { status: 422 },
        ),
      ),
    )
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.type(within(form).getByRole('spinbutton', { name: 'Total cards' }), '99')
    await user.click(saveButton())
    expect(await within(form).findByText('Too many cards')).toBeInTheDocument()
  })

  it('shows a domain 422 as an alert at the top of the form', async () => {
    failWith('put', `/fixtures/${FOOTBALL_ID}/result`, 422, { detail: 'fixture does not take: total_corners' })
    const { form, user } = await openFixture(FOOTBALL_ID)
    await user.type(within(form).getByRole('spinbutton', { name: 'Total corners' }), '1')
    await user.click(saveButton())
    expect(await within(form).findByRole('alert')).toHaveTextContent('fixture does not take: total_corners')
  })
})

describe('ResultForm: clearing', () => {
  it('confirms before sending DELETE; cancel sends nothing', async () => {
    const { user } = await openFixture(RACE_ID)
    await user.click(screen.getByRole('button', { name: 'Clear result' }))
    const dialog = await screen.findByRole('dialog', { name: 'Clear this result?' })
    expect(dialog).toHaveTextContent('All 5 settled bets on Epsom Derby R1 – Desert Crown will go back to Pending.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitForDialogToClose('Clear this result?')
    expect(writes()).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Clear result' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Clear this result?' })).getByRole('button', { name: 'Clear result' }))
    await waitFor(() => expect(writes()).toHaveLength(1))
    expect(writes()[0]).toMatchObject({ method: 'DELETE', path: `/fixtures/${RACE_ID}/result`, body: { operator_name: 'Ann' } })
    expect(await screen.findByText('Result cleared · all bets back to Pending')).toBeInTheDocument()
    await user.click(within(screen.getByText('Result cleared · all bets back to Pending').closest('.MuiAlert-root') as HTMLElement).getByRole('button', { name: 'Close', hidden: true }))
    await waitFor(() => expect(screen.queryByText('Result cleared · all bets back to Pending')).not.toBeInTheDocument())
  })

  it('shows a failed clear as an alert', async () => {
    failWith('delete', `/fixtures/${RACE_ID}/result`, 404, { detail: 'fixture has no result' })
    const { user, form } = await openFixture(RACE_ID)
    await user.click(screen.getByRole('button', { name: 'Clear result' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Clear this result?' })).getByRole('button', { name: 'Clear result' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent('fixture has no result')
  })
})

describe('FixtureDrawer: unsaved changes', () => {
  it('warns before closing with unsaved edits', async () => {
    const { form, user, router } = await openFixture(CRICKET_ID)
    await user.type(within(form).getByRole('spinbutton', { name: 'Runs at 20 overs – 1st innings' }), '90')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitForDialogToClose('Discard unsaved changes?')
    expect(router.state.location.search).toBe(`?fixture=${CRICKET_ID}`)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
  })
})
