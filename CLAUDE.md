# 港硕升学助手前端 — 开发记录

## 项目结构

```
src/
  api/
    http.js          # 主后端 Axios 实例（VITE_API_URL）
    session.js       # 声网会话 Axios 实例（同 VITE_API_URL）
  composables/
    useAgora.js      # 声网 RTC 封装（join/leave/波形/麦克风控制）
  views/
    InterviewView.vue  # 面试页（SSE 字幕、麦克风控制）
```

## 部署方式

本地 build → rsync 上传 → SSH 复制到 Caddy 根目录：

```bash
npm run build
rsync -avz --delete dist/ ubuntu@106.55.187.187:/home/ubuntu/interview-front-dist/
ssh ubuntu@106.55.187.187 "sudo cp -r /home/ubuntu/interview-front-dist/. /srv/frontend/"
```

- Caddy 配置文件：`/etc/caddy/Caddyfile`
- 前端根目录：`/srv/frontend`
- 访问地址：`https://edu.pijiaai.com?userId=xxx`
- `/session*` 等 API 路径由 Caddy 反代到 `app:8000`（后端容器）

---

## 「教授说话时禁止学生打断」功能

### 功能描述

面试过程中，AI 面试官（教授）通过 TTS 播放语音时，自动关闭学生麦克风，防止打断；教授说完后自动恢复。

### 最终实现方案

**关麦触发**：后端通过 SSE（`/session/transcript-stream`）推送 `{"role": "mic", "text": "off"}` 消息，前端收到后立即调用 `localTrack.setEnabled(false)`。

**开麦触发**：声网 `volume-indicator` 事件检测 Agent RTC 音量，确认 Agent 开口后（`level > 5`）再等音量归零时恢复麦克风。

**兜底**：`disableMic()` 调用时启动 30 秒定时器，防止异常情况下麦克风永久关闭。

### 核心代码（useAgora.js）

```javascript
// 关麦（由 InterviewView.vue SSE 处理器调用）
function disableMic() {
  _micDisabledByAgent = true
  _agentHasSpoken     = false
  localTrack?.setEnabled(false)
  clearTimeout(_micRestoreTimer)
  _micRestoreTimer = setTimeout(enableMic, 30000)
}

// 开麦（由 volume-indicator 回调触发）
function enableMic() {
  if (!_micDisabledByAgent) return
  clearTimeout(_micRestoreTimer)
  _micDisabledByAgent = false
  _agentHasSpoken     = false
  localTrack?.setEnabled(true)
}

// volume-indicator：等 Agent 真正开口后，再等音量归零才开麦
function _onVolumeIndicator(volumes) {
  if (!_micDisabledByAgent || _agentRtcUid === null) return
  const agentLevel = volumes.find(v => v.uid === _agentRtcUid)?.level ?? 0
  if (agentLevel > 5) _agentHasSpoken = true
  if (_agentHasSpoken && agentLevel === 0) enableMic()
}
```

### Agent RTC UID

Agent 加入 RTC 频道的 UID 由后端 `/session/start` 返回的 `agent_rtc_uid` 字段提供（字符串，需转为数字）。`InterviewView.vue` 在收到响应后调用 `setAgentRtcUid(startRes.data.agent_rtc_uid)`。

---

## 踩坑记录

### 1. SSE `mic=off` 与 `role=ai` 同批到达导致立即重新开麦

**现象**：麦克风关闭后瞬间又打开，肉眼观察不到关麦效果。

**原因**：后端在同一批 SSE 推送中先发 `mic=off` 再发 `role=ai`（字幕），前端对 `role=ai` 也调用了 `enableMic()`，两条消息在同一毫秒内处理，关了又开。

**解决**：`role=ai` 不触发 `enableMic()`，开麦仅由 `volume-indicator` 负责。

### 2. volume-indicator 看似无效

**现象**：调试时某次测试 Agent uid=1 的 level 始终为 0，误以为 volume-indicator 无法检测 TTS 音量。

**原因**：该次测试恰好是在 Agent 停止说话后才看的日志，TTS 播放期间 level 实际可达 56–84。

**结论**：volume-indicator 对 Agent TTS 完全有效，uid=1 即为 Agent RTC UID（与后端 `agent_rtc_uid` 一致）。

### 3. `_agentHasSpoken` 门控防止提前开麦

**背景**：`disableMic()` 调用时 Agent 可能尚未开口，此时 volume-indicator 报告 `agentLevel === 0`。若直接在 level=0 时开麦，会在 Agent 说话前就重新打开。

**解决**：引入 `_agentHasSpoken` 标志，必须先检测到 `agentLevel > 5` 才允许后续 level=0 触发开麦。

### 4. `user-unpublished` 触发 `_restoreMic()` 导致提前开麦

**现象**：加入 `user-unpublished → enableMic()` 后，麦克风反而无法关闭。

**原因**：Agent 在某些时机会短暂 unpublish 音轨再 republish（TTS 切换轮次），触发 `user-unpublished`，把刚关闭的麦克风立即恢复。

**解决**：`user-unpublished` 不触发开麦，仅更新 UI 状态。

### 5. `setEnabled` vs `setMuted` 的区别

- `setMuted(true)`：继续采集，但发送静音帧（对方仍收到音频流，内容为静音）
- `setEnabled(false)`：暂停采集，停止推流（对方收不到任何音频数据）

本功能使用 `setEnabled`，可真正阻断学生声音传输给 Agent。
