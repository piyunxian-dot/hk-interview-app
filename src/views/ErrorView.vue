<template>
  <div class="error-page">
    <div class="error-box">
      <div class="error-icon">⚠️</div>
      <h1>无法访问</h1>
      <p>链接缺少必要的用户标识（<code>userId</code>），请通过正确的链接访问本应用。</p>
      <p class="hint">正确格式：<code>https://yourdomain.com/?userId=12345</code></p>
    </div>
  </div>
</template>

<style scoped>
.error-page {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.error-box {
  text-align: center;
  max-width: 480px;
}
.error-icon { font-size: 48px; margin-bottom: 20px; }
h1 { font-size: 24px; font-weight: 600; margin-bottom: 12px; }
p { color: var(--c-text-muted); font-size: 15px; line-height: 1.7; margin-bottom: 10px; }
code {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 13px;
  color: var(--c-accent);
}
.hint { font-size: 13px; }
</style>
