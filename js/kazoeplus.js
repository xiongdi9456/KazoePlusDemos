/*! KazoePlus JS SDK 1.0.0 */
(function () {
"use strict";
const VERSION = "1.0.0"

const MAX_BATCH_EVENTS = 100
const MAX_BATCH_BYTES = 1 << 20
const MAX_EVENT_BYTES = 64 << 10
const MAX_QUEUE = 10000
const MAX_AGE = 7 * 24 * 3600 * 1000
const BACKOFF_MIN = 15 * 1000
const BACKOFF_MAX = 10 * 60 * 1000
const AUTH_PAUSE = 3600 * 1000 // 401 之后暂停多久
const DEFAULT_RETRY_AFTER = 60 * 1000 // 429 没带 Retry-After 时
const MAX_WAIT = 3600 * 1000 // 401、429 的等待最长多久（Retry-After 再大也按这个算）
const DEFAULT_FLUSH_INTERVAL = 15 * 1000
const DEFAULT_BULK_SIZE = 30
const MIN_FLUSH_INTERVAL = 1000
const MAX_TIMER = 2 ** 31 - 1 // 浏览器定时器的上限，超过会被当成 0、立即触发
const MAX_PAUSE = 7 * 24 * 3600 * 1000
const HEARTBEAT = 10 * 1000 // 标签页心跳间隔
const TAB_STALE = 5 * 60 * 1000
const SAVE_DELAY = 1000 // 队列写存储最多每秒一次：积压时每次都要序列化整个队列
const MAX_STORE_CHARS = 1 << 20 // 存储里的队列最多这么多字符，超出时只存最新的，免得挤占页面自己的 localStorage 配额
const REQUEST_TIMEOUT = 30 * 1000
const BEACON_MAX_BYTES = 60 * 1024 // 浏览器给 sendBeacon 的上限一般是 64 KB，留点余量

const EVENT_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,49}$/
const PROP_NAME_RE = /^#?[A-Za-z][A-Za-z0-9_]{0,49}$/
const NAME_RULE = "要以字母开头，只含字母、数字、下划线，最长 50 个字符"

const encoder = new TextEncoder()
const byteLength = (s        ) => encoder.encode(s).length

function pad(n        , width        )         {
  return String(n).padStart(width, "0")
}

function _formatTime(ms        , zoneOffsetHours        )         {
  const d = new Date(ms + Math.round(zoneOffsetHours * 3600000))
  return (
    `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)} ` +
    `${pad(d.getUTCHours(), 2)}:${pad(d.getUTCMinutes(), 2)}:${pad(d.getUTCSeconds(), 2)}.${pad(d.getUTCMilliseconds(), 3)}`
  )
}

function isPlainObject(v         )                               {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

function _parseUA(ua        )                                                                                 {
  const out                                                                                 = {}
  let m
  if ((m = ua.match(/Windows NT ([\d.]+)/))) {
    out.os = "Windows"
    out.osVersion = m[1]
  } else if ((m = ua.match(/(?:iPhone|iPad|iPod).*? OS ([\d_]+)/))) {
    out.os = "iOS"
    out.osVersion = m[1].replace(/_/g, ".")
  } else if ((m = ua.match(/Android ([\d.]+)/))) {
    out.os = "Android"
    out.osVersion = m[1]
  } else if ((m = ua.match(/Mac OS X ([\d_.]+)/))) {
    out.os = "macOS"
    out.osVersion = m[1].replace(/_/g, ".")
  } else if (/Linux/.test(ua)) {
    out.os = "Linux"
  }
  if ((m = ua.match(/Edg\/([\d.]+)/))) {
    out.browser = "Edge"
    out.browserVersion = m[1]
  } else if ((m = ua.match(/Firefox\/([\d.]+)/))) {
    out.browser = "Firefox"
    out.browserVersion = m[1]
  } else if ((m = ua.match(/Chrome\/([\d.]+)/))) {
    out.browser = "Chrome"
    out.browserVersion = m[1]
  } else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) {
    out.browser = "Safari"
    out.browserVersion = m[1]
  }
  return out
}

function _presetProperties(env     , cfg        )                          {
  const p = env.page()
  const ua = _parseUA(p.userAgent || "")
  const out                          = {
    "#lib": "JS",
    "#lib_version": VERSION,
    "#zone_offset": env.zoneOffsetHours(),
    "#screen_width": p.screenWidth,
    "#screen_height": p.screenHeight,
    "#system_language": p.language,
    "#url": p.url,
    "#referrer": p.referrer,
    "#title": p.title,
  }
  if (ua.os) out["#os"] = ua.os
  if (ua.osVersion) out["#os_version"] = ua.osVersion
  if (ua.browser) out["#browser"] = ua.browser
  if (ua.browserVersion) out["#browser_version"] = ua.browserVersion
  if (cfg.appVersion) out["#app_version"] = cfg.appVersion
  return out
}

function createKazoePlus(env     )            {
  let cfg                = null
  let distinctId = ""
  let accountId = ""
  let superProps                          = {}
  let offset = 0 // 服务器时间减本地时间，毫秒
  let pauseUntil = 0
  let consent = "" // "in" 同意、"out" 拒绝、"" 没表态（设计 §8.6）
  let enabled = true
  let shownAt                = null // 页面这一次变成可见的时间，算 kp_page_hide 的停留时长；null 表示现在不可见
  let leaveTracked = false // 这一次离开（隐藏）已经记过 kp_page_hide；回到前台后清掉
  let lifecycleBound = false

  let tabId = ""
  let items         = []
  let storageOK = true // false 表示存储写不进去，只用内存
  let saveTimer          = null

  let sending                       = null
  let pageviewPending = false
  let nextSendAt = 0
  let backoff = 0
  let batchLimit = MAX_BATCH_EVENTS
  let waitReason                                   = "" // nextSendAt 是因为什么定的
  let retryTimer          = null
  let flushTimer          = null
  let hbTimer          = null
  let warnedNoInit = false

  const log = (...args           ) => {
    if (cfg?.enableLog) env.log("[KazoePlus]", ...args)
  }
  const key = (name        ) => `kp_${cfg?.appId}_${name}`
  const load = (name        )                => {
    try {
      return env.storage ? env.storage.getItem(key(name)) : null
    } catch {
      return null
    }
  }
  const save = (name        , value               ) => {
    try {
      if (!env.storage) return
      if (value === null) env.storage.removeItem(key(name))
      else env.storage.setItem(key(name), value)
    } catch {}
  }
  const now = () => env.now()
  const serverNow = () => now() + offset
  const paused = () => pauseUntil > now()
  const refreshConsent = () => {
    const c = load("consent")
    if (c === "in" || c === "out") consent = c
  }
  const mayUpload = () => {
    refreshConsent()
    return !!cfg && consent !== "out" && (!cfg.requireConsent || consent === "in")
  }
  const collecting = () => !!cfg && enabled && !paused() && mayUpload()

  const notReady = (name        )          => {
    if (cfg) return false
    if (!warnedNoInit) {
      warnedNoInit = true
      try {
        env.log(`[KazoePlus] 还没有 init（或者 init 没成功），${name} 被忽略。请先调用 init`)
      } catch {}
    }
    return true
  }

  function serialize(list        )         {
    const json = JSON.stringify(list)
    if (json.length <= MAX_STORE_CHARS) return json
    let total = 2
    let i = list.length
    while (i > 0) {
      const n = JSON.stringify(list[i - 1]).length + 1
      if (total + n > MAX_STORE_CHARS) break
      total += n
      i--
    }
    return JSON.stringify(list.slice(i))
  }

  function persist() {
    if (saveTimer !== null) {
      env.clearTimeout(saveTimer)
      saveTimer = null
    }
    if (!env.storage || !storageOK || cfg?.debug) return
    let keep = items.length // 这次存进存储的条数（最新的 keep 条）
    for (;;) {
      try {
        if (items.length === 0) env.storage.removeItem(key(`q_${tabId}`))
        else env.storage.setItem(key(`q_${tabId}`), serialize(items.slice(items.length - keep)))
        return
      } catch {
        if (keep === 0) {
          storageOK = false
          log("本地存储不能用，缓存只放在内存里")
          return
        }
        keep = Math.floor(keep / 2)
        log(`本地存储写满，只存最新的 ${keep} 条（没存的还在内存里，页面开着时照样发）`)
      }
    }
  }

  function scheduleSave() {
    if (saveTimer === null) saveTimer = env.setTimeout(persist, SAVE_DELAY)
  }

  function validItems(x         )         {
    const out         = []
    if (!Array.isArray(x)) return out
    for (const i of x) {
      if (i && typeof i.e === "string") out.push({ e: i.e, t: typeof i.t === "number" && isFinite(i.t) ? i.t : now() })
    }
    return out
  }

  function trimExpired() {
    const cutoff = now() - MAX_AGE
    if (items.length > 0 && items[0].t < cutoff) items = items.filter((i) => i.t >= cutoff)
  }

  function enqueue(json        ) {
    if (byteLength(json) > MAX_EVENT_BYTES) {
      log("单条事件超过 64 KiB，已丢弃")
      return
    }
    items.push({ e: json, t: now() })
    trimExpired()
    if (items.length > MAX_QUEUE) items.splice(0, items.length - MAX_QUEUE)
    scheduleSave()
    if (cfg && (cfg.debug || items.length >= (cfg.flushBulkSize ?? DEFAULT_BULK_SIZE))) void api.flush()
  }

  function heartbeat() {
    save(`hb_${tabId}`, String(now()))
  }

  function keysWithPrefix(name        )           {
    const st = env.storage
    const prefix = key(name)
    const out           = []
    if (!st) return out
    for (let i = 0; i < st.length; i++) {
      const k = st.key(i)
      if (k && k.startsWith(prefix)) out.push(k.slice(prefix.length))
    }
    return out
  }

  function adoptStale() {
    const st = env.storage
    if (!st || !cfg || cfg.debug) return
    let others
    try {
      others = keysWithPrefix("q_").filter((t) => t !== tabId)
    } catch {
      return
    }
    try {
      const queues = new Set(others)
      for (const t of keysWithPrefix("hb_")) {
        if (t !== tabId && !queues.has(t) && now() - (Number(load(`hb_${t}`)) || 0) > TAB_STALE) save(`hb_${t}`, null)
      }
    } catch {}
    const adopted           = []
    for (const other of others) {
      const hb = Number(load(`hb_${other}`)) || 0
      if (now() - hb <= TAB_STALE) continue
      try {
        items = items.concat(validItems(JSON.parse(load(`q_${other}`) || "[]")))
      } catch {}
      adopted.push(other)
    }
    if (adopted.length === 0) return
    items.sort((a, b) => a.t - b.t)
    if (items.length > MAX_QUEUE) items.splice(0, items.length - MAX_QUEUE)
    persist()
    if (!storageOK) return // 自己的没写进去，对方的留着，以后再接（最多重复，不丢）
    for (const other of adopted) {
      save(`q_${other}`, null)
      save(`hb_${other}`, null)
    }
  }

  function endpoint()         {
    return `${(cfg          ).serverUrl.replace(/\/+$/, "")}/v1/track`
  }

  async function post(events          )                      {
    const c = cfg
    const json = `[${events.join(",")}]`
    const headers                         = {
      "Content-Type": "application/json",
      "X-App-Id": c.appId,
      "X-Client-Key": c.clientKey,
      "X-SDK": `kazoeplus-js/${VERSION}`,
    }
    if (c.debug) headers["X-Debug"] = "1"
    let body                      = json
    if (env.compress) {
      try {
        body = await env.compress(json)
        headers["Content-Encoding"] = "gzip"
      } catch {
        body = json
      }
    }
    if (!mayUpload()) return { status: -1, headers: null, body: "" }
    let timer          = null
    const ctrl = typeof AbortController === "function" ? new AbortController() : null
    try {
      const timeout = new Promise       ((_, reject) => {
        timer = env.setTimeout(() => {
          ctrl?.abort()
          reject(new Error("timeout"))
        }, REQUEST_TIMEOUT)
      })
      const work = (async ()                      => {
        const size = typeof body === "string" ? byteLength(body) : body.byteLength
        const keepalive = env.visible?.() === false && size <= BEACON_MAX_BYTES
        const res = await env.fetch(endpoint(), { method: "POST", headers, body: body            , keepalive, signal: ctrl?.signal })
        const text = await res.text().catch(() => "")
        return { status: res.status, headers: res.headers, body: text }
      })()
      work.catch(() => {}) // 超时之后它才失败的话，没人等它了
      return await Promise.race([work, timeout])
    } catch (e) {
      log("上报失败，稍后重试", e)
      return { status: 0, headers: null, body: "" }
    } finally {
      if (timer !== null) env.clearTimeout(timer)
    }
  }

  function applyServerHeaders(h                ) {
    if (!h) return
    const serverTime = Number(h.get("X-Server-Time"))
    if (serverTime > 0) {
      offset = serverTime - now()
      save("offset", String(offset))
    }
    const pause = Number(h.get("X-Collect-Pause"))
    if (pause > 0) {
      pauseUntil = now() + Math.min(pause * 1000, MAX_PAUSE)
      save("pause", String(pauseUntil))
      log(`服务端要求暂停 ${pause} 秒`)
    }
  }

  function scheduleRetry(delay        ) {
    if (retryTimer !== null) env.clearTimeout(retryTimer)
    retryTimer = env.setTimeout(() => {
      retryTimer = null
      void api.flush()
    }, delay)
  }

  function setWait(reason                 , ms        ) {
    nextSendAt = now() + ms
    waitReason = reason
    save("wait", String(nextSendAt))
    scheduleRetry(ms)
  }

  function syncWait() {
    const w = Number(load("wait")) || 0
    if (w <= nextSendAt || w <= now()) return
    nextSendAt = Math.min(w, now() + MAX_WAIT) // 设备时钟被往回拨过的话，不会等得没完没了
    waitReason = "rate"
    scheduleRetry(nextSendAt - now())
  }

  function takeBatch()         {
    const batch         = []
    let bytes = 2
    const limit = cfg?.debug ? 1 : batchLimit // 调试模式每条单独发，方便看每条的结果
    for (const it of items) {
      if (batch.length >= limit) break
      const n = byteLength(it.e) + 1
      if (batch.length > 0 && bytes + n > MAX_BATCH_BYTES) break
      batch.push(it)
      bytes += n
    }
    return batch
  }

  function removeItems(batch        ) {
    const set = new Set(batch)
    items = items.filter((i) => !set.has(i))
  }

  function retryNow() {
    if (waitReason === "backoff") {
      nextSendAt = 0
      waitReason = ""
    }
    void api.flush()
  }

  async function doFlush() {
    if (!mayUpload()) {
      if (consent === "out" && items.length > 0) {
        items = []
        persist()
      }
      return
    }
    syncWait()
    if (paused() || now() < nextSendAt) return
    heartbeat()
    if (env.withLock) {
      try {
        await env.withLock(key("adopt"), adoptStale)
      } catch {}
    } else adoptStale()
    trimExpired()
    for (;;) {
      if (paused()) break
      const batch = takeBatch()
      if (batch.length === 0) break
      const res = await post(batch.map((i) => i.e))
      const st = res.status
      if (st === -1) {
        if (consent === "out") items = []
        break
      }
      applyServerHeaders(res.headers)
      if (st === 401) {
        log("接入码不对（401），1 小时后再试")
        setWait("auth", AUTH_PAUSE)
        break
      }
      if (st === 429) {
        const ra = Number(res.headers?.get("Retry-After"))
        const wait = Math.min(ra > 0 ? ra * 1000 : DEFAULT_RETRY_AFTER, MAX_WAIT)
        log(`被限流（429），${Math.round(wait / 1000)} 秒后再试`)
        setWait("rate", wait)
        break
      }
      if (st === 413 && batch.length > 1) {
        batchLimit = Math.ceil(batch.length / 2)
        continue
      }
      if (st !== 200 && st !== 400 && st !== 413) {
        if (st !== 0) log(`上报失败（${st}），稍后重试`)
        backoff = backoff ? Math.min(backoff * 2, BACKOFF_MAX) : BACKOFF_MIN
        nextSendAt = now() + backoff
        waitReason = "backoff"
        scheduleRetry(backoff)
        break
      }
      waitReason = ""
      if (st !== 200) log(`上报被拒（${st}），这批已丢弃`, res.body)
      else if (cfg?.debug) logDebugResults(batch, res.body)
      removeItems(batch)
      backoff = 0
      batchLimit = MAX_BATCH_EVENTS
    }
    persist()
  }

  function logDebugResults(batch        , body        ) {
    try {
      const results = (JSON.parse(body).debug || [])
      for (const r of results) {
        let name = ""
        try {
          name = JSON.parse(batch[r.index].e)["#event_name"]
        } catch {}
        if (r.result === "ok") log(`调试：${name} → ok`)
        else log(`调试（有问题）：${name} → ${r.result}${r.detail ? ` ${r.detail}` : ""}`)
      }
    } catch {}
  }

  function sendBeaconNow() {
    if (cfg && !cfg.debug) syncWait()
    if (!cfg || cfg.debug || !env.sendBeacon || paused() || now() < nextSendAt || items.length === 0) return
    if (!mayUpload()) return
    const batch         = []
    let bytes = 2
    for (const it of items) {
      const n = byteLength(it.e) + 1
      if (batch.length >= MAX_BATCH_EVENTS || (batch.length > 0 && bytes + n > BEACON_MAX_BYTES)) break
      batch.push(it)
      bytes += n
    }
    const q = `app_id=${encodeURIComponent(cfg.appId)}&key=${encodeURIComponent(cfg.clientKey)}&sdk=${encodeURIComponent(`kazoeplus-js/${VERSION}`)}`
    let ok = false
    try {
      ok = env.sendBeacon(`${endpoint()}?${q}`, `[${batch.map((i) => i.e).join(",")}]`)
    } catch {}
    if (ok) removeItems(batch)
  }

  function emitPageview() {
    if (!pageviewPending) return
    pageviewPending = false
    api.track("kp_pageview")
  }

  function onHide(closing         ) {
    if (!cfg) return
    emitPageview()
    if (!leaveTracked) {
      leaveTracked = true
      if (collecting() && cfg.autoTrack?.pageHide !== false) {
        api.track("kp_page_hide", { "#duration": shownAt === null ? 0 : Math.round(now() - shownAt) / 1000 })
      }
      shownAt = null
    }
    if (closing) sendBeaconNow()
    else void api.flush()
    persist()
  }

  function startTimers() {
    const interval = Math.min(Math.max(cfg?.flushInterval ?? DEFAULT_FLUSH_INTERVAL, MIN_FLUSH_INTERVAL), MAX_TIMER)
    const tick = () => {
      flushTimer = env.setTimeout(tick, interval)
      void api.flush()
    }
    flushTimer = env.setTimeout(tick, interval)
    const beat = () => {
      heartbeat()
      hbTimer = env.setTimeout(beat, HEARTBEAT)
    }
    beat()
  }

  function buildEvent(name        , props                         )                          {
    const ev                          = {
      "#type": "track",
      "#event_name": name,
      "#time": _formatTime(serverNow(), env.zoneOffsetHours()),
      "#uuid": env.randomUUID(),
      "#distinct_id": distinctId,
    }
    if (accountId) ev["#account_id"] = accountId
    ev.properties = { ..._presetProperties(env, cfg          ), ...superProps, ...props }
    return ev
  }

  function checkNames(what        , name               , props                         ) {
    if (name !== null && !EVENT_NAME_RE.test(name)) log(`调试（名字不合规）：事件名 ${name}：${NAME_RULE}`)
    const bad = Object.keys(props).filter((k) => !PROP_NAME_RE.test(k))
    if (bad.length > 0) log(`调试（名字不合规）：${what}的属性名 ${bad.join("、")}：${NAME_RULE}，可以用 # 开头`)
  }

  const guard = (name        , fn            ) => {
    try {
      fn()
    } catch (e) {
      log(`${name} 出错`, e)
    }
  }

  const api            = {
    init(config) {
      try {
        if (!config || !config.appId || !config.clientKey || !config.serverUrl) {
          env.log("[KazoePlus] init 需要 appId、clientKey、serverUrl")
          return
        }
        if (cfg) {
          log("已经初始化过，这次 init 被忽略")
          return
        }
        cfg = { ...config }
        const iv = cfg.flushInterval
        if (iv !== undefined && !(typeof iv === "number" && iv > 0)) {
          log(`flushInterval 要是正数（毫秒），改用默认的 ${DEFAULT_FLUSH_INTERVAL}`, iv)
          cfg.flushInterval = undefined
        }
        const bs = cfg.flushBulkSize
        if (bs !== undefined && !(typeof bs === "number" && bs >= 1)) {
          log(`flushBulkSize 要是不小于 1 的数，改用默认的 ${DEFAULT_BULK_SIZE}`, bs)
          cfg.flushBulkSize = undefined
        }
        distinctId = load("distinct") || ""
        if (typeof cfg.distinctId === "string" && cfg.distinctId) {
          distinctId = cfg.distinctId
          save("distinct", distinctId)
        } else if (!distinctId) {
          distinctId = env.randomUUID()
          save("distinct", distinctId)
        }
        accountId = load("account") || ""
        try {
          const sp = JSON.parse(load("super") || "{}")
          superProps = isPlainObject(sp) ? sp : {}
        } catch {
          superProps = {}
        }
        offset = Number(load("offset")) || 0
        pauseUntil = Number(load("pause")) || 0
        nextSendAt = 0
        try {
          const sid = (env.session && env.session.getItem("kp_tab")) || ""
          const hb = sid && sid !== tabId ? Number(load(`hb_${sid}`)) || 0 : 0
          if (sid && (sid === tabId || hb === 0 || now() - hb > TAB_STALE)) tabId = sid
          else {
            tabId = env.randomUUID().slice(0, 8)
            env.session?.setItem("kp_tab", tabId)
          }
        } catch {
          tabId = tabId || env.randomUUID().slice(0, 8)
        }
        items = []
        if (!cfg.debug) {
          try {
            items = validItems(JSON.parse(load(`q_${tabId}`) || "[]")).sort((a, b) => a.t - b.t)
          } catch {}
        }
        consent = load("consent") || ""
        startTimers()
        shownAt = env.visible && !env.visible() ? null : now()
        if (!lifecycleBound) {
          lifecycleBound = true
          env.onHide(onHide)
          env.onShow(() => {
            leaveTracked = false
            shownAt = now()
            heartbeat()
            retryNow()
          })
          env.onOnline(retryNow)
        }
        pageviewPending = cfg.autoTrack?.pageview !== false
        if (pageviewPending) void Promise.resolve().then(emitPageview)
      } catch (e) {
        env.log("[KazoePlus] init 出错", e)
      }
    },
    track(eventName, properties) {
      try {
        if (notReady("track")) return
        emitPageview()
        if (!collecting()) return
        if (typeof eventName !== "string" || eventName === "") {
          log("事件名必须是非空字符串，已丢弃", eventName)
          return
        }
        if (properties !== undefined && !isPlainObject(properties)) log("属性必须是对象，已忽略", properties)
        const props = isPlainObject(properties) ? properties : {}
        if (cfg?.debug) checkNames(`${eventName} `, eventName, props)
        enqueue(JSON.stringify(buildEvent(eventName, props)))
      } catch (e) {
        log("track 出错", e)
      }
    },
    login(id) {
      guard("login", () => {
        if (notReady("login")) return
        if (typeof id !== "string" || id === "") {
          log("login 需要非空字符串", id)
          return
        }
        accountId = id
        save("account", id)
      })
    },
    logout() {
      guard("logout", () => {
        if (notReady("logout")) return
        accountId = ""
        save("account", null)
      })
    },
    setDistinctId(id) {
      guard("setDistinctId", () => {
        if (notReady("setDistinctId")) return
        if (typeof id !== "string" || id === "") {
          log("setDistinctId 需要非空字符串", id)
          return
        }
        distinctId = id
        save("distinct", id)
      })
    },
    getDistinctId() {
      return distinctId
    },
    setSuperProperties(props) {
      guard("setSuperProperties", () => {
        if (notReady("setSuperProperties") || !isPlainObject(props)) return
        const next = { ...superProps, ...props }
        let json
        try {
          json = JSON.stringify(next) // 先试一下：有循环引用、BigInt 的话整次调用作废，不污染已有的公共属性
        } catch (e) {
          log("公共属性里有不能序列化的值，已忽略", e)
          return
        }
        if (cfg?.debug) checkNames("公共属性", null, props)
        superProps = next
        save("super", json)
      })
    },
    unsetSuperProperty(name) {
      guard("unsetSuperProperty", () => {
        if (notReady("unsetSuperProperty")) return
        delete superProps[name]
        save("super", JSON.stringify(superProps))
      })
    },
    clearSuperProperties() {
      guard("clearSuperProperties", () => {
        if (notReady("clearSuperProperties")) return
        superProps = {}
        save("super", null)
      })
    },
    flush() {
      if (notReady("flush")) return Promise.resolve()
      emitPageview()
      if (sending) return sending
      sending = doFlush()
        .catch((e) => log("flush 出错", e))
        .finally(() => {
          sending = null
        })
      return sending
    },
    enableTracking(on) {
      enabled = on !== false
    },
    optOutTracking() {
      guard("optOutTracking", () => {
        if (notReady("optOutTracking")) return
        consent = "out"
        save("consent", "out")
        items = []
        if (saveTimer !== null) {
          env.clearTimeout(saveTimer)
          saveTimer = null
        }
        for (const name of ["q_", "hb_"]) for (const k of keysWithPrefix(name)) save(name + k, null)
        accountId = ""
        save("account", null)
      })
    },
    optInTracking() {
      guard("optInTracking", () => {
        if (notReady("optInTracking")) return
        consent = "in"
        save("consent", "in")
      })
    },
  }
  return api
}

function _uuidFallback()         {
  const g = globalThis
  const b = new Uint8Array(16)
  if (g.crypto && typeof g.crypto.getRandomValues === "function") g.crypto.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function browserEnv(g      = globalThis)      {
  const safe =    (f         )           => {
    try {
      return f() ?? null
    } catch {
      return null
    }
  }
  const storage = safe(() => {
    const s = g.localStorage
    if (!s) return null
    s.setItem("__kp_probe", "1")
    s.removeItem("__kp_probe")
    return s
  })
  const session = safe(() => (g.sessionStorage               ) ?? null)
  const hideFns                                 = []
  const showFns                 = []
  if (g.document && typeof g.addEventListener === "function") {
    let hidden = safe(() => g.document.visibilityState === "hidden") === true
    let hideSent = false
    let closeSent = false
    const fireHide = (closing         ) => {
      if (hideSent && (!closing || closeSent)) return
      hideSent = true
      closeSent = closing
      hidden = true
      hideFns.forEach((f) => f(closing))
    }
    const fireShow = () => {
      if (!hidden) return
      hidden = false
      hideSent = false
      showFns.forEach((f) => f())
    }
    g.document.addEventListener("visibilitychange", () =>
      g.document.visibilityState === "hidden" ? fireHide(false) : fireShow(),
    )
    g.addEventListener("pagehide", () => fireHide(true))
    g.addEventListener("pageshow", () => {
      if (g.document.visibilityState !== "hidden") fireShow()
    })
  }
  const nav = g.navigator
  return {
    storage,
    session,
    fetch: (url, init) => g.fetch(url, init),
    sendBeacon: nav && typeof nav.sendBeacon === "function" && g.document ? (url, body) => nav.sendBeacon(url, body) : null,
    compress:
      typeof g.CompressionStream === "function" && typeof g.Blob === "function"
        ? async (s) =>
            new Uint8Array(
              await new Response(new g.Blob([s]).stream().pipeThrough(new g.CompressionStream("gzip"))).arrayBuffer(),
            )
        : null,
    now: () => Date.now(),
    zoneOffsetHours: () => -new Date().getTimezoneOffset() / 60,
    setTimeout: (fn, ms) => {
      const h = g.setTimeout(fn, ms)
      h?.unref?.() // 在 Node 里不让 SDK 的定时器拖住进程退出；浏览器里没有这个方法
      return h
    },
    clearTimeout: (h) => g.clearTimeout(h),
    randomUUID: () => (g.crypto && typeof g.crypto.randomUUID === "function" ? g.crypto.randomUUID() : _uuidFallback()),
    page: () => ({
      url: safe(() => g.location.href) ?? "",
      referrer: safe(() => g.document.referrer) ?? "",
      title: safe(() => g.document.title) ?? "",
      userAgent: safe(() => nav.userAgent) ?? "",
      language: safe(() => nav.language) ?? "",
      screenWidth: safe(() => g.screen.width) ?? 0,
      screenHeight: safe(() => g.screen.height) ?? 0,
    }),
    visible: () => safe(() => g.document.visibilityState !== "hidden") ?? true,
    withLock:
      nav && nav.locks && typeof nav.locks.request === "function"
        ? async (name, fn) => {
            await nav.locks.request(name, { ifAvailable: true }, (lock         ) => {
              if (lock) fn()
            })
          }
        : undefined,
    onHide: (fn) => hideFns.push(fn),
    onShow: (fn) => showFns.push(fn),
    onOnline: (fn) => {
      if (typeof g.addEventListener === "function") g.addEventListener("online", fn)
    },
    log: (...args) => g.console?.log(...args),
  }
}

var instance = createKazoePlus(browserEnv());
instance.createKazoePlus = createKazoePlus;
instance.browserEnv = browserEnv;
instance.VERSION = VERSION;
globalThis.KazoePlus = instance;
})();
