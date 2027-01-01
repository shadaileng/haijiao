declare module 'dplayer' {
  export default class DPlayer {
    video: HTMLVideoElement
    constructor(options: any)
    on(event: string, handler: (...args: any[]) => void): void
    play(): void
    pause(): void
    destroy(): void
  }
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module '*.png' {
  const src: string
  export default src
}


