import { ref } from 'vue'
import AgoraRTC from 'agora-rtc-sdk-ng'

export function useAgora() {
  const state      = ref('idle')  // 'ai' | 'user' | 'idle'
  const waveLevel  = ref(0)
  const transcript = ref([])

  let client             = null
  let localTrack         = null
  let analyser           = null
  let rafId              = null
  let _agentLeftCallback = null
  let _agentRtcUid       = null
  let _micDisabledByAgent = false
  let _agentHasSpoken     = false
  let _micRestoreTimer    = null

  function setAgentRtcUid(uid) { _agentRtcUid = Number(uid) }

  function enableMic() {
    if (!_micDisabledByAgent) return
    clearTimeout(_micRestoreTimer)
    _micRestoreTimer    = null
    _micDisabledByAgent = false
    _agentHasSpoken     = false
    localTrack?.setEnabled(true)
  }

  function disableMic() {
    _micDisabledByAgent = true
    _agentHasSpoken     = false
    localTrack?.setEnabled(false)
    clearTimeout(_micRestoreTimer)
    _micRestoreTimer = setTimeout(enableMic, 30000)
  }


  function _onVolumeIndicator(volumes) {
    if (!_micDisabledByAgent || _agentRtcUid === null) return
    const agentLevel = volumes.find(v => v.uid === _agentRtcUid)?.level ?? 0
    if (agentLevel > 5) _agentHasSpoken = true
    if (_agentHasSpoken && agentLevel === 0) enableMic()
  }

  async function join({ appId, channel, token, uid }) {
    client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' })

    client.on('user-published', async (remoteUser, mediaType) => {
      await client.subscribe(remoteUser, mediaType)
      if (mediaType === 'audio') {
        remoteUser.audioTrack.play()
        state.value = 'ai'
        _analyseTrack(remoteUser.audioTrack)
      }
    })
    client.on('user-unpublished', () => { state.value = 'idle'; waveLevel.value = 0 })
    client.on('user-left', () => {
      state.value = 'idle'
      waveLevel.value = 0
      _agentLeftCallback?.()
    })
    client.on('volume-indicator', _onVolumeIndicator)
    await client.join(appId, channel, token, uid)
    client.enableAudioVolumeIndicator()
    localTrack = await AgoraRTC.createMicrophoneAudioTrack()
    await client.publish(localTrack)
    state.value = 'user'
    _analyseLocalTrack(localTrack)
  }

  async function leave() {
    cancelAnimationFrame(rafId)
    clearTimeout(_micRestoreTimer)
    _micDisabledByAgent = false
    _agentHasSpoken     = false
    client?.off('volume-indicator', _onVolumeIndicator)
    localTrack?.close()
    await client?.leave()
    client          = null
    state.value     = 'idle'
    waveLevel.value = 0
    transcript.value = []
  }

  function _analyseTrack(track) {
    cancelAnimationFrame(rafId)
    const ctx = new AudioContext()
    ctx.resume()
    analyser  = ctx.createAnalyser()
    analyser.fftSize = 256
    const src  = ctx.createMediaStreamSource(new MediaStream([track.getMediaStreamTrack()]))
    src.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)
    function tick() {
      analyser.getByteFrequencyData(data)
      waveLevel.value = Math.min(data.reduce((a, b) => a + b, 0) / data.length / 80, 1)
      rafId = requestAnimationFrame(tick)
    }
    tick()
  }

  function _analyseLocalTrack(track) {
    setInterval(() => {
      if (state.value === 'user') {
        waveLevel.value = Math.min((track.getVolumeLevel() || 0) * 2, 1)
      }
    }, 100)
  }

  function setMuted(isMuted)     { localTrack?.setMuted(isMuted) }
  function onAgentLeft(callback) { _agentLeftCallback = callback }

  return { state, waveLevel, transcript, join, leave, setMuted, disableMic, enableMic, setAgentRtcUid, onAgentLeft }
}
