export interface InvitationAcceptancePayload {
  token: string
  name?: string
  password?: string
  password_confirmation?: string
}

export function invitationTokenFromFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment.replace(/^#/, ''))
  } catch {
    return ''
  }
}

export function invitationAcceptancePayload(
  token: string,
  name: string,
  password: string,
  passwordConfirmation: string,
): InvitationAcceptancePayload {
  const payload: InvitationAcceptancePayload = { token }
  if (name.trim()) payload.name = name.trim()
  if (password) {
    payload.password = password
    payload.password_confirmation = passwordConfirmation
  }
  return payload
}
