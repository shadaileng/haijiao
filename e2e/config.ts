import { E2E_ENV } from './env.mjs'

export const E2E = {
  mirrorDomain: E2E_ENV.mirrorDomain || 'https://example.com',
  uid: E2E_ENV.uid,
  token: E2E_ENV.token,
  username: E2E_ENV.username,
  password: E2E_ENV.password,
  videoPid: E2E_ENV.videoPid,
}

export function hasAuth(): boolean {
  return !!E2E.username && !!E2E.password
}

export function hasVideo(): boolean {
  return hasAuth() && !!E2E.videoPid
}
