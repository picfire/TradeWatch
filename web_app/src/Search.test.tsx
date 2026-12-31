import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Search } from './Search'

describe('Search', () => {
  it('starts empty when no instrument is selected', () => {
    render(<Search instrument={null} onSearch={vi.fn()} />)

    const input = screen.getByRole('searchbox', { name: 'Search ticker' })
    expect(input).toHaveValue('')
    expect(input).toHaveAttribute('aria-invalid', 'false')
    expect(input).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('pre-populates the input with the current instrument key', () => {
    render(<Search instrument={{ ticker: 'AAPL', mic: 'XNGS' }} onSearch={vi.fn()} />)

    expect(screen.getByRole('searchbox', { name: 'Search ticker' })).toHaveValue('AAPL:XNGS')
  })

  it('normalizes and submits valid ticker symbols', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<Search instrument={null} onSearch={onSearch} />)

    const input = screen.getByRole('searchbox', { name: 'Search ticker' })
    await user.type(input, '  brk.b:xnys  ')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith({ ticker: 'BRK.B', mic: 'XNYS' })
    expect(input).toHaveValue('BRK.B:XNYS')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['empty input', ''],
    ['whitespace only', '   '],
    ['invalid characters', 'AAPL$'],
    ['leading punctuation', '.AAPL'],
    ['wrong MIC length', 'AAPL:XN'],
    ['ticker too long', 'A'.repeat(25)],
  ])('shows an error and does not search for %s', async (_label, query) => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<Search instrument={null} onSearch={onSearch} />)

    const input = screen.getByRole('searchbox', { name: 'Search ticker' })
    if (query) await user.type(input, query)
    await user.click(screen.getByRole('button', { name: 'Search' }))

    expect(onSearch).not.toHaveBeenCalled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Enter a ticker symbol, or TICKER:MIC to pick an exchange.')
    expect(input).toHaveAttribute('aria-describedby', alert.id)
  })

  it('clears the error message when the user edits the query and accepts a valid resubmission', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<Search instrument={null} onSearch={onSearch} />)

    const input = screen.getByRole('searchbox', { name: 'Search ticker' })
    await user.type(input, 'BAD$')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, 'msft')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'false')

    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(onSearch).toHaveBeenCalledWith({ ticker: 'MSFT', mic: null })
  })
})
