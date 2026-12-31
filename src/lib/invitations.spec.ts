import { describe, expect, it } from 'vitest'
import { invitationAcceptancePayload, invitationTokenFromFragment } from './invitations'

describe('invitation acceptance', () => {
  it('reads the encoded token from an email link fragment', () => {
    expect(invitationTokenFromFragment('#a%2Fb')).toBe('a/b')
  })

  it('omits account creation fields for an existing account', () => {
    expect(invitationAcceptancePayload('token', '', '', '')).toEqual({ token: 'token' })
  })

  it('sends trimmed account details when creating a new account', () => {
    expect(
      invitationAcceptancePayload('token', '  Awa Ndiaye ', 'password1234', 'password1234'),
    ).toEqual({
      token: 'token',
      name: 'Awa Ndiaye',
      password: 'password1234',
      password_confirmation: 'password1234',
    })
  })
})
