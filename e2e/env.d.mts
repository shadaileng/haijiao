export interface E2EEnv {
  mirrorDomain: string
  uid: string
  token: string
  username: string
  password: string
  videoPid: string
}

export const E2E_ENV: E2EEnv

export function requireAuthEnv(): void
