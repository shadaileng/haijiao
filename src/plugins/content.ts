import type { App, Directive } from 'vue'
import { Attachment } from '@/types'
import { loadVideoSrc, resolveRealUrl, unlockVideoUrl } from '@/api/request'
import { imageLoader } from '@/utils/imageLoader'
import { renderEmoji } from '@/utils/emoji'
import { LOADING_URL } from '@/utils/constant'
import invalidDoorImg from '@/assets/invalid.png'
import DPlayer from 'dplayer'
import Hls from 'hls.js'
import router from '@/router'
import { showToast } from 'vant'

let player: DPlayer | null = null
let activeVideoSession = 0

export function cancelVideoPlayback() {
  activeVideoSession++
}

let wasmInstance: WebAssembly.Instance | null = null
let wasmPromise: Promise<WebAssembly.Instance> | null = null

async function getWasmInstance(): Promise<WebAssembly.Instance> {
  if (wasmInstance) return wasmInstance
  if (!wasmPromise) {
    wasmPromise = (async () => {
      const resp = await fetch('/jquery.wasm')
      const buf = await resp.arrayBuffer()
      const module = new WebAssembly.Module(buf)
      const memory = new WebAssembly.Memory({ initial: 256 })
      const table = new WebAssembly.Table({ initial: 0, element: 'anyfunc' })
      const stub = () => {}
      const instance = new WebAssembly.Instance(module, {
        env: {
          memory,
          __indirect_function_table: table,
          __wasm_call_ctors: stub,
          emscripten_stack_init: stub,
          emscripten_stack_get_free: () => 65536,
          emscripten_stack_get_base: () => 65536,
          emscripten_stack_get_end: () => 0,
          emscripten_stack_get_current: () => 65536,
          _emscripten_stack_restore: stub,
          _emscripten_stack_alloc: () => 0,
          _abort_js: stub,
          emscripten_resize_heap: () => 1,
          fd_close: () => 0,
          fd_write: () => 0,
          fd_seek: () => 0,
          strerror: () => 0,
          fflush: () => 0,
        },
        wasi_snapshot_preview1: {
          fd_close: () => 0,
          fd_write: () => 0,
          fd_seek: () => 0,
        },
      })
      wasmInstance = instance as WebAssembly.Instance
      return instance as WebAssembly.Instance
    })()
  }
  return wasmPromise
}

async function getWrapKey(m3u8Url: string): Promise<Uint8Array | null> {
  try {
    const wrapKeyUrl = m3u8Url.replace('.m3u8', '.jpg')
    const resp = await fetch(wrapKeyUrl)
    if (!resp.ok) return null
    const text = (await resp.text()).trim()
    if (!text) return null
    const decoded = atob(text)
    if (!decoded.length) return null
    const buf = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) buf[i] = decoded.charCodeAt(i)
    return buf
  } catch {
    return null
  }
}

function decryptWasmKey(wasm: WebAssembly.Instance, wrapKey: Uint8Array, encryptedKey: ArrayBuffer): ArrayBuffer {
  const memory = wasm.exports.memory as WebAssembly.Memory
  const malloc = wasm.exports.malloc as Function
  const freeFn = wasm.exports.free as Function
  const encArr = new Uint8Array(encryptedKey)

  const encPtr = malloc(encArr.length)
  const wrapPtr = malloc(wrapKey.length)
  const heap = new Uint8Array(memory.buffer)
  heap.set(encArr, encPtr)
  heap.set(wrapKey, wrapPtr)

  const jqueryKey = wasm.exports.jquery_key as Function
  jqueryKey(encPtr, encArr.length, wrapPtr, wrapKey.length)

  const decrypted = new Uint8Array(memory.buffer.slice(encPtr, encPtr + 16))
  freeFn(encPtr)
  freeFn(wrapPtr)
  return decrypted.buffer as ArrayBuffer
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function formatCount(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
  return String(n)
}

function buildAttaMap(attachments: any): Map<number, Attachment> {
  const map = new Map<number, Attachment>()
  if (!Array.isArray(attachments)) return map
  for (const a of attachments) {
    if (a && typeof a.id === 'number') map.set(a.id, a)
  }
  return map
}

const vContent: Directive = {
  mounted(el: HTMLDivElement, binding: any) {
    if (!binding.value) return
    let { topicId, content, attachments, doors, handleClick, sale } = binding.value
    if (typeof content !== 'string') content = ''

    const attas = buildAttaMap(attachments)
    const attachList: Attachment[] = Array.isArray(attachments) ? attachments : []
    let extraAudioHtml = ''

    if (content.includes('<img') || content.includes('</video>') || content.includes('</audio>')) {
      content = content
        .replace(/src="(\S)*\.hj"/gi, `src="${LOADING_URL}"`)
        .replace(/src="(\S)*\.jpg.txt"/gi, `src="${LOADING_URL}"`)
        .replace(/src="(\S)*\.jpeg.txt"/gi, `src="${LOADING_URL}"`)
        .replace(/src="(\S)*\.png.txt"/gi, `src="${LOADING_URL}"`)
        .replace(/src="(\S)*\.gif.txt"/gi, `src="${LOADING_URL}"`)
        .replace(/src=""/gi, `src="${LOADING_URL}"`)

      const attachsVideo = attachList.filter(a => a.category === 'video')
      if (attachsVideo.length > 0) {
        const attachment = attachsVideo[0]
        const videoHtml = `
          <div class="hv-video-div" data-id="${attachment.id}" id="video_${attachment.id}_${Date.now()}" key-path="${attachment.keyPath}" data-url="${attachment.coverUrl}">
            <img src="${LOADING_URL}" data-id="${attachment.id}">
          </div>`
        content = content.replace(/\<video([\s\S]*)data-id=\"(\d+)\"><\/video>/gi, videoHtml)
      }

      const imgCount = (content.match(new RegExp('<img', 'g')) || []).length
      const attachImg = attachList.filter(a => a.category === 'images')
      if (imgCount !== attachImg.length) {
        for (let i = imgCount; i < attachImg.length; i++) {
          content += `<img src="${LOADING_URL}" data-id="${attachImg[i].id}">`
        }
      }

      // 内容中有音频时，补全缺失的音频附件
      const audioCount = (content.match(/<\/audio>/gi) || []).length
      const attachAudio = attachList.filter(a => a.category === 'audio')
      if (audioCount !== attachAudio.length) {
        for (let i = audioCount; i < attachAudio.length; i++) {
          extraAudioHtml += `
          <audio controls="controls" preload="none" data-id="${attachAudio[i].id}">
            <source src="${attachAudio[i].remoteUrl}" type="audio/mpeg">
          </audio>`
        }
      }
    } else if (attachList.length > 0) {
      for (const attachment of attachList) {
        if (attachment.category === 'video') {
          content += `
          <div class="hv-video-div" data-id="${attachment.id}" id="video_${attachment.id}_${Date.now()}" key-path="${attachment.keyPath}" data-url="${attachment.coverUrl}">
            <img src="${LOADING_URL}" data-id="${attachment.id}">
          </div>`
        } else if (attachment.category === 'images') {
          content += `<img src="${LOADING_URL}" data-id="${attachment.id}">`
        } else if (attachment.category === 'audio') {
          extraAudioHtml += `
          <audio controls="controls" preload="none" data-id="${attachment.id}">
            <source src="${attachment.remoteUrl}" type="audio/mpeg">
          </audio>`
        }
      }
    }

    // 有购买内容块时，音频放入购买块内展示；否则追加到正文末尾
    if (extraAudioHtml && !content.includes('class="sell-btn"')) {
      content += extraAudioHtml
    }

    content = renderEmoji(content)

    // 兼容 [[door] 与 [/door]door] 这类手写嵌套/漏括号的情况
    content = content
      .replace(/\[\[door\]/gi, '[door]')
      .replace(/\[\/door\]\s*door\]/gi, '[/door][door]')

    // [door]{id}[/door] 解析
    if (content.includes('door]')) {
      content = content.replace(/\[door\](\d+)\[\/door\]/gi, (_match: string, doorId: string) => {
        const doorData = Array.isArray(doors)
          ? doors.find((d: any) => d.type === 1 && String(d.id) === doorId)
          : null

        if (doorData && doorData.destValid) {
          const stats = `
            <span>${formatCount(doorData.viewCount)} 浏览</span>
            <span>${formatCount(doorData.commentCount)} 评论</span>
            <span>${formatCount(doorData.buyCount)} 人已购买</span>`
          const imgBlock = doorData.imgUrl
            ? `<div class="door-box-img"><img src="${LOADING_URL}" data-src="${doorData.imgUrl}" /></div>`
            : ''
          return `<div class="door-box" data-door="${doorData.id}">
            <div class="door-box-text">
              <h3>${doorData.title}</h3>
              <div class="door-stats">${stats}</div>
            </div>
            ${imgBlock}
          </div>`
        }
        return `<div class="door-box door-box-invalid" data-door="${doorId}">
          <div class="door-box-text">
            <h3>传送门已失效！</h3>
          </div>
          <div class="door-box-img">
            <img src="${invalidDoorImg}" alt="链接无效">
          </div>
        </div>`
      })
    }

    // sell-btn HTML 解析 + 后续所有 DOM 操作（可能需异步预加载 sell 视频数据）
    ;(async () => {
      let videoAtta = attachList.find(a => a.category === 'video')

      // 如果 attachList 中没有 video 附件，尝试从 sell 内容中提取 <video> ID 并主动加载
      if (!videoAtta && content.includes('class="sell-btn"')) {
        const sellBlock = content.match(/<span\s+class="sell-btn"[^>]*>[\s\S]*?<\/span>/i)?.[0] || ''
        const vidMatch = sellBlock.match(/<video[\s\S]*?data-id="(\d+)"/)
        if (vidMatch) {
          try {
            const vidId = Number(vidMatch[1])
            const data = await loadVideoSrc(vidId, topicId, '')
            videoAtta = {
              id: vidId,
              coverUrl: data.coverUrl || '',
              keyPath: data.keyPath || '',
              video_time_length: data.video_time_length || 0,
              category: 'video',
              remoteUrl: data.remoteUrl || '',
              status: 1,
            } as Attachment
          } catch (e) {
            console.warn('sell video load failed:', getErrorMessage(e))
          }
        }
      }

      // sell-btn HTML 解析
      if (content.includes('class="sell-btn"')) {
        let audioInserted = false
        content = content.replace(
          /<span\s+class="sell-btn"[^>]*>[\s\S]*?<\/span>\s*<\/span>/gi,
          () => {
            let html = '<div class="hjsell-container">'
            if (sale) {
              const unit = sale.moneyType === 1 ? '金币' : (sale.amount / 100).toFixed(2) + '钻石'
              const price = sale.moneyType === 1 ? sale.amount : (sale.amount / 100).toFixed(2)
              html += `<div class="hssell-title">此贴售价${price}${unit}，已有${formatCount(sale.buyCount || 0)}人购买</div>`
              if (sale.buyIndex > 0) {
                html += `<div class="hssell-title hssell-bought">您是第${sale.buyIndex}个购买者</div>`
              } else if (sale.buyIndex < 0) {
                html += `<div class="hssell-title hssell-not-bought">您还未购买</div>`
                if (videoAtta) {
                  html += `<div class="hv-video-div" data-id="${videoAtta.id}" id="video_${videoAtta.id}_${Date.now()}" key-path="${videoAtta.keyPath}" data-url="${videoAtta.coverUrl}">
                    <img src="${LOADING_URL}" data-id="${videoAtta.id}">
                  </div>`
                }
              }
            } else {
              html += '<div class="hssell-title">此处为购买内容</div>'
            }
            if (extraAudioHtml && !audioInserted) {
              html += extraAudioHtml
              audioInserted = true
            }
            html += '</div>'
            return html
          }
        )
        if (extraAudioHtml && !audioInserted) content += extraAudioHtml
      }

      el.innerHTML = content

      // door 点击导航
      el.querySelectorAll<HTMLElement>('.door-box:not(.door-box-invalid), .hv-door-span').forEach(doorEl => {
        doorEl.addEventListener('click', () => {
          const pid = doorEl.dataset.door
          if (pid) router.push('/topic/' + pid)
        })
      })

      // door 缩略图懒加载
      el.querySelectorAll<HTMLImageElement>('.door-box-img img').forEach(img => {
        const url = img.dataset.src
        if (url) imageLoader.observe(img, url)
      })

      el.querySelectorAll<HTMLImageElement>('img:not([data-emoji])').forEach(img => {
        img.style.width = '100%'
        const atta = attas.get(Number((img as HTMLElement).dataset['id']))
        if (atta) {
          if (atta.category === 'images') {
            img.dataset['src'] = atta.remoteUrl
            img.addEventListener('click', () => {
              handleClick?.({ overlayShow: true, overlayImg: img.src })
            })
            imageLoader.observe(img, atta.remoteUrl)
          }
          if (atta.category === 'video') {
            img.dataset['src'] = atta.coverUrl
            img.addEventListener('click', () => {
              const videoDiv = img.closest('.hv-video-div') as HTMLElement | null
              const keyPath = (videoDiv?.getAttribute('key-path') || '') === 'undefined' ? '' : (videoDiv?.getAttribute('key-path') || '')

              const target = img as HTMLImageElement
              const videoSessionId = ++activeVideoSession
              const isActive = () => videoSessionId === activeVideoSession

              handleClick?.({ overlayShow: true, overlayVideo: true, videoNotice: '' })
              const wasmP = getWasmInstance()

              let fallbackUrl = ''
              let fallbackUsed = false
              let playbackSession = 0
              let activeHls: Hls | null = null

              function clearPlayer() {
                if (activeHls) {
                  try { activeHls.destroy() } catch { /* ignore */ }
                  activeHls = null
                }
                if (player) {
                  try { player.destroy() } catch { /* ignore */ }
                  player = null
                }
              }

              function handlePlaybackError(session: number, err: any) {
                if (session !== playbackSession || !isActive()) return
                if (!fallbackUsed && fallbackUrl) {
                  fallbackUsed = true
                  console.warn('video decrypt/play failed, fallback to preview:', getErrorMessage(err))
                  void startPlayback(fallbackUrl, {
                    notice: '解密失败，播放预览视频',
                  })
                  return
                }
                console.error('video playback failed:', getErrorMessage(err))
                showToast({ message: '视频加载失败', type: 'fail' })
                handleClick?.({ overlayShow: false })
              }

              async function startPlayback(
                url: string,
                options: { notice?: string } = {}
              ) {
                if (!isActive()) return
                const session = ++playbackSession
                clearPlayer()
                handleClick?.({ overlayShow: true, overlayVideo: true, videoNotice: options.notice || '' })

                try {
                  const [wasm, wrapKey] = await Promise.all([
                    wasmP.catch((err) => {
                      console.warn('wasm load failed:', getErrorMessage(err))
                      return null
                    }),
                    getWrapKey(url),
                  ])
                  if (session !== playbackSession || !isActive()) return
                  const container = document.querySelector('.hv-video-container') as HTMLElement | null
                  if (!container) throw new Error('video container not found')

                  const dp = new DPlayer({
                    container,
                    screenshot: true,
                    video: {
                      url,
                      pic: target.src,
                      type: 'customHls',
                      customType: {
                        customHls: (video: HTMLVideoElement) => {
                          const onHlsError = (hls: Hls) => {
                            activeHls = hls
                            hls.on(Hls.Events.ERROR, (_event: any, data: any) => {
                              if (!data?.fatal || session !== playbackSession) return
                              handlePlaybackError(session, data)
                            })
                          }

                          if (wasm && wrapKey) {
                            const DefaultLoader = (Hls as any).DefaultConfig.loader
                            class WasmM3u8Loader {
                              private defaultLoader: any
                              constructor(config: any) {
                                this.defaultLoader = new DefaultLoader(config)
                              }
                              load(context: any, config: any, callbacks: any) {
                                const isPlaylist = (context.type === 'manifest' || context.type === 'level') && context.url?.includes('.m3u8')
                                if (isPlaylist) {
                                  fetch(context.url)
                                    .then(r => {
                                      if (!r.ok) throw new Error(`playlist HTTP ${r.status}`)
                                      return r.text()
                                    })
                                    .then(text => {
                                      const keyMatch = text.match(/URI="([^"]+\.key)"/)
                                      if (keyMatch) {
                                        const keyUrl = new URL(keyMatch[1], context.url).href
                                        return fetch(keyUrl)
                                          .then(r => {
                                            if (!r.ok) throw new Error(`key HTTP ${r.status}`)
                                            return r.arrayBuffer()
                                          })
                                          .then(keyBuf => {
                                            const decrypted = decryptWasmKey(wasm!, wrapKey!, keyBuf)
                                            const bytes = new Uint8Array(decrypted)
                                            let binary = ''
                                            bytes.forEach(b => binary += String.fromCharCode(b))
                                            const b64 = btoa(binary)
                                            const newText = text.replace(/URI="[^"]+\.key"/, `URI="data:application/octet-stream;base64,${b64}"`)
                                            callbacks.onSuccess(
                                              { url: context.url, data: newText },
                                              { total: newText.length, loaded: newText.length, aborted: false, retry: 0, chunkCount: 0, bwEstimate: 0, loading: {} as any, parsing: {} as any, buffering: {} as any },
                                              context,
                                              null
                                            )
                                          })
                                          .catch(err => {
                                            if (session === playbackSession) handlePlaybackError(session, err)
                                          })
                                      }
                                      return this.defaultLoader.load(context, config, callbacks)
                                    })
                                    .catch(err => {
                                      if (session === playbackSession) handlePlaybackError(session, err)
                                    })
                                  return
                                }
                                this.defaultLoader.load(context, config, callbacks)
                              }
                              abort() { this.defaultLoader.abort() }
                              destroy() { this.defaultLoader.destroy() }
                              get stats() { return this.defaultLoader.stats }
                            }
                            const hls = new Hls({ loader: WasmM3u8Loader as any })
                            onHlsError(hls)
                            hls.loadSource(video.src)
                            hls.attachMedia(video)
                          } else {
                            const hls = new Hls()
                            onHlsError(hls)
                            if (keyPath) {
                              hls.on(Hls.Events.MANIFEST_PARSED, (_event, manifestData) => {
                                const fragments = manifestData.levels[0]?.details?.fragments
                                if (!fragments?.length) return
                                const f0 = fragments[0] as any
                                const keyUri = keyPath + (f0.levelkey?.reluri || f0.levelkeys?.['identity']?.uri || '')
                                for (const frag of fragments) {
                                  const f = frag as any
                                  if (f.levelkey) {
                                    f.levelkey.reluri = keyUri
                                  } else if (f.levelkeys?.['identity']) {
                                    f.levelkeys['identity'].uri = keyUri
                                  }
                                  if (f.relurl && !f.relurl.startsWith('http')) {
                                    f.relurl = keyPath + f.relurl
                                  }
                                }
                              })
                            }
                            hls.loadSource(video.src)
                            hls.attachMedia(video)
                          }
                          video.play().catch((err) => {
                            if (err?.message?.includes('interrupted by')) return
                            if (!isActive()) return
                            console.warn('video play failed:', getErrorMessage(err))
                            showToast('视频播放失败')
                          })
                        },
                      },
                    },
                  })
                  player = dp
                  if (session !== playbackSession || !isActive()) {
                    clearPlayer()
                    return
                  }
                  handleClick?.({ overlayShow: true, overlayVideo: true, dplayer: dp })
                } catch (err) {
                  handlePlaybackError(session, err)
                }
              }

              loadVideoSrc(String(atta.id), String(topicId), 'normal1')
                .catch((err: any) => {
                  console.warn('load video src failed, fallback to attachment preview:', getErrorMessage(err))
                  return null
                })
                .then(async (data: any) => {
                  if (!isActive()) return
                  const apiUrl = String(data?.remoteUrl || '')
                  const attachmentUrl = String(atta.remoteUrl || '')
                  const rawUrl = apiUrl || attachmentUrl
                  if (!rawUrl) throw new Error('video remoteUrl is empty')
                  fallbackUrl = rawUrl
                  let playUrl = rawUrl
                  let playbackOptions: { notice?: string } = {}

                  if (!apiUrl) {
                    fallbackUsed = true
                    playbackOptions = { notice: '解密失败，播放预览视频' }
                  } else if (sale && sale.buyIndex <= 0) {
                    try {
                      let resolved: string | null = await unlockVideoUrl(atta.id, topicId)
                      if (!isActive()) return
                      if (!resolved) {
                        resolved = await resolveRealUrl(rawUrl)
                        if (!isActive()) return
                      }
                      if (resolved && resolved !== rawUrl) {
                        const checkResp = await fetch(resolved)
                        const checkText = await checkResp.text()
                        if (!isActive()) return
                        if (!checkResp.ok || !checkText.includes('#EXTM3U')) {
                          throw new Error(`resolved video unavailable: HTTP ${checkResp.status}`)
                        }
                        playUrl = resolved
                      } else {
                        fallbackUsed = true
                        playbackOptions = { notice: '解密失败，播放预览视频' }
                      }
                    } catch (err) {
                      if (!isActive()) return
                      console.warn('resolve video url failed, fallback to preview:', getErrorMessage(err))
                      fallbackUsed = true
                      playbackOptions = { notice: '解密失败，播放预览视频' }
                    }
                  }
                  await startPlayback(playUrl, playbackOptions)
                })
                .catch((err: any) => {
                  if (!isActive()) return
                  console.error('load video error:', getErrorMessage(err))
                  showToast({ message: '视频加载失败', type: 'fail' })
                  handleClick?.({ overlayShow: false })
                })
            })
            imageLoader.observe(img, atta.coverUrl)
          }
        }
      })

      el.querySelectorAll<HTMLAudioElement>('audio').forEach(audio => {
        const atta = attas.get(Number(audio.dataset['id']))
        if (!atta || atta.category !== 'audio' || !atta.remoteUrl) return
        const source = audio.querySelector<HTMLSourceElement>('source')
        if (source) {
          source.src = atta.remoteUrl
        } else {
          audio.src = atta.remoteUrl
        }
      })

    })().catch((err) => {
      console.error('[v-content] render error:', getErrorMessage(err))
    })
  },
  unmounted(el: HTMLDivElement) {
    el.querySelectorAll<HTMLImageElement>('img:not([data-emoji])').forEach(img => {
      imageLoader.unobserve(img)
    })
  },
}

export default {
  install(app: App) {
    app.directive('content', vContent)
  },
}
