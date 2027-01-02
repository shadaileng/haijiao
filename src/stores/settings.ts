import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const DEFAULT_BASE = 'https://haijiao.com'
const DEFAULT_FREE_TOPIC_ID = 376995

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const apiBase = ref(DEFAULT_BASE)
    const freeTopicId = ref(DEFAULT_FREE_TOPIC_ID)
    const uid = ref('')
    const token = ref('')
    const p2pEnabled = ref(false)
    const deviceNickname = ref('')
    const maxOfflineDevices = ref(10)
    const rememberLogin = ref(false)
    const savedUsername = ref('')
    const savedPassword = ref('')

    const isLoggedIn = computed(() => !!uid.value && !!token.value)

    const getConfig = () => ({
      apiBase: apiBase.value,
      freeTopicId: freeTopicId.value,
      uid: uid.value,
      token: token.value,
      p2pEnabled: p2pEnabled.value,
      deviceNickname: deviceNickname.value,
      maxOfflineDevices: maxOfflineDevices.value,
    })

    const setConfig = (config: Partial<{ apiBase: string; freeTopicId: number; uid: string; token: string; p2pEnabled: boolean; deviceNickname: string; maxOfflineDevices: number }>) => {
      if (config.apiBase) apiBase.value = config.apiBase
      if (config.freeTopicId !== undefined && config.freeTopicId > 0) freeTopicId.value = config.freeTopicId
      if (config.uid !== undefined) uid.value = config.uid
      if (config.token !== undefined) token.value = config.token
      if (config.p2pEnabled !== undefined) p2pEnabled.value = config.p2pEnabled
      if (config.deviceNickname !== undefined) deviceNickname.value = config.deviceNickname
      if (config.maxOfflineDevices !== undefined) maxOfflineDevices.value = config.maxOfflineDevices
    }

    const setApiBase = (base: string) => {
      apiBase.value = base || DEFAULT_BASE
    }

    const setFreeTopicId = (id: number) => {
      freeTopicId.value = Number.isInteger(id) && id > 0 ? id : DEFAULT_FREE_TOPIC_ID
    }

    const setCredentials = (newUid: string, newToken: string) => {
      uid.value = newUid
      token.value = newToken
    }

    const setP2PEnabled = (enabled: boolean) => {
      p2pEnabled.value = enabled
    }

    const setDeviceNickname = (nickname: string) => {
      deviceNickname.value = nickname
    }

    const setMaxOfflineDevices = (max: number) => {
      maxOfflineDevices.value = max
    }

    const saveRememberedLogin = (name: string, pwd: string) => {
      rememberLogin.value = true
      savedUsername.value = name
      savedPassword.value = pwd
    }

    const clearRememberedLogin = () => {
      rememberLogin.value = false
      savedUsername.value = ''
      savedPassword.value = ''
    }

    const logout = () => {
      uid.value = ''
      token.value = ''
    }

    return {
      apiBase,
      freeTopicId,
      uid,
      token,
      p2pEnabled,
      deviceNickname,
      maxOfflineDevices,
      rememberLogin,
      savedUsername,
      savedPassword,
      isLoggedIn,
      getConfig,
      setConfig,
      setApiBase,
      setFreeTopicId,
      setCredentials,
      setP2PEnabled,
      setDeviceNickname,
      setMaxOfflineDevices,
      saveRememberedLogin,
      clearRememberedLogin,
      logout,
    }
  },
  {
    persist: true,
  }
)
