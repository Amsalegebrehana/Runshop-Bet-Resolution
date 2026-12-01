import { QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { Providers } from '../app/Providers'
import { routes } from '../app/router'

export function testQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
}

/** Render the whole app (real routes, real hooks) at `path`, against the MSW mock API. */
export function renderApp(path = '/fixtures') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const user = userEvent.setup()
  const utils = render(
    <Providers client={testQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  )
  return { ...utils, user, router }
}

export function renderWithProviders(ui: ReactElement) {
  const user = userEvent.setup()
  return { ...render(<Providers client={testQueryClient()}>{ui}</Providers>), user }
}
