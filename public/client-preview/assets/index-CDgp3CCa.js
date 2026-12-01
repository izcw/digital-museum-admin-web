;(function () {
  const t = document.createElement('link').relList
  if (t && t.supports && t.supports('modulepreload')) return
  for (const r of document.querySelectorAll('link[rel="modulepreload"]')) i(r)
  new MutationObserver((r) => {
    for (const o of r)
      if (o.type === 'childList')
        for (const s of o.addedNodes) s.tagName === 'LINK' && s.rel === 'modulepreload' && i(s)
  }).observe(document, { childList: !0, subtree: !0 })
  function n(r) {
    const o = {}
    return (
      r.integrity && (o.integrity = r.integrity),
      r.referrerPolicy && (o.referrerPolicy = r.referrerPolicy),
      r.crossOrigin === 'use-credentials'
        ? (o.credentials = 'include')
        : r.crossOrigin === 'anonymous'
          ? (o.credentials = 'omit')
          : (o.credentials = 'same-origin'),
      o
    )
  }
  function i(r) {
    if (r.ep) return
    r.ep = !0
    const o = n(r)
    fetch(r.href, o)
  }
})()
/**
 * @vue/shared v3.5.22
 * (c) 2018-present Yuxi (Evan) You and Vue contributors
 * @license MIT
 **/ function Hi(e) {
  const t = Object.create(null)
  for (const n of e.split(',')) t[n] = 1
  return (n) => n in t
}
const Te = {},
  Bt = [],
  ct = () => {},
  io = () => !1,
  qn = (e) =>
    e.charCodeAt(0) === 111 &&
    e.charCodeAt(1) === 110 &&
    (e.charCodeAt(2) > 122 || e.charCodeAt(2) < 97),
  Bi = (e) => e.startsWith('onUpdate:'),
  Le = Object.assign,
  Vi = (e, t) => {
    const n = e.indexOf(t)
    n > -1 && e.splice(n, 1)
  },
  As = Object.prototype.hasOwnProperty,
  ye = (e, t) => As.call(e, t),
  se = Array.isArray,
  Vt = (e) => Gn(e) === '[object Map]',
  ro = (e) => Gn(e) === '[object Set]',
  le = (e) => typeof e == 'function',
  ke = (e) => typeof e == 'string',
  yt = (e) => typeof e == 'symbol',
  xe = (e) => e !== null && typeof e == 'object',
  oo = (e) => (xe(e) || le(e)) && le(e.then) && le(e.catch),
  so = Object.prototype.toString,
  Gn = (e) => so.call(e),
  Ms = (e) => Gn(e).slice(8, -1),
  ao = (e) => Gn(e) === '[object Object]',
  Wi = (e) => ke(e) && e !== 'NaN' && e[0] !== '-' && '' + parseInt(e, 10) === e,
  Jt = Hi(
    ',key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted'
  ),
  Yn = (e) => {
    const t = Object.create(null)
    return (n) => t[n] || (t[n] = e(n))
  },
  Rs = /-\w/g,
  Et = Yn((e) => e.replace(Rs, (t) => t.slice(1).toUpperCase())),
  Ps = /\B([A-Z])/g,
  Mt = Yn((e) => e.replace(Ps, '-$1').toLowerCase()),
  lo = Yn((e) => e.charAt(0).toUpperCase() + e.slice(1)),
  ri = Yn((e) => (e ? `on${lo(e)}` : '')),
  Tt = (e, t) => !Object.is(e, t),
  oi = (e, ...t) => {
    for (let n = 0; n < e.length; n++) e[n](...t)
  },
  co = (e, t, n, i = !1) => {
    Object.defineProperty(e, t, { configurable: !0, enumerable: !1, writable: i, value: n })
  },
  Ls = (e) => {
    const t = parseFloat(e)
    return isNaN(t) ? e : t
  },
  $s = (e) => {
    const t = ke(e) ? Number(e) : NaN
    return isNaN(t) ? e : t
  }
let gr
const Xn = () =>
  gr ||
  (gr =
    typeof globalThis < 'u'
      ? globalThis
      : typeof self < 'u'
        ? self
        : typeof window < 'u'
          ? window
          : typeof global < 'u'
            ? global
            : {})
function ut(e) {
  if (se(e)) {
    const t = {}
    for (let n = 0; n < e.length; n++) {
      const i = e[n],
        r = ke(i) ? Ns(i) : ut(i)
      if (r) for (const o in r) t[o] = r[o]
    }
    return t
  } else if (ke(e) || xe(e)) return e
}
const Is = /;(?![^(]*\))/g,
  Os = /:([^]+)/,
  Ds = /\/\*[^]*?\*\//g
function Ns(e) {
  const t = {}
  return (
    e
      .replace(Ds, '')
      .split(Is)
      .forEach((n) => {
        if (n) {
          const i = n.split(Os)
          i.length > 1 && (t[i[0].trim()] = i[1].trim())
        }
      }),
    t
  )
}
function ze(e) {
  let t = ''
  if (ke(e)) t = e
  else if (se(e))
    for (let n = 0; n < e.length; n++) {
      const i = ze(e[n])
      i && (t += i + ' ')
    }
  else if (xe(e)) for (const n in e) e[n] && (t += n + ' ')
  return t.trim()
}
const Fs = 'itemscope,allowfullscreen,formnovalidate,ismap,nomodule,novalidate,readonly',
  Hs = Hi(Fs)
function uo(e) {
  return !!e || e === ''
}
const fo = (e) => !!(e && e.__v_isRef === !0),
  ce = (e) =>
    ke(e)
      ? e
      : e == null
        ? ''
        : se(e) || (xe(e) && (e.toString === so || !le(e.toString)))
          ? fo(e)
            ? ce(e.value)
            : JSON.stringify(e, po, 2)
          : String(e),
  po = (e, t) =>
    fo(t)
      ? po(e, t.value)
      : Vt(t)
        ? {
            [`Map(${t.size})`]: [...t.entries()].reduce(
              (n, [i, r], o) => ((n[si(i, o) + ' =>'] = r), n),
              {}
            )
          }
        : ro(t)
          ? { [`Set(${t.size})`]: [...t.values()].map((n) => si(n)) }
          : yt(t)
            ? si(t)
            : xe(t) && !se(t) && !ao(t)
              ? String(t)
              : t,
  si = (e, t = '') => {
    var n
    return yt(e) ? `Symbol(${(n = e.description) != null ? n : t})` : e
  }
/**
 * @vue/reactivity v3.5.22
 * (c) 2018-present Yuxi (Evan) You and Vue contributors
 * @license MIT
 **/ let Ie
class Bs {
  constructor(t = !1) {
    ;((this.detached = t),
      (this._active = !0),
      (this._on = 0),
      (this.effects = []),
      (this.cleanups = []),
      (this._isPaused = !1),
      (this.parent = Ie),
      !t && Ie && (this.index = (Ie.scopes || (Ie.scopes = [])).push(this) - 1))
  }
  get active() {
    return this._active
  }
  pause() {
    if (this._active) {
      this._isPaused = !0
      let t, n
      if (this.scopes) for (t = 0, n = this.scopes.length; t < n; t++) this.scopes[t].pause()
      for (t = 0, n = this.effects.length; t < n; t++) this.effects[t].pause()
    }
  }
  resume() {
    if (this._active && this._isPaused) {
      this._isPaused = !1
      let t, n
      if (this.scopes) for (t = 0, n = this.scopes.length; t < n; t++) this.scopes[t].resume()
      for (t = 0, n = this.effects.length; t < n; t++) this.effects[t].resume()
    }
  }
  run(t) {
    if (this._active) {
      const n = Ie
      try {
        return ((Ie = this), t())
      } finally {
        Ie = n
      }
    }
  }
  on() {
    ++this._on === 1 && ((this.prevScope = Ie), (Ie = this))
  }
  off() {
    this._on > 0 && --this._on === 0 && ((Ie = this.prevScope), (this.prevScope = void 0))
  }
  stop(t) {
    if (this._active) {
      this._active = !1
      let n, i
      for (n = 0, i = this.effects.length; n < i; n++) this.effects[n].stop()
      for (this.effects.length = 0, n = 0, i = this.cleanups.length; n < i; n++) this.cleanups[n]()
      if (((this.cleanups.length = 0), this.scopes)) {
        for (n = 0, i = this.scopes.length; n < i; n++) this.scopes[n].stop(!0)
        this.scopes.length = 0
      }
      if (!this.detached && this.parent && !t) {
        const r = this.parent.scopes.pop()
        r && r !== this && ((this.parent.scopes[this.index] = r), (r.index = this.index))
      }
      this.parent = void 0
    }
  }
}
function Vs() {
  return Ie
}
function ho(e, t = !1) {
  Ie && Ie.cleanups.push(e)
}
let Se
const ai = new WeakSet()
class go {
  constructor(t) {
    ;((this.fn = t),
      (this.deps = void 0),
      (this.depsTail = void 0),
      (this.flags = 5),
      (this.next = void 0),
      (this.cleanup = void 0),
      (this.scheduler = void 0),
      Ie && Ie.active && Ie.effects.push(this))
  }
  pause() {
    this.flags |= 64
  }
  resume() {
    this.flags & 64 && ((this.flags &= -65), ai.has(this) && (ai.delete(this), this.trigger()))
  }
  notify() {
    ;(this.flags & 2 && !(this.flags & 32)) || this.flags & 8 || vo(this)
  }
  run() {
    if (!(this.flags & 1)) return this.fn()
    ;((this.flags |= 2), mr(this), yo(this))
    const t = Se,
      n = tt
    ;((Se = this), (tt = !0))
    try {
      return this.fn()
    } finally {
      ;(bo(this), (Se = t), (tt = n), (this.flags &= -3))
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let t = this.deps; t; t = t.nextDep) Ui(t)
      ;((this.deps = this.depsTail = void 0),
        mr(this),
        this.onStop && this.onStop(),
        (this.flags &= -2))
    }
  }
  trigger() {
    this.flags & 64 ? ai.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty()
  }
  runIfDirty() {
    Ci(this) && this.run()
  }
  get dirty() {
    return Ci(this)
  }
}
let mo = 0,
  Qt,
  en
function vo(e, t = !1) {
  if (((e.flags |= 8), t)) {
    ;((e.next = en), (en = e))
    return
  }
  ;((e.next = Qt), (Qt = e))
}
function zi() {
  mo++
}
function ji() {
  if (--mo > 0) return
  if (en) {
    let t = en
    for (en = void 0; t; ) {
      const n = t.next
      ;((t.next = void 0), (t.flags &= -9), (t = n))
    }
  }
  let e
  for (; Qt; ) {
    let t = Qt
    for (Qt = void 0; t; ) {
      const n = t.next
      if (((t.next = void 0), (t.flags &= -9), t.flags & 1))
        try {
          t.trigger()
        } catch (i) {
          e || (e = i)
        }
      t = n
    }
  }
  if (e) throw e
}
function yo(e) {
  for (let t = e.deps; t; t = t.nextDep)
    ((t.version = -1), (t.prevActiveLink = t.dep.activeLink), (t.dep.activeLink = t))
}
function bo(e) {
  let t,
    n = e.depsTail,
    i = n
  for (; i; ) {
    const r = i.prevDep
    ;(i.version === -1 ? (i === n && (n = r), Ui(i), Ws(i)) : (t = i),
      (i.dep.activeLink = i.prevActiveLink),
      (i.prevActiveLink = void 0),
      (i = r))
  }
  ;((e.deps = t), (e.depsTail = n))
}
function Ci(e) {
  for (let t = e.deps; t; t = t.nextDep)
    if (
      t.dep.version !== t.version ||
      (t.dep.computed && (wo(t.dep.computed) || t.dep.version !== t.version))
    )
      return !0
  return !!e._dirty
}
function wo(e) {
  if (
    (e.flags & 4 && !(e.flags & 16)) ||
    ((e.flags &= -17), e.globalVersion === sn) ||
    ((e.globalVersion = sn), !e.isSSR && e.flags & 128 && ((!e.deps && !e._dirty) || !Ci(e)))
  )
    return
  e.flags |= 2
  const t = e.dep,
    n = Se,
    i = tt
  ;((Se = e), (tt = !0))
  try {
    yo(e)
    const r = e.fn(e._value)
    ;(t.version === 0 || Tt(r, e._value)) && ((e.flags |= 128), (e._value = r), t.version++)
  } catch (r) {
    throw (t.version++, r)
  } finally {
    ;((Se = n), (tt = i), bo(e), (e.flags &= -3))
  }
}
function Ui(e, t = !1) {
  const { dep: n, prevSub: i, nextSub: r } = e
  if (
    (i && ((i.nextSub = r), (e.prevSub = void 0)),
    r && ((r.prevSub = i), (e.nextSub = void 0)),
    n.subs === e && ((n.subs = i), !i && n.computed))
  ) {
    n.computed.flags &= -5
    for (let o = n.computed.deps; o; o = o.nextDep) Ui(o, !0)
  }
  !t && !--n.sc && n.map && n.map.delete(n.key)
}
function Ws(e) {
  const { prevDep: t, nextDep: n } = e
  ;(t && ((t.nextDep = n), (e.prevDep = void 0)), n && ((n.prevDep = t), (e.nextDep = void 0)))
}
let tt = !0
const _o = []
function mt() {
  ;(_o.push(tt), (tt = !1))
}
function vt() {
  const e = _o.pop()
  tt = e === void 0 ? !0 : e
}
function mr(e) {
  const { cleanup: t } = e
  if (((e.cleanup = void 0), t)) {
    const n = Se
    Se = void 0
    try {
      t()
    } finally {
      Se = n
    }
  }
}
let sn = 0
class zs {
  constructor(t, n) {
    ;((this.sub = t),
      (this.dep = n),
      (this.version = n.version),
      (this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0))
  }
}
class Ki {
  constructor(t) {
    ;((this.computed = t),
      (this.version = 0),
      (this.activeLink = void 0),
      (this.subs = void 0),
      (this.map = void 0),
      (this.key = void 0),
      (this.sc = 0),
      (this.__v_skip = !0))
  }
  track(t) {
    if (!Se || !tt || Se === this.computed) return
    let n = this.activeLink
    if (n === void 0 || n.sub !== Se)
      ((n = this.activeLink = new zs(Se, this)),
        Se.deps
          ? ((n.prevDep = Se.depsTail), (Se.depsTail.nextDep = n), (Se.depsTail = n))
          : (Se.deps = Se.depsTail = n),
        xo(n))
    else if (n.version === -1 && ((n.version = this.version), n.nextDep)) {
      const i = n.nextDep
      ;((i.prevDep = n.prevDep),
        n.prevDep && (n.prevDep.nextDep = i),
        (n.prevDep = Se.depsTail),
        (n.nextDep = void 0),
        (Se.depsTail.nextDep = n),
        (Se.depsTail = n),
        Se.deps === n && (Se.deps = i))
    }
    return n
  }
  trigger(t) {
    ;(this.version++, sn++, this.notify(t))
  }
  notify(t) {
    zi()
    try {
      for (let n = this.subs; n; n = n.prevSub) n.sub.notify() && n.sub.dep.notify()
    } finally {
      ji()
    }
  }
}
function xo(e) {
  if ((e.dep.sc++, e.sub.flags & 4)) {
    const t = e.dep.computed
    if (t && !e.dep.subs) {
      t.flags |= 20
      for (let i = t.deps; i; i = i.nextDep) xo(i)
    }
    const n = e.dep.subs
    ;(n !== e && ((e.prevSub = n), n && (n.nextSub = e)), (e.dep.subs = e))
  }
}
const On = new WeakMap(),
  Dt = Symbol(''),
  Si = Symbol(''),
  an = Symbol('')
function Oe(e, t, n) {
  if (tt && Se) {
    let i = On.get(e)
    i || On.set(e, (i = new Map()))
    let r = i.get(n)
    ;(r || (i.set(n, (r = new Ki())), (r.map = i), (r.key = n)), r.track())
  }
}
function gt(e, t, n, i, r, o) {
  const s = On.get(e)
  if (!s) {
    sn++
    return
  }
  const a = (l) => {
    l && l.trigger()
  }
  if ((zi(), t === 'clear')) s.forEach(a)
  else {
    const l = se(e),
      d = l && Wi(n)
    if (l && n === 'length') {
      const u = Number(i)
      s.forEach((p, m) => {
        ;(m === 'length' || m === an || (!yt(m) && m >= u)) && a(p)
      })
    } else
      switch (((n !== void 0 || s.has(void 0)) && a(s.get(n)), d && a(s.get(an)), t)) {
        case 'add':
          l ? d && a(s.get('length')) : (a(s.get(Dt)), Vt(e) && a(s.get(Si)))
          break
        case 'delete':
          l || (a(s.get(Dt)), Vt(e) && a(s.get(Si)))
          break
        case 'set':
          Vt(e) && a(s.get(Dt))
          break
      }
  }
  ji()
}
function js(e, t) {
  const n = On.get(e)
  return n && n.get(t)
}
function Nt(e) {
  const t = me(e)
  return t === e ? t : (Oe(t, 'iterate', an), Qe(e) ? t : t.map($e))
}
function Zn(e) {
  return (Oe((e = me(e)), 'iterate', an), e)
}
const Us = {
  __proto__: null,
  [Symbol.iterator]() {
    return li(this, Symbol.iterator, $e)
  },
  concat(...e) {
    return Nt(this).concat(...e.map((t) => (se(t) ? Nt(t) : t)))
  },
  entries() {
    return li(this, 'entries', (e) => ((e[1] = $e(e[1])), e))
  },
  every(e, t) {
    return dt(this, 'every', e, t, void 0, arguments)
  },
  filter(e, t) {
    return dt(this, 'filter', e, t, (n) => n.map($e), arguments)
  },
  find(e, t) {
    return dt(this, 'find', e, t, $e, arguments)
  },
  findIndex(e, t) {
    return dt(this, 'findIndex', e, t, void 0, arguments)
  },
  findLast(e, t) {
    return dt(this, 'findLast', e, t, $e, arguments)
  },
  findLastIndex(e, t) {
    return dt(this, 'findLastIndex', e, t, void 0, arguments)
  },
  forEach(e, t) {
    return dt(this, 'forEach', e, t, void 0, arguments)
  },
  includes(...e) {
    return ci(this, 'includes', e)
  },
  indexOf(...e) {
    return ci(this, 'indexOf', e)
  },
  join(e) {
    return Nt(this).join(e)
  },
  lastIndexOf(...e) {
    return ci(this, 'lastIndexOf', e)
  },
  map(e, t) {
    return dt(this, 'map', e, t, void 0, arguments)
  },
  pop() {
    return Gt(this, 'pop')
  },
  push(...e) {
    return Gt(this, 'push', e)
  },
  reduce(e, ...t) {
    return vr(this, 'reduce', e, t)
  },
  reduceRight(e, ...t) {
    return vr(this, 'reduceRight', e, t)
  },
  shift() {
    return Gt(this, 'shift')
  },
  some(e, t) {
    return dt(this, 'some', e, t, void 0, arguments)
  },
  splice(...e) {
    return Gt(this, 'splice', e)
  },
  toReversed() {
    return Nt(this).toReversed()
  },
  toSorted(e) {
    return Nt(this).toSorted(e)
  },
  toSpliced(...e) {
    return Nt(this).toSpliced(...e)
  },
  unshift(...e) {
    return Gt(this, 'unshift', e)
  },
  values() {
    return li(this, 'values', $e)
  }
}
function li(e, t, n) {
  const i = Zn(e),
    r = i[t]()
  return (
    i !== e &&
      !Qe(e) &&
      ((r._next = r.next),
      (r.next = () => {
        const o = r._next()
        return (o.done || (o.value = n(o.value)), o)
      })),
    r
  )
}
const Ks = Array.prototype
function dt(e, t, n, i, r, o) {
  const s = Zn(e),
    a = s !== e && !Qe(e),
    l = s[t]
  if (l !== Ks[t]) {
    const p = l.apply(e, o)
    return a ? $e(p) : p
  }
  let d = n
  s !== e &&
    (a
      ? (d = function (p, m) {
          return n.call(this, $e(p), m, e)
        })
      : n.length > 2 &&
        (d = function (p, m) {
          return n.call(this, p, m, e)
        }))
  const u = l.call(s, d, i)
  return a && r ? r(u) : u
}
function vr(e, t, n, i) {
  const r = Zn(e)
  let o = n
  return (
    r !== e &&
      (Qe(e)
        ? n.length > 3 &&
          (o = function (s, a, l) {
            return n.call(this, s, a, l, e)
          })
        : (o = function (s, a, l) {
            return n.call(this, s, $e(a), l, e)
          })),
    r[t](o, ...i)
  )
}
function ci(e, t, n) {
  const i = me(e)
  Oe(i, 'iterate', an)
  const r = i[t](...n)
  return (r === -1 || r === !1) && Xi(n[0]) ? ((n[0] = me(n[0])), i[t](...n)) : r
}
function Gt(e, t, n = []) {
  ;(mt(), zi())
  const i = me(e)[t].apply(e, n)
  return (ji(), vt(), i)
}
const qs = Hi('__proto__,__v_isRef,__isVue'),
  Co = new Set(
    Object.getOwnPropertyNames(Symbol)
      .filter((e) => e !== 'arguments' && e !== 'caller')
      .map((e) => Symbol[e])
      .filter(yt)
  )
function Gs(e) {
  yt(e) || (e = String(e))
  const t = me(this)
  return (Oe(t, 'has', e), t.hasOwnProperty(e))
}
class So {
  constructor(t = !1, n = !1) {
    ;((this._isReadonly = t), (this._isShallow = n))
  }
  get(t, n, i) {
    if (n === '__v_skip') return t.__v_skip
    const r = this._isReadonly,
      o = this._isShallow
    if (n === '__v_isReactive') return !r
    if (n === '__v_isReadonly') return r
    if (n === '__v_isShallow') return o
    if (n === '__v_raw')
      return i === (r ? (o ? ra : Ao) : o ? ko : Eo).get(t) ||
        Object.getPrototypeOf(t) === Object.getPrototypeOf(i)
        ? t
        : void 0
    const s = se(t)
    if (!r) {
      let l
      if (s && (l = Us[n])) return l
      if (n === 'hasOwnProperty') return Gs
    }
    const a = Reflect.get(t, n, Pe(t) ? t : i)
    if ((yt(n) ? Co.has(n) : qs(n)) || (r || Oe(t, 'get', n), o)) return a
    if (Pe(a)) {
      const l = s && Wi(n) ? a : a.value
      return r && xe(l) ? Ei(l) : l
    }
    return xe(a) ? (r ? Ei(a) : Gi(a)) : a
  }
}
class To extends So {
  constructor(t = !1) {
    super(!1, t)
  }
  set(t, n, i, r) {
    let o = t[n]
    if (!this._isShallow) {
      const l = kt(o)
      if ((!Qe(i) && !kt(i) && ((o = me(o)), (i = me(i))), !se(t) && Pe(o) && !Pe(i)))
        return (l || (o.value = i), !0)
    }
    const s = se(t) && Wi(n) ? Number(n) < t.length : ye(t, n),
      a = Reflect.set(t, n, i, Pe(t) ? t : r)
    return (t === me(r) && (s ? Tt(i, o) && gt(t, 'set', n, i) : gt(t, 'add', n, i)), a)
  }
  deleteProperty(t, n) {
    const i = ye(t, n)
    t[n]
    const r = Reflect.deleteProperty(t, n)
    return (r && i && gt(t, 'delete', n, void 0), r)
  }
  has(t, n) {
    const i = Reflect.has(t, n)
    return ((!yt(n) || !Co.has(n)) && Oe(t, 'has', n), i)
  }
  ownKeys(t) {
    return (Oe(t, 'iterate', se(t) ? 'length' : Dt), Reflect.ownKeys(t))
  }
}
class Ys extends So {
  constructor(t = !1) {
    super(!0, t)
  }
  set(t, n) {
    return !0
  }
  deleteProperty(t, n) {
    return !0
  }
}
const Xs = new To(),
  Zs = new Ys(),
  Js = new To(!0)
const Ti = (e) => e,
  yn = (e) => Reflect.getPrototypeOf(e)
function Qs(e, t, n) {
  return function (...i) {
    const r = this.__v_raw,
      o = me(r),
      s = Vt(o),
      a = e === 'entries' || (e === Symbol.iterator && s),
      l = e === 'keys' && s,
      d = r[e](...i),
      u = n ? Ti : t ? Dn : $e
    return (
      !t && Oe(o, 'iterate', l ? Si : Dt),
      {
        next() {
          const { value: p, done: m } = d.next()
          return m ? { value: p, done: m } : { value: a ? [u(p[0]), u(p[1])] : u(p), done: m }
        },
        [Symbol.iterator]() {
          return this
        }
      }
    )
  }
}
function bn(e) {
  return function (...t) {
    return e === 'delete' ? !1 : e === 'clear' ? void 0 : this
  }
}
function ea(e, t) {
  const n = {
    get(r) {
      const o = this.__v_raw,
        s = me(o),
        a = me(r)
      e || (Tt(r, a) && Oe(s, 'get', r), Oe(s, 'get', a))
      const { has: l } = yn(s),
        d = t ? Ti : e ? Dn : $e
      if (l.call(s, r)) return d(o.get(r))
      if (l.call(s, a)) return d(o.get(a))
      o !== s && o.get(r)
    },
    get size() {
      const r = this.__v_raw
      return (!e && Oe(me(r), 'iterate', Dt), r.size)
    },
    has(r) {
      const o = this.__v_raw,
        s = me(o),
        a = me(r)
      return (
        e || (Tt(r, a) && Oe(s, 'has', r), Oe(s, 'has', a)),
        r === a ? o.has(r) : o.has(r) || o.has(a)
      )
    },
    forEach(r, o) {
      const s = this,
        a = s.__v_raw,
        l = me(a),
        d = t ? Ti : e ? Dn : $e
      return (!e && Oe(l, 'iterate', Dt), a.forEach((u, p) => r.call(o, d(u), d(p), s)))
    }
  }
  return (
    Le(
      n,
      e
        ? { add: bn('add'), set: bn('set'), delete: bn('delete'), clear: bn('clear') }
        : {
            add(r) {
              !t && !Qe(r) && !kt(r) && (r = me(r))
              const o = me(this)
              return (yn(o).has.call(o, r) || (o.add(r), gt(o, 'add', r, r)), this)
            },
            set(r, o) {
              !t && !Qe(o) && !kt(o) && (o = me(o))
              const s = me(this),
                { has: a, get: l } = yn(s)
              let d = a.call(s, r)
              d || ((r = me(r)), (d = a.call(s, r)))
              const u = l.call(s, r)
              return (s.set(r, o), d ? Tt(o, u) && gt(s, 'set', r, o) : gt(s, 'add', r, o), this)
            },
            delete(r) {
              const o = me(this),
                { has: s, get: a } = yn(o)
              let l = s.call(o, r)
              ;(l || ((r = me(r)), (l = s.call(o, r))), a && a.call(o, r))
              const d = o.delete(r)
              return (l && gt(o, 'delete', r, void 0), d)
            },
            clear() {
              const r = me(this),
                o = r.size !== 0,
                s = r.clear()
              return (o && gt(r, 'clear', void 0, void 0), s)
            }
          }
    ),
    ['keys', 'values', 'entries', Symbol.iterator].forEach((r) => {
      n[r] = Qs(r, e, t)
    }),
    n
  )
}
function qi(e, t) {
  const n = ea(e, t)
  return (i, r, o) =>
    r === '__v_isReactive'
      ? !e
      : r === '__v_isReadonly'
        ? e
        : r === '__v_raw'
          ? i
          : Reflect.get(ye(n, r) && r in i ? n : i, r, o)
}
const ta = { get: qi(!1, !1) },
  na = { get: qi(!1, !0) },
  ia = { get: qi(!0, !1) }
const Eo = new WeakMap(),
  ko = new WeakMap(),
  Ao = new WeakMap(),
  ra = new WeakMap()
function oa(e) {
  switch (e) {
    case 'Object':
    case 'Array':
      return 1
    case 'Map':
    case 'Set':
    case 'WeakMap':
    case 'WeakSet':
      return 2
    default:
      return 0
  }
}
function sa(e) {
  return e.__v_skip || !Object.isExtensible(e) ? 0 : oa(Ms(e))
}
function Gi(e) {
  return kt(e) ? e : Yi(e, !1, Xs, ta, Eo)
}
function aa(e) {
  return Yi(e, !1, Js, na, ko)
}
function Ei(e) {
  return Yi(e, !0, Zs, ia, Ao)
}
function Yi(e, t, n, i, r) {
  if (!xe(e) || (e.__v_raw && !(t && e.__v_isReactive))) return e
  const o = sa(e)
  if (o === 0) return e
  const s = r.get(e)
  if (s) return s
  const a = new Proxy(e, o === 2 ? i : n)
  return (r.set(e, a), a)
}
function Wt(e) {
  return kt(e) ? Wt(e.__v_raw) : !!(e && e.__v_isReactive)
}
function kt(e) {
  return !!(e && e.__v_isReadonly)
}
function Qe(e) {
  return !!(e && e.__v_isShallow)
}
function Xi(e) {
  return e ? !!e.__v_raw : !1
}
function me(e) {
  const t = e && e.__v_raw
  return t ? me(t) : e
}
function la(e) {
  return (!ye(e, '__v_skip') && Object.isExtensible(e) && co(e, '__v_skip', !0), e)
}
const $e = (e) => (xe(e) ? Gi(e) : e),
  Dn = (e) => (xe(e) ? Ei(e) : e)
function Pe(e) {
  return e ? e.__v_isRef === !0 : !1
}
function K(e) {
  return Mo(e, !1)
}
function ca(e) {
  return Mo(e, !0)
}
function Mo(e, t) {
  return Pe(e) ? e : new ua(e, t)
}
class ua {
  constructor(t, n) {
    ;((this.dep = new Ki()),
      (this.__v_isRef = !0),
      (this.__v_isShallow = !1),
      (this._rawValue = n ? t : me(t)),
      (this._value = n ? t : $e(t)),
      (this.__v_isShallow = n))
  }
  get value() {
    return (this.dep.track(), this._value)
  }
  set value(t) {
    const n = this._rawValue,
      i = this.__v_isShallow || Qe(t) || kt(t)
    ;((t = i ? t : me(t)),
      Tt(t, n) && ((this._rawValue = t), (this._value = i ? t : $e(t)), this.dep.trigger()))
  }
}
function A(e) {
  return Pe(e) ? e.value : e
}
function ki(e) {
  return le(e) ? e() : A(e)
}
const da = {
  get: (e, t, n) => (t === '__v_raw' ? e : A(Reflect.get(e, t, n))),
  set: (e, t, n, i) => {
    const r = e[t]
    return Pe(r) && !Pe(n) ? ((r.value = n), !0) : Reflect.set(e, t, n, i)
  }
}
function Ro(e) {
  return Wt(e) ? e : new Proxy(e, da)
}
class fa {
  constructor(t, n, i) {
    ;((this._object = t),
      (this._key = n),
      (this._defaultValue = i),
      (this.__v_isRef = !0),
      (this._value = void 0))
  }
  get value() {
    const t = this._object[this._key]
    return (this._value = t === void 0 ? this._defaultValue : t)
  }
  set value(t) {
    this._object[this._key] = t
  }
  get dep() {
    return js(me(this._object), this._key)
  }
}
class pa {
  constructor(t) {
    ;((this._getter = t), (this.__v_isRef = !0), (this.__v_isReadonly = !0), (this._value = void 0))
  }
  get value() {
    return (this._value = this._getter())
  }
}
function Po(e, t, n) {
  return Pe(e) ? e : le(e) ? new pa(e) : xe(e) && arguments.length > 1 ? ha(e, t, n) : K(e)
}
function ha(e, t, n) {
  const i = e[t]
  return Pe(i) ? i : new fa(e, t, n)
}
class ga {
  constructor(t, n, i) {
    ;((this.fn = t),
      (this.setter = n),
      (this._value = void 0),
      (this.dep = new Ki(this)),
      (this.__v_isRef = !0),
      (this.deps = void 0),
      (this.depsTail = void 0),
      (this.flags = 16),
      (this.globalVersion = sn - 1),
      (this.next = void 0),
      (this.effect = this),
      (this.__v_isReadonly = !n),
      (this.isSSR = i))
  }
  notify() {
    if (((this.flags |= 16), !(this.flags & 8) && Se !== this)) return (vo(this, !0), !0)
  }
  get value() {
    const t = this.dep.track()
    return (wo(this), t && (t.version = this.dep.version), this._value)
  }
  set value(t) {
    this.setter && this.setter(t)
  }
}
function ma(e, t, n = !1) {
  let i, r
  return (le(e) ? (i = e) : ((i = e.get), (r = e.set)), new ga(i, r, n))
}
const wn = {},
  Nn = new WeakMap()
let It
function va(e, t = !1, n = It) {
  if (n) {
    let i = Nn.get(n)
    ;(i || Nn.set(n, (i = [])), i.push(e))
  }
}
function ya(e, t, n = Te) {
  const { immediate: i, deep: r, once: o, scheduler: s, augmentJob: a, call: l } = n,
    d = (b) => (r ? b : Qe(b) || r === !1 || r === 0 ? St(b, 1) : St(b))
  let u,
    p,
    m,
    y,
    C = !1,
    _ = !1
  if (
    (Pe(e)
      ? ((p = () => e.value), (C = Qe(e)))
      : Wt(e)
        ? ((p = () => d(e)), (C = !0))
        : se(e)
          ? ((_ = !0),
            (C = e.some((b) => Wt(b) || Qe(b))),
            (p = () =>
              e.map((b) => {
                if (Pe(b)) return b.value
                if (Wt(b)) return d(b)
                if (le(b)) return l ? l(b, 2) : b()
              })))
          : le(e)
            ? t
              ? (p = l ? () => l(e, 2) : e)
              : (p = () => {
                  if (m) {
                    mt()
                    try {
                      m()
                    } finally {
                      vt()
                    }
                  }
                  const b = It
                  It = u
                  try {
                    return l ? l(e, 3, [y]) : e(y)
                  } finally {
                    It = b
                  }
                })
            : (p = ct),
    t && r)
  ) {
    const b = p,
      W = r === !0 ? 1 / 0 : r
    p = () => St(b(), W)
  }
  const F = Vs(),
    E = () => {
      ;(u.stop(), F && F.active && Vi(F.effects, u))
    }
  if (o && t) {
    const b = t
    t = (...W) => {
      ;(b(...W), E())
    }
  }
  let S = _ ? new Array(e.length).fill(wn) : wn
  const M = (b) => {
    if (!(!(u.flags & 1) || (!u.dirty && !b)))
      if (t) {
        const W = u.run()
        if (r || C || (_ ? W.some((j, J) => Tt(j, S[J])) : Tt(W, S))) {
          m && m()
          const j = It
          It = u
          try {
            const J = [W, S === wn ? void 0 : _ && S[0] === wn ? [] : S, y]
            ;((S = W), l ? l(t, 3, J) : t(...J))
          } finally {
            It = j
          }
        }
      } else u.run()
  }
  return (
    a && a(M),
    (u = new go(p)),
    (u.scheduler = s ? () => s(M, !1) : M),
    (y = (b) => va(b, !1, u)),
    (m = u.onStop =
      () => {
        const b = Nn.get(u)
        if (b) {
          if (l) l(b, 4)
          else for (const W of b) W()
          Nn.delete(u)
        }
      }),
    t ? (i ? M(!0) : (S = u.run())) : s ? s(M.bind(null, !0), !0) : u.run(),
    (E.pause = u.pause.bind(u)),
    (E.resume = u.resume.bind(u)),
    (E.stop = E),
    E
  )
}
function St(e, t = 1 / 0, n) {
  if (t <= 0 || !xe(e) || e.__v_skip || ((n = n || new Map()), (n.get(e) || 0) >= t)) return e
  if ((n.set(e, t), t--, Pe(e))) St(e.value, t, n)
  else if (se(e)) for (let i = 0; i < e.length; i++) St(e[i], t, n)
  else if (ro(e) || Vt(e))
    e.forEach((i) => {
      St(i, t, n)
    })
  else if (ao(e)) {
    for (const i in e) St(e[i], t, n)
    for (const i of Object.getOwnPropertySymbols(e))
      Object.prototype.propertyIsEnumerable.call(e, i) && St(e[i], t, n)
  }
  return e
}
/**
 * @vue/runtime-core v3.5.22
 * (c) 2018-present Yuxi (Evan) You and Vue contributors
 * @license MIT
 **/ function mn(e, t, n, i) {
  try {
    return i ? e(...i) : e()
  } catch (r) {
    Jn(r, t, n)
  }
}
function nt(e, t, n, i) {
  if (le(e)) {
    const r = mn(e, t, n, i)
    return (
      r &&
        oo(r) &&
        r.catch((o) => {
          Jn(o, t, n)
        }),
      r
    )
  }
  if (se(e)) {
    const r = []
    for (let o = 0; o < e.length; o++) r.push(nt(e[o], t, n, i))
    return r
  }
}
function Jn(e, t, n, i = !0) {
  const r = t ? t.vnode : null,
    { errorHandler: o, throwUnhandledErrorInProduction: s } = (t && t.appContext.config) || Te
  if (t) {
    let a = t.parent
    const l = t.proxy,
      d = `https://vuejs.org/error-reference/#runtime-${n}`
    for (; a; ) {
      const u = a.ec
      if (u) {
        for (let p = 0; p < u.length; p++) if (u[p](e, l, d) === !1) return
      }
      a = a.parent
    }
    if (o) {
      ;(mt(), mn(o, null, 10, [e, l, d]), vt())
      return
    }
  }
  ba(e, n, r, i, s)
}
function ba(e, t, n, i = !0, r = !1) {
  if (r) throw e
  console.error(e)
}
const Ve = []
let at = -1
const zt = []
let xt = null,
  Ft = 0
const Lo = Promise.resolve()
let Fn = null
function Hn(e) {
  const t = Fn || Lo
  return e ? t.then(this ? e.bind(this) : e) : t
}
function wa(e) {
  let t = at + 1,
    n = Ve.length
  for (; t < n; ) {
    const i = (t + n) >>> 1,
      r = Ve[i],
      o = ln(r)
    o < e || (o === e && r.flags & 2) ? (t = i + 1) : (n = i)
  }
  return t
}
function Zi(e) {
  if (!(e.flags & 1)) {
    const t = ln(e),
      n = Ve[Ve.length - 1]
    ;(!n || (!(e.flags & 2) && t >= ln(n)) ? Ve.push(e) : Ve.splice(wa(t), 0, e),
      (e.flags |= 1),
      $o())
  }
}
function $o() {
  Fn || (Fn = Lo.then(Oo))
}
function _a(e) {
  ;(se(e)
    ? zt.push(...e)
    : xt && e.id === -1
      ? xt.splice(Ft + 1, 0, e)
      : e.flags & 1 || (zt.push(e), (e.flags |= 1)),
    $o())
}
function yr(e, t, n = at + 1) {
  for (; n < Ve.length; n++) {
    const i = Ve[n]
    if (i && i.flags & 2) {
      if (e && i.id !== e.uid) continue
      ;(Ve.splice(n, 1), n--, i.flags & 4 && (i.flags &= -2), i(), i.flags & 4 || (i.flags &= -2))
    }
  }
}
function Io(e) {
  if (zt.length) {
    const t = [...new Set(zt)].sort((n, i) => ln(n) - ln(i))
    if (((zt.length = 0), xt)) {
      xt.push(...t)
      return
    }
    for (xt = t, Ft = 0; Ft < xt.length; Ft++) {
      const n = xt[Ft]
      ;(n.flags & 4 && (n.flags &= -2), n.flags & 8 || n(), (n.flags &= -2))
    }
    ;((xt = null), (Ft = 0))
  }
}
const ln = (e) => (e.id == null ? (e.flags & 2 ? -1 : 1 / 0) : e.id)
function Oo(e) {
  try {
    for (at = 0; at < Ve.length; at++) {
      const t = Ve[at]
      t &&
        !(t.flags & 8) &&
        (t.flags & 4 && (t.flags &= -2), mn(t, t.i, t.i ? 15 : 14), t.flags & 4 || (t.flags &= -2))
    }
  } finally {
    for (; at < Ve.length; at++) {
      const t = Ve[at]
      t && (t.flags &= -2)
    }
    ;((at = -1), (Ve.length = 0), Io(), (Fn = null), (Ve.length || zt.length) && Oo())
  }
}
let qe = null,
  Do = null
function Bn(e) {
  const t = qe
  return ((qe = e), (Do = (e && e.type.__scopeId) || null), t)
}
function cn(e, t = qe, n) {
  if (!t || e._n) return e
  const i = (...r) => {
    i._d && jn(-1)
    const o = Bn(t)
    let s
    try {
      s = e(...r)
    } finally {
      ;(Bn(o), i._d && jn(1))
    }
    return s
  }
  return ((i._n = !0), (i._c = !0), (i._d = !0), i)
}
function Rt(e, t, n, i) {
  const r = e.dirs,
    o = t && t.dirs
  for (let s = 0; s < r.length; s++) {
    const a = r[s]
    o && (a.oldValue = o[s].value)
    let l = a.dir[i]
    l && (mt(), nt(l, n, 8, [e.el, a, e, t]), vt())
  }
}
const No = Symbol('_vte'),
  Fo = (e) => e.__isTeleport,
  tn = (e) => e && (e.disabled || e.disabled === ''),
  br = (e) => e && (e.defer || e.defer === ''),
  wr = (e) => typeof SVGElement < 'u' && e instanceof SVGElement,
  _r = (e) => typeof MathMLElement == 'function' && e instanceof MathMLElement,
  Ai = (e, t) => {
    const n = e && e.to
    return ke(n) ? (t ? t(n) : null) : n
  },
  Ho = {
    name: 'Teleport',
    __isTeleport: !0,
    process(e, t, n, i, r, o, s, a, l, d) {
      const {
          mc: u,
          pc: p,
          pbc: m,
          o: { insert: y, querySelector: C, createText: _, createComment: F }
        } = d,
        E = tn(t.props)
      let { shapeFlag: S, children: M, dynamicChildren: b } = t
      if (e == null) {
        const W = (t.el = _('')),
          j = (t.anchor = _(''))
        ;(y(W, n, i), y(j, n, i))
        const J = (T, B) => {
            S & 16 && u(M, T, B, r, o, s, a, l)
          },
          z = () => {
            const T = (t.target = Ai(t.props, C)),
              B = Bo(T, t, _, y)
            T &&
              (s !== 'svg' && wr(T) ? (s = 'svg') : s !== 'mathml' && _r(T) && (s = 'mathml'),
              r && r.isCE && (r.ce._teleportTargets || (r.ce._teleportTargets = new Set())).add(T),
              E || (J(T, B), Pn(t, !1)))
          }
        ;(E && (J(n, j), Pn(t, !0)),
          br(t.props)
            ? ((t.el.__isMounted = !1),
              Be(() => {
                ;(z(), delete t.el.__isMounted)
              }, o))
            : z())
      } else {
        if (br(t.props) && e.el.__isMounted === !1) {
          Be(() => {
            Ho.process(e, t, n, i, r, o, s, a, l, d)
          }, o)
          return
        }
        ;((t.el = e.el), (t.targetStart = e.targetStart))
        const W = (t.anchor = e.anchor),
          j = (t.target = e.target),
          J = (t.targetAnchor = e.targetAnchor),
          z = tn(e.props),
          T = z ? n : j,
          B = z ? W : J
        if (
          (s === 'svg' || wr(j) ? (s = 'svg') : (s === 'mathml' || _r(j)) && (s = 'mathml'),
          b
            ? (m(e.dynamicChildren, b, T, r, o, s, a), ir(e, t, !0))
            : l || p(e, t, T, B, r, o, s, a, !1),
          E)
        )
          z
            ? t.props && e.props && t.props.to !== e.props.to && (t.props.to = e.props.to)
            : _n(t, n, W, d, 1)
        else if ((t.props && t.props.to) !== (e.props && e.props.to)) {
          const Y = (t.target = Ai(t.props, C))
          Y && _n(t, Y, null, d, 0)
        } else z && _n(t, j, J, d, 1)
        Pn(t, E)
      }
    },
    remove(e, t, n, { um: i, o: { remove: r } }, o) {
      const {
        shapeFlag: s,
        children: a,
        anchor: l,
        targetStart: d,
        targetAnchor: u,
        target: p,
        props: m
      } = e
      if ((p && (r(d), r(u)), o && r(l), s & 16)) {
        const y = o || !tn(m)
        for (let C = 0; C < a.length; C++) {
          const _ = a[C]
          i(_, t, n, y, !!_.dynamicChildren)
        }
      }
    },
    move: _n,
    hydrate: xa
  }
function _n(e, t, n, { o: { insert: i }, m: r }, o = 2) {
  o === 0 && i(e.targetAnchor, t, n)
  const { el: s, anchor: a, shapeFlag: l, children: d, props: u } = e,
    p = o === 2
  if ((p && i(s, t, n), (!p || tn(u)) && l & 16))
    for (let m = 0; m < d.length; m++) r(d[m], t, n, 2)
  p && i(a, t, n)
}
function xa(
  e,
  t,
  n,
  i,
  r,
  o,
  { o: { nextSibling: s, parentNode: a, querySelector: l, insert: d, createText: u } },
  p
) {
  function m(_, F, E, S) {
    ;((F.anchor = p(s(_), F, a(_), n, i, r, o)), (F.targetStart = E), (F.targetAnchor = S))
  }
  const y = (t.target = Ai(t.props, l)),
    C = tn(t.props)
  if (y) {
    const _ = y._lpa || y.firstChild
    if (t.shapeFlag & 16)
      if (C) m(e, t, _, _ && s(_))
      else {
        t.anchor = s(e)
        let F = _
        for (; F; ) {
          if (F && F.nodeType === 8) {
            if (F.data === 'teleport start anchor') t.targetStart = F
            else if (F.data === 'teleport anchor') {
              ;((t.targetAnchor = F), (y._lpa = t.targetAnchor && s(t.targetAnchor)))
              break
            }
          }
          F = s(F)
        }
        ;(t.targetAnchor || Bo(y, t, u, d), p(_ && s(_), t, y, n, i, r, o))
      }
    Pn(t, C)
  } else C && t.shapeFlag & 16 && m(e, t, e, s(e))
  return t.anchor && s(t.anchor)
}
const Ji = Ho
function Pn(e, t) {
  const n = e.ctx
  if (n && n.ut) {
    let i, r
    for (
      t ? ((i = e.el), (r = e.anchor)) : ((i = e.targetStart), (r = e.targetAnchor));
      i && i !== r;

    )
      (i.nodeType === 1 && i.setAttribute('data-v-owner', n.uid), (i = i.nextSibling))
    n.ut()
  }
}
function Bo(e, t, n, i) {
  const r = (t.targetStart = n('')),
    o = (t.targetAnchor = n(''))
  return ((r[No] = o), e && (i(r, e), i(o, e)), o)
}
const ht = Symbol('_leaveCb'),
  xn = Symbol('_enterCb')
function Ca() {
  const e = { isMounted: !1, isLeaving: !1, isUnmounting: !1, leavingVNodes: new Map() }
  return (
    wt(() => {
      e.isMounted = !0
    }),
    Ye(() => {
      e.isUnmounting = !0
    }),
    e
  )
}
const Je = [Function, Array],
  Vo = {
    mode: String,
    appear: Boolean,
    persisted: Boolean,
    onBeforeEnter: Je,
    onEnter: Je,
    onAfterEnter: Je,
    onEnterCancelled: Je,
    onBeforeLeave: Je,
    onLeave: Je,
    onAfterLeave: Je,
    onLeaveCancelled: Je,
    onBeforeAppear: Je,
    onAppear: Je,
    onAfterAppear: Je,
    onAppearCancelled: Je
  },
  Wo = (e) => {
    const t = e.subTree
    return t.component ? Wo(t.component) : t
  },
  Sa = {
    name: 'BaseTransition',
    props: Vo,
    setup(e, { slots: t }) {
      const n = or(),
        i = Ca()
      return () => {
        const r = t.default && Uo(t.default(), !0)
        if (!r || !r.length) return
        const o = zo(r),
          s = me(e),
          { mode: a } = s
        if (i.isLeaving) return ui(o)
        const l = xr(o)
        if (!l) return ui(o)
        let d = Mi(l, s, i, n, (p) => (d = p))
        l.type !== De && un(l, d)
        let u = n.subTree && xr(n.subTree)
        if (u && u.type !== De && !Ot(u, l) && Wo(n).type !== De) {
          let p = Mi(u, s, i, n)
          if ((un(u, p), a === 'out-in' && l.type !== De))
            return (
              (i.isLeaving = !0),
              (p.afterLeave = () => {
                ;((i.isLeaving = !1),
                  n.job.flags & 8 || n.update(),
                  delete p.afterLeave,
                  (u = void 0))
              }),
              ui(o)
            )
          a === 'in-out' && l.type !== De
            ? (p.delayLeave = (m, y, C) => {
                const _ = jo(i, u)
                ;((_[String(u.key)] = u),
                  (m[ht] = () => {
                    ;(y(), (m[ht] = void 0), delete d.delayedLeave, (u = void 0))
                  }),
                  (d.delayedLeave = () => {
                    ;(C(), delete d.delayedLeave, (u = void 0))
                  }))
              })
            : (u = void 0)
        } else u && (u = void 0)
        return o
      }
    }
  }
function zo(e) {
  let t = e[0]
  if (e.length > 1) {
    for (const n of e)
      if (n.type !== De) {
        t = n
        break
      }
  }
  return t
}
const Ta = Sa
function jo(e, t) {
  const { leavingVNodes: n } = e
  let i = n.get(t.type)
  return (i || ((i = Object.create(null)), n.set(t.type, i)), i)
}
function Mi(e, t, n, i, r) {
  const {
      appear: o,
      mode: s,
      persisted: a = !1,
      onBeforeEnter: l,
      onEnter: d,
      onAfterEnter: u,
      onEnterCancelled: p,
      onBeforeLeave: m,
      onLeave: y,
      onAfterLeave: C,
      onLeaveCancelled: _,
      onBeforeAppear: F,
      onAppear: E,
      onAfterAppear: S,
      onAppearCancelled: M
    } = t,
    b = String(e.key),
    W = jo(n, e),
    j = (T, B) => {
      T && nt(T, i, 9, B)
    },
    J = (T, B) => {
      const Y = B[1]
      ;(j(T, B), se(T) ? T.every((O) => O.length <= 1) && Y() : T.length <= 1 && Y())
    },
    z = {
      mode: s,
      persisted: a,
      beforeEnter(T) {
        let B = l
        if (!n.isMounted)
          if (o) B = F || l
          else return
        T[ht] && T[ht](!0)
        const Y = W[b]
        ;(Y && Ot(e, Y) && Y.el[ht] && Y.el[ht](), j(B, [T]))
      },
      enter(T) {
        let B = d,
          Y = u,
          O = p
        if (!n.isMounted)
          if (o) ((B = E || d), (Y = S || u), (O = M || p))
          else return
        let ie = !1
        const he = (T[xn] = (Me) => {
          ie ||
            ((ie = !0),
            Me ? j(O, [T]) : j(Y, [T]),
            z.delayedLeave && z.delayedLeave(),
            (T[xn] = void 0))
        })
        B ? J(B, [T, he]) : he()
      },
      leave(T, B) {
        const Y = String(e.key)
        if ((T[xn] && T[xn](!0), n.isUnmounting)) return B()
        j(m, [T])
        let O = !1
        const ie = (T[ht] = (he) => {
          O ||
            ((O = !0), B(), he ? j(_, [T]) : j(C, [T]), (T[ht] = void 0), W[Y] === e && delete W[Y])
        })
        ;((W[Y] = e), y ? J(y, [T, ie]) : ie())
      },
      clone(T) {
        const B = Mi(T, t, n, i, r)
        return (r && r(B), B)
      }
    }
  return z
}
function ui(e) {
  if (Qn(e)) return ((e = At(e)), (e.children = null), e)
}
function xr(e) {
  if (!Qn(e)) return Fo(e.type) && e.children ? zo(e.children) : e
  if (e.component) return e.component.subTree
  const { shapeFlag: t, children: n } = e
  if (n) {
    if (t & 16) return n[0]
    if (t & 32 && le(n.default)) return n.default()
  }
}
function un(e, t) {
  e.shapeFlag & 6 && e.component
    ? ((e.transition = t), un(e.component.subTree, t))
    : e.shapeFlag & 128
      ? ((e.ssContent.transition = t.clone(e.ssContent)),
        (e.ssFallback.transition = t.clone(e.ssFallback)))
      : (e.transition = t)
}
function Uo(e, t = !1, n) {
  let i = [],
    r = 0
  for (let o = 0; o < e.length; o++) {
    let s = e[o]
    const a = n == null ? s.key : String(n) + String(s.key != null ? s.key : o)
    s.type === Ee
      ? (s.patchFlag & 128 && r++, (i = i.concat(Uo(s.children, t, a))))
      : (t || s.type !== De) && i.push(a != null ? At(s, { key: a }) : s)
  }
  if (r > 1) for (let o = 0; o < i.length; o++) i[o].patchFlag = -2
  return i
}
function je(e, t) {
  return le(e) ? Le({ name: e.name }, t, { setup: e }) : e
}
function Vn() {
  const e = or()
  return e ? (e.appContext.config.idPrefix || 'v') + '-' + e.ids[0] + e.ids[1]++ : ''
}
function Ko(e) {
  e.ids = [e.ids[0] + e.ids[2]++ + '-', 0, 0]
}
const Wn = new WeakMap()
function nn(e, t, n, i, r = !1) {
  if (se(e)) {
    e.forEach((C, _) => nn(C, t && (se(t) ? t[_] : t), n, i, r))
    return
  }
  if (jt(i) && !r) {
    i.shapeFlag & 512 &&
      i.type.__asyncResolved &&
      i.component.subTree.component &&
      nn(e, t, n, i.component.subTree)
    return
  }
  const o = i.shapeFlag & 4 ? sr(i.component) : i.el,
    s = r ? null : o,
    { i: a, r: l } = e,
    d = t && t.r,
    u = a.refs === Te ? (a.refs = {}) : a.refs,
    p = a.setupState,
    m = me(p),
    y = p === Te ? io : (C) => ye(m, C)
  if (d != null && d !== l) {
    if ((Cr(t), ke(d))) ((u[d] = null), y(d) && (p[d] = null))
    else if (Pe(d)) {
      d.value = null
      const C = t
      C.k && (u[C.k] = null)
    }
  }
  if (le(l)) mn(l, a, 12, [s, u])
  else {
    const C = ke(l),
      _ = Pe(l)
    if (C || _) {
      const F = () => {
        if (e.f) {
          const E = C ? (y(l) ? p[l] : u[l]) : l.value
          if (r) se(E) && Vi(E, o)
          else if (se(E)) E.includes(o) || E.push(o)
          else if (C) ((u[l] = [o]), y(l) && (p[l] = u[l]))
          else {
            const S = [o]
            ;((l.value = S), e.k && (u[e.k] = S))
          }
        } else C ? ((u[l] = s), y(l) && (p[l] = s)) : _ && ((l.value = s), e.k && (u[e.k] = s))
      }
      if (s) {
        const E = () => {
          ;(F(), Wn.delete(e))
        }
        ;((E.id = -1), Wn.set(e, E), Be(E, n))
      } else (Cr(e), F())
    }
  }
}
function Cr(e) {
  const t = Wn.get(e)
  t && ((t.flags |= 8), Wn.delete(e))
}
Xn().requestIdleCallback
Xn().cancelIdleCallback
const jt = (e) => !!e.type.__asyncLoader,
  Qn = (e) => e.type.__isKeepAlive
function Ea(e, t) {
  qo(e, 'a', t)
}
function ka(e, t) {
  qo(e, 'da', t)
}
function qo(e, t, n = We) {
  const i =
    e.__wdc ||
    (e.__wdc = () => {
      let r = n
      for (; r; ) {
        if (r.isDeactivated) return
        r = r.parent
      }
      return e()
    })
  if ((ei(t, i, n), n)) {
    let r = n.parent
    for (; r && r.parent; ) (Qn(r.parent.vnode) && Aa(i, t, n, r), (r = r.parent))
  }
}
function Aa(e, t, n, i) {
  const r = ei(t, e, i, !0)
  Go(() => {
    Vi(i[t], r)
  }, n)
}
function ei(e, t, n = We, i = !1) {
  if (n) {
    const r = n[e] || (n[e] = []),
      o =
        t.__weh ||
        (t.__weh = (...s) => {
          mt()
          const a = vn(n),
            l = nt(t, n, e, s)
          return (a(), vt(), l)
        })
    return (i ? r.unshift(o) : r.push(o), o)
  }
}
const bt =
    (e) =>
    (t, n = We) => {
      ;(!pn || e === 'sp') && ei(e, (...i) => t(...i), n)
    },
  Ma = bt('bm'),
  wt = bt('m'),
  Ra = bt('bu'),
  Pa = bt('u'),
  Ye = bt('bum'),
  Go = bt('um'),
  La = bt('sp'),
  $a = bt('rtg'),
  Ia = bt('rtc')
function Oa(e, t = We) {
  ei('ec', e, t)
}
const Da = Symbol.for('v-ndc')
function Qi(e, t, n, i) {
  let r
  const o = n,
    s = se(e)
  if (s || ke(e)) {
    const a = s && Wt(e)
    let l = !1,
      d = !1
    ;(a && ((l = !Qe(e)), (d = kt(e)), (e = Zn(e))), (r = new Array(e.length)))
    for (let u = 0, p = e.length; u < p; u++)
      r[u] = t(l ? (d ? Dn($e(e[u])) : $e(e[u])) : e[u], u, void 0, o)
  } else if (typeof e == 'number') {
    r = new Array(e)
    for (let a = 0; a < e; a++) r[a] = t(a + 1, a, void 0, o)
  } else if (xe(e))
    if (e[Symbol.iterator]) r = Array.from(e, (a, l) => t(a, l, void 0, o))
    else {
      const a = Object.keys(e)
      r = new Array(a.length)
      for (let l = 0, d = a.length; l < d; l++) {
        const u = a[l]
        r[l] = t(e[u], u, l, o)
      }
    }
  else r = []
  return r
}
function er(e, t, n = {}, i, r) {
  if (qe.ce || (qe.parent && jt(qe.parent) && qe.parent.ce)) {
    const d = Object.keys(n).length > 0
    return (V(), Ne(Ee, null, [_e('slot', n, i && i())], d ? -2 : 64))
  }
  let o = e[t]
  ;(o && o._c && (o._d = !1), V())
  const s = o && Yo(o(n)),
    a = n.key || (s && s.key),
    l = Ne(
      Ee,
      { key: (a && !yt(a) ? a : `_${t}`) + (!s && i ? '_fb' : '') },
      s || (i ? i() : []),
      s && e._ === 1 ? 64 : -2
    )
  return (!r && l.scopeId && (l.slotScopeIds = [l.scopeId + '-s']), o && o._c && (o._d = !0), l)
}
function Yo(e) {
  return e.some((t) => (fn(t) ? !(t.type === De || (t.type === Ee && !Yo(t.children))) : !0))
    ? e
    : null
}
const Ri = (e) => (e ? (hs(e) ? sr(e) : Ri(e.parent)) : null),
  rn = Le(Object.create(null), {
    $: (e) => e,
    $el: (e) => e.vnode.el,
    $data: (e) => e.data,
    $props: (e) => e.props,
    $attrs: (e) => e.attrs,
    $slots: (e) => e.slots,
    $refs: (e) => e.refs,
    $parent: (e) => Ri(e.parent),
    $root: (e) => Ri(e.root),
    $host: (e) => e.ce,
    $emit: (e) => e.emit,
    $options: (e) => Zo(e),
    $forceUpdate: (e) =>
      e.f ||
      (e.f = () => {
        Zi(e.update)
      }),
    $nextTick: (e) => e.n || (e.n = Hn.bind(e.proxy)),
    $watch: (e) => rl.bind(e)
  }),
  di = (e, t) => e !== Te && !e.__isScriptSetup && ye(e, t),
  Na = {
    get({ _: e }, t) {
      if (t === '__v_skip') return !0
      const { ctx: n, setupState: i, data: r, props: o, accessCache: s, type: a, appContext: l } = e
      let d
      if (t[0] !== '$') {
        const y = s[t]
        if (y !== void 0)
          switch (y) {
            case 1:
              return i[t]
            case 2:
              return r[t]
            case 4:
              return n[t]
            case 3:
              return o[t]
          }
        else {
          if (di(i, t)) return ((s[t] = 1), i[t])
          if (r !== Te && ye(r, t)) return ((s[t] = 2), r[t])
          if ((d = e.propsOptions[0]) && ye(d, t)) return ((s[t] = 3), o[t])
          if (n !== Te && ye(n, t)) return ((s[t] = 4), n[t])
          Pi && (s[t] = 0)
        }
      }
      const u = rn[t]
      let p, m
      if (u) return (t === '$attrs' && Oe(e.attrs, 'get', ''), u(e))
      if ((p = a.__cssModules) && (p = p[t])) return p
      if (n !== Te && ye(n, t)) return ((s[t] = 4), n[t])
      if (((m = l.config.globalProperties), ye(m, t))) return m[t]
    },
    set({ _: e }, t, n) {
      const { data: i, setupState: r, ctx: o } = e
      return di(r, t)
        ? ((r[t] = n), !0)
        : i !== Te && ye(i, t)
          ? ((i[t] = n), !0)
          : ye(e.props, t) || (t[0] === '$' && t.slice(1) in e)
            ? !1
            : ((o[t] = n), !0)
    },
    has(
      {
        _: {
          data: e,
          setupState: t,
          accessCache: n,
          ctx: i,
          appContext: r,
          propsOptions: o,
          type: s
        }
      },
      a
    ) {
      let l, d
      return !!(
        n[a] ||
        (e !== Te && a[0] !== '$' && ye(e, a)) ||
        di(t, a) ||
        ((l = o[0]) && ye(l, a)) ||
        ye(i, a) ||
        ye(rn, a) ||
        ye(r.config.globalProperties, a) ||
        ((d = s.__cssModules) && d[a])
      )
    },
    defineProperty(e, t, n) {
      return (
        n.get != null ? (e._.accessCache[t] = 0) : ye(n, 'value') && this.set(e, t, n.value, null),
        Reflect.defineProperty(e, t, n)
      )
    }
  }
function Sr(e) {
  return se(e) ? e.reduce((t, n) => ((t[n] = null), t), {}) : e
}
let Pi = !0
function Fa(e) {
  const t = Zo(e),
    n = e.proxy,
    i = e.ctx
  ;((Pi = !1), t.beforeCreate && Tr(t.beforeCreate, e, 'bc'))
  const {
    data: r,
    computed: o,
    methods: s,
    watch: a,
    provide: l,
    inject: d,
    created: u,
    beforeMount: p,
    mounted: m,
    beforeUpdate: y,
    updated: C,
    activated: _,
    deactivated: F,
    beforeDestroy: E,
    beforeUnmount: S,
    destroyed: M,
    unmounted: b,
    render: W,
    renderTracked: j,
    renderTriggered: J,
    errorCaptured: z,
    serverPrefetch: T,
    expose: B,
    inheritAttrs: Y,
    components: O,
    directives: ie,
    filters: he
  } = t
  if ((d && Ha(d, i, null), s))
    for (const ue in s) {
      const fe = s[ue]
      le(fe) && (i[ue] = fe.bind(n))
    }
  if (r) {
    const ue = r.call(n, n)
    xe(ue) && (e.data = Gi(ue))
  }
  if (((Pi = !0), o))
    for (const ue in o) {
      const fe = o[ue],
        D = le(fe) ? fe.bind(n, n) : le(fe.get) ? fe.get.bind(n, n) : ct,
        G = !le(fe) && le(fe.set) ? fe.set.bind(n) : ct,
        ee = ge({ get: D, set: G })
      Object.defineProperty(i, ue, {
        enumerable: !0,
        configurable: !0,
        get: () => ee.value,
        set: (re) => (ee.value = re)
      })
    }
  if (a) for (const ue in a) Xo(a[ue], i, n, ue)
  if (l) {
    const ue = le(l) ? l.call(n) : l
    Reflect.ownKeys(ue).forEach((fe) => {
      Ua(fe, ue[fe])
    })
  }
  u && Tr(u, e, 'c')
  function ne(ue, fe) {
    se(fe) ? fe.forEach((D) => ue(D.bind(n))) : fe && ue(fe.bind(n))
  }
  if (
    (ne(Ma, p),
    ne(wt, m),
    ne(Ra, y),
    ne(Pa, C),
    ne(Ea, _),
    ne(ka, F),
    ne(Oa, z),
    ne(Ia, j),
    ne($a, J),
    ne(Ye, S),
    ne(Go, b),
    ne(La, T),
    se(B))
  )
    if (B.length) {
      const ue = e.exposed || (e.exposed = {})
      B.forEach((fe) => {
        Object.defineProperty(ue, fe, { get: () => n[fe], set: (D) => (n[fe] = D), enumerable: !0 })
      })
    } else e.exposed || (e.exposed = {})
  ;(W && e.render === ct && (e.render = W),
    Y != null && (e.inheritAttrs = Y),
    O && (e.components = O),
    ie && (e.directives = ie),
    T && Ko(e))
}
function Ha(e, t, n = ct) {
  se(e) && (e = Li(e))
  for (const i in e) {
    const r = e[i]
    let o
    ;(xe(r)
      ? 'default' in r
        ? (o = Ln(r.from || i, r.default, !0))
        : (o = Ln(r.from || i))
      : (o = Ln(r)),
      Pe(o)
        ? Object.defineProperty(t, i, {
            enumerable: !0,
            configurable: !0,
            get: () => o.value,
            set: (s) => (o.value = s)
          })
        : (t[i] = o))
  }
}
function Tr(e, t, n) {
  nt(se(e) ? e.map((i) => i.bind(t.proxy)) : e.bind(t.proxy), t, n)
}
function Xo(e, t, n, i) {
  let r = i.includes('.') ? cs(n, i) : () => n[i]
  if (ke(e)) {
    const o = t[e]
    le(o) && Re(r, o)
  } else if (le(e)) Re(r, e.bind(n))
  else if (xe(e))
    if (se(e)) e.forEach((o) => Xo(o, t, n, i))
    else {
      const o = le(e.handler) ? e.handler.bind(n) : t[e.handler]
      le(o) && Re(r, o, e)
    }
}
function Zo(e) {
  const t = e.type,
    { mixins: n, extends: i } = t,
    {
      mixins: r,
      optionsCache: o,
      config: { optionMergeStrategies: s }
    } = e.appContext,
    a = o.get(t)
  let l
  return (
    a
      ? (l = a)
      : !r.length && !n && !i
        ? (l = t)
        : ((l = {}), r.length && r.forEach((d) => zn(l, d, s, !0)), zn(l, t, s)),
    xe(t) && o.set(t, l),
    l
  )
}
function zn(e, t, n, i = !1) {
  const { mixins: r, extends: o } = t
  ;(o && zn(e, o, n, !0), r && r.forEach((s) => zn(e, s, n, !0)))
  for (const s in t)
    if (!(i && s === 'expose')) {
      const a = Ba[s] || (n && n[s])
      e[s] = a ? a(e[s], t[s]) : t[s]
    }
  return e
}
const Ba = {
  data: Er,
  props: kr,
  emits: kr,
  methods: Zt,
  computed: Zt,
  beforeCreate: He,
  created: He,
  beforeMount: He,
  mounted: He,
  beforeUpdate: He,
  updated: He,
  beforeDestroy: He,
  beforeUnmount: He,
  destroyed: He,
  unmounted: He,
  activated: He,
  deactivated: He,
  errorCaptured: He,
  serverPrefetch: He,
  components: Zt,
  directives: Zt,
  watch: Wa,
  provide: Er,
  inject: Va
}
function Er(e, t) {
  return t
    ? e
      ? function () {
          return Le(le(e) ? e.call(this, this) : e, le(t) ? t.call(this, this) : t)
        }
      : t
    : e
}
function Va(e, t) {
  return Zt(Li(e), Li(t))
}
function Li(e) {
  if (se(e)) {
    const t = {}
    for (let n = 0; n < e.length; n++) t[e[n]] = e[n]
    return t
  }
  return e
}
function He(e, t) {
  return e ? [...new Set([].concat(e, t))] : t
}
function Zt(e, t) {
  return e ? Le(Object.create(null), e, t) : t
}
function kr(e, t) {
  return e
    ? se(e) && se(t)
      ? [...new Set([...e, ...t])]
      : Le(Object.create(null), Sr(e), Sr(t ?? {}))
    : t
}
function Wa(e, t) {
  if (!e) return t
  if (!t) return e
  const n = Le(Object.create(null), e)
  for (const i in t) n[i] = He(e[i], t[i])
  return n
}
function Jo() {
  return {
    app: null,
    config: {
      isNativeTag: io,
      performance: !1,
      globalProperties: {},
      optionMergeStrategies: {},
      errorHandler: void 0,
      warnHandler: void 0,
      compilerOptions: {}
    },
    mixins: [],
    components: {},
    directives: {},
    provides: Object.create(null),
    optionsCache: new WeakMap(),
    propsCache: new WeakMap(),
    emitsCache: new WeakMap()
  }
}
let za = 0
function ja(e, t) {
  return function (i, r = null) {
    ;(le(i) || (i = Le({}, i)), r != null && !xe(r) && (r = null))
    const o = Jo(),
      s = new WeakSet(),
      a = []
    let l = !1
    const d = (o.app = {
      _uid: za++,
      _component: i,
      _props: r,
      _container: null,
      _context: o,
      _instance: null,
      version: El,
      get config() {
        return o.config
      },
      set config(u) {},
      use(u, ...p) {
        return (
          s.has(u) ||
            (u && le(u.install) ? (s.add(u), u.install(d, ...p)) : le(u) && (s.add(u), u(d, ...p))),
          d
        )
      },
      mixin(u) {
        return (o.mixins.includes(u) || o.mixins.push(u), d)
      },
      component(u, p) {
        return p ? ((o.components[u] = p), d) : o.components[u]
      },
      directive(u, p) {
        return p ? ((o.directives[u] = p), d) : o.directives[u]
      },
      mount(u, p, m) {
        if (!l) {
          const y = d._ceVNode || _e(i, r)
          return (
            (y.appContext = o),
            m === !0 ? (m = 'svg') : m === !1 && (m = void 0),
            e(y, u, m),
            (l = !0),
            (d._container = u),
            (u.__vue_app__ = d),
            sr(y.component)
          )
        }
      },
      onUnmount(u) {
        a.push(u)
      },
      unmount() {
        l && (nt(a, d._instance, 16), e(null, d._container), delete d._container.__vue_app__)
      },
      provide(u, p) {
        return ((o.provides[u] = p), d)
      },
      runWithContext(u) {
        const p = Ut
        Ut = d
        try {
          return u()
        } finally {
          Ut = p
        }
      }
    })
    return d
  }
}
let Ut = null
function Ua(e, t) {
  if (We) {
    let n = We.provides
    const i = We.parent && We.parent.provides
    ;(i === n && (n = We.provides = Object.create(i)), (n[e] = t))
  }
}
function Ln(e, t, n = !1) {
  const i = or()
  if (i || Ut) {
    let r = Ut
      ? Ut._context.provides
      : i
        ? i.parent == null || i.ce
          ? i.vnode.appContext && i.vnode.appContext.provides
          : i.parent.provides
        : void 0
    if (r && e in r) return r[e]
    if (arguments.length > 1) return n && le(t) ? t.call(i && i.proxy) : t
  }
}
const Qo = {},
  es = () => Object.create(Qo),
  ts = (e) => Object.getPrototypeOf(e) === Qo
function Ka(e, t, n, i = !1) {
  const r = {},
    o = es()
  ;((e.propsDefaults = Object.create(null)), ns(e, t, r, o))
  for (const s in e.propsOptions[0]) s in r || (r[s] = void 0)
  ;(n ? (e.props = i ? r : aa(r)) : e.type.props ? (e.props = r) : (e.props = o), (e.attrs = o))
}
function qa(e, t, n, i) {
  const {
      props: r,
      attrs: o,
      vnode: { patchFlag: s }
    } = e,
    a = me(r),
    [l] = e.propsOptions
  let d = !1
  if ((i || s > 0) && !(s & 16)) {
    if (s & 8) {
      const u = e.vnode.dynamicProps
      for (let p = 0; p < u.length; p++) {
        let m = u[p]
        if (ti(e.emitsOptions, m)) continue
        const y = t[m]
        if (l)
          if (ye(o, m)) y !== o[m] && ((o[m] = y), (d = !0))
          else {
            const C = Et(m)
            r[C] = $i(l, a, C, y, e, !1)
          }
        else y !== o[m] && ((o[m] = y), (d = !0))
      }
    }
  } else {
    ns(e, t, r, o) && (d = !0)
    let u
    for (const p in a)
      (!t || (!ye(t, p) && ((u = Mt(p)) === p || !ye(t, u)))) &&
        (l
          ? n && (n[p] !== void 0 || n[u] !== void 0) && (r[p] = $i(l, a, p, void 0, e, !0))
          : delete r[p])
    if (o !== a) for (const p in o) (!t || !ye(t, p)) && (delete o[p], (d = !0))
  }
  d && gt(e.attrs, 'set', '')
}
function ns(e, t, n, i) {
  const [r, o] = e.propsOptions
  let s = !1,
    a
  if (t)
    for (let l in t) {
      if (Jt(l)) continue
      const d = t[l]
      let u
      r && ye(r, (u = Et(l)))
        ? !o || !o.includes(u)
          ? (n[u] = d)
          : ((a || (a = {}))[u] = d)
        : ti(e.emitsOptions, l) || ((!(l in i) || d !== i[l]) && ((i[l] = d), (s = !0)))
    }
  if (o) {
    const l = me(n),
      d = a || Te
    for (let u = 0; u < o.length; u++) {
      const p = o[u]
      n[p] = $i(r, l, p, d[p], e, !ye(d, p))
    }
  }
  return s
}
function $i(e, t, n, i, r, o) {
  const s = e[n]
  if (s != null) {
    const a = ye(s, 'default')
    if (a && i === void 0) {
      const l = s.default
      if (s.type !== Function && !s.skipFactory && le(l)) {
        const { propsDefaults: d } = r
        if (n in d) i = d[n]
        else {
          const u = vn(r)
          ;((i = d[n] = l.call(null, t)), u())
        }
      } else i = l
      r.ce && r.ce._setProp(n, i)
    }
    s[0] && (o && !a ? (i = !1) : s[1] && (i === '' || i === Mt(n)) && (i = !0))
  }
  return i
}
const Ga = new WeakMap()
function is(e, t, n = !1) {
  const i = n ? Ga : t.propsCache,
    r = i.get(e)
  if (r) return r
  const o = e.props,
    s = {},
    a = []
  let l = !1
  if (!le(e)) {
    const u = (p) => {
      l = !0
      const [m, y] = is(p, t, !0)
      ;(Le(s, m), y && a.push(...y))
    }
    ;(!n && t.mixins.length && t.mixins.forEach(u),
      e.extends && u(e.extends),
      e.mixins && e.mixins.forEach(u))
  }
  if (!o && !l) return (xe(e) && i.set(e, Bt), Bt)
  if (se(o))
    for (let u = 0; u < o.length; u++) {
      const p = Et(o[u])
      Ar(p) && (s[p] = Te)
    }
  else if (o)
    for (const u in o) {
      const p = Et(u)
      if (Ar(p)) {
        const m = o[u],
          y = (s[p] = se(m) || le(m) ? { type: m } : Le({}, m)),
          C = y.type
        let _ = !1,
          F = !0
        if (se(C))
          for (let E = 0; E < C.length; ++E) {
            const S = C[E],
              M = le(S) && S.name
            if (M === 'Boolean') {
              _ = !0
              break
            } else M === 'String' && (F = !1)
          }
        else _ = le(C) && C.name === 'Boolean'
        ;((y[0] = _), (y[1] = F), (_ || ye(y, 'default')) && a.push(p))
      }
    }
  const d = [s, a]
  return (xe(e) && i.set(e, d), d)
}
function Ar(e) {
  return e[0] !== '$' && !Jt(e)
}
const tr = (e) => e === '_' || e === '_ctx' || e === '$stable',
  nr = (e) => (se(e) ? e.map(lt) : [lt(e)]),
  Ya = (e, t, n) => {
    if (t._n) return t
    const i = cn((...r) => nr(t(...r)), n)
    return ((i._c = !1), i)
  },
  rs = (e, t, n) => {
    const i = e._ctx
    for (const r in e) {
      if (tr(r)) continue
      const o = e[r]
      if (le(o)) t[r] = Ya(r, o, i)
      else if (o != null) {
        const s = nr(o)
        t[r] = () => s
      }
    }
  },
  os = (e, t) => {
    const n = nr(t)
    e.slots.default = () => n
  },
  ss = (e, t, n) => {
    for (const i in t) (n || !tr(i)) && (e[i] = t[i])
  },
  Xa = (e, t, n) => {
    const i = (e.slots = es())
    if (e.vnode.shapeFlag & 32) {
      const r = t._
      r ? (ss(i, t, n), n && co(i, '_', r, !0)) : rs(t, i)
    } else t && os(e, t)
  },
  Za = (e, t, n) => {
    const { vnode: i, slots: r } = e
    let o = !0,
      s = Te
    if (i.shapeFlag & 32) {
      const a = t._
      ;(a ? (n && a === 1 ? (o = !1) : ss(r, t, n)) : ((o = !t.$stable), rs(t, r)), (s = t))
    } else t && (os(e, t), (s = { default: 1 }))
    if (o) for (const a in r) !tr(a) && s[a] == null && delete r[a]
  },
  Be = fl
function Ja(e) {
  return Qa(e)
}
function Qa(e, t) {
  const n = Xn()
  n.__VUE__ = !0
  const {
      insert: i,
      remove: r,
      patchProp: o,
      createElement: s,
      createText: a,
      createComment: l,
      setText: d,
      setElementText: u,
      parentNode: p,
      nextSibling: m,
      setScopeId: y = ct,
      insertStaticContent: C
    } = e,
    _ = (c, f, g, w = null, h = null, v = null, P = void 0, I = null, N = !!f.dynamicChildren) => {
      if (c === f) return
      ;(c && !Ot(c, f) && ((w = ve(c)), re(c, h, v, !0), (c = null)),
        f.patchFlag === -2 && ((N = !1), (f.dynamicChildren = null)))
      const { type: L, ref: Q, shapeFlag: q } = f
      switch (L) {
        case ni:
          F(c, f, g, w)
          break
        case De:
          E(c, f, g, w)
          break
        case pi:
          c == null && S(f, g, w, P)
          break
        case Ee:
          O(c, f, g, w, h, v, P, I, N)
          break
        default:
          q & 1
            ? W(c, f, g, w, h, v, P, I, N)
            : q & 6
              ? ie(c, f, g, w, h, v, P, I, N)
              : (q & 64 || q & 128) && L.process(c, f, g, w, h, v, P, I, N, $)
      }
      Q != null && h
        ? nn(Q, c && c.ref, v, f || c, !f)
        : Q == null && c && c.ref != null && nn(c.ref, null, v, c, !0)
    },
    F = (c, f, g, w) => {
      if (c == null) i((f.el = a(f.children)), g, w)
      else {
        const h = (f.el = c.el)
        f.children !== c.children && d(h, f.children)
      }
    },
    E = (c, f, g, w) => {
      c == null ? i((f.el = l(f.children || '')), g, w) : (f.el = c.el)
    },
    S = (c, f, g, w) => {
      ;[c.el, c.anchor] = C(c.children, f, g, w, c.el, c.anchor)
    },
    M = ({ el: c, anchor: f }, g, w) => {
      let h
      for (; c && c !== f; ) ((h = m(c)), i(c, g, w), (c = h))
      i(f, g, w)
    },
    b = ({ el: c, anchor: f }) => {
      let g
      for (; c && c !== f; ) ((g = m(c)), r(c), (c = g))
      r(f)
    },
    W = (c, f, g, w, h, v, P, I, N) => {
      ;(f.type === 'svg' ? (P = 'svg') : f.type === 'math' && (P = 'mathml'),
        c == null ? j(f, g, w, h, v, P, I, N) : T(c, f, h, v, P, I, N))
    },
    j = (c, f, g, w, h, v, P, I) => {
      let N, L
      const { props: Q, shapeFlag: q, transition: te, dirs: ae } = c
      if (
        ((N = c.el = s(c.type, v, Q && Q.is, Q)),
        q & 8 ? u(N, c.children) : q & 16 && z(c.children, N, null, w, h, fi(c, v), P, I),
        ae && Rt(c, null, w, 'created'),
        J(N, c, c.scopeId, P, w),
        Q)
      ) {
        for (const Ce in Q) Ce !== 'value' && !Jt(Ce) && o(N, Ce, null, Q[Ce], v, w)
        ;('value' in Q && o(N, 'value', null, Q.value, v),
          (L = Q.onVnodeBeforeMount) && st(L, w, c))
      }
      ae && Rt(c, null, w, 'beforeMount')
      const pe = el(h, te)
      ;(pe && te.beforeEnter(N),
        i(N, f, g),
        ((L = Q && Q.onVnodeMounted) || pe || ae) &&
          Be(() => {
            ;(L && st(L, w, c), pe && te.enter(N), ae && Rt(c, null, w, 'mounted'))
          }, h))
    },
    J = (c, f, g, w, h) => {
      if ((g && y(c, g), w)) for (let v = 0; v < w.length; v++) y(c, w[v])
      if (h) {
        let v = h.subTree
        if (f === v || (ds(v.type) && (v.ssContent === f || v.ssFallback === f))) {
          const P = h.vnode
          J(c, P, P.scopeId, P.slotScopeIds, h.parent)
        }
      }
    },
    z = (c, f, g, w, h, v, P, I, N = 0) => {
      for (let L = N; L < c.length; L++) {
        const Q = (c[L] = I ? Ct(c[L]) : lt(c[L]))
        _(null, Q, f, g, w, h, v, P, I)
      }
    },
    T = (c, f, g, w, h, v, P) => {
      const I = (f.el = c.el)
      let { patchFlag: N, dynamicChildren: L, dirs: Q } = f
      N |= c.patchFlag & 16
      const q = c.props || Te,
        te = f.props || Te
      let ae
      if (
        (g && Pt(g, !1),
        (ae = te.onVnodeBeforeUpdate) && st(ae, g, f, c),
        Q && Rt(f, c, g, 'beforeUpdate'),
        g && Pt(g, !0),
        ((q.innerHTML && te.innerHTML == null) || (q.textContent && te.textContent == null)) &&
          u(I, ''),
        L
          ? B(c.dynamicChildren, L, I, g, w, fi(f, h), v)
          : P || fe(c, f, I, null, g, w, fi(f, h), v, !1),
        N > 0)
      ) {
        if (N & 16) Y(I, q, te, g, h)
        else if (
          (N & 2 && q.class !== te.class && o(I, 'class', null, te.class, h),
          N & 4 && o(I, 'style', q.style, te.style, h),
          N & 8)
        ) {
          const pe = f.dynamicProps
          for (let Ce = 0; Ce < pe.length; Ce++) {
            const be = pe[Ce],
              Ue = q[be],
              Ke = te[be]
            ;(Ke !== Ue || be === 'value') && o(I, be, Ue, Ke, h, g)
          }
        }
        N & 1 && c.children !== f.children && u(I, f.children)
      } else !P && L == null && Y(I, q, te, g, h)
      ;((ae = te.onVnodeUpdated) || Q) &&
        Be(() => {
          ;(ae && st(ae, g, f, c), Q && Rt(f, c, g, 'updated'))
        }, w)
    },
    B = (c, f, g, w, h, v, P) => {
      for (let I = 0; I < f.length; I++) {
        const N = c[I],
          L = f[I],
          Q = N.el && (N.type === Ee || !Ot(N, L) || N.shapeFlag & 198) ? p(N.el) : g
        _(N, L, Q, null, w, h, v, P, !0)
      }
    },
    Y = (c, f, g, w, h) => {
      if (f !== g) {
        if (f !== Te) for (const v in f) !Jt(v) && !(v in g) && o(c, v, f[v], null, h, w)
        for (const v in g) {
          if (Jt(v)) continue
          const P = g[v],
            I = f[v]
          P !== I && v !== 'value' && o(c, v, I, P, h, w)
        }
        'value' in g && o(c, 'value', f.value, g.value, h)
      }
    },
    O = (c, f, g, w, h, v, P, I, N) => {
      const L = (f.el = c ? c.el : a('')),
        Q = (f.anchor = c ? c.anchor : a(''))
      let { patchFlag: q, dynamicChildren: te, slotScopeIds: ae } = f
      ;(ae && (I = I ? I.concat(ae) : ae),
        c == null
          ? (i(L, g, w), i(Q, g, w), z(f.children || [], g, Q, h, v, P, I, N))
          : q > 0 && q & 64 && te && c.dynamicChildren
            ? (B(c.dynamicChildren, te, g, h, v, P, I),
              (f.key != null || (h && f === h.subTree)) && ir(c, f, !0))
            : fe(c, f, g, Q, h, v, P, I, N))
    },
    ie = (c, f, g, w, h, v, P, I, N) => {
      ;((f.slotScopeIds = I),
        c == null
          ? f.shapeFlag & 512
            ? h.ctx.activate(f, g, w, P, N)
            : he(f, g, w, h, v, P, N)
          : Me(c, f, N))
    },
    he = (c, f, g, w, h, v, P) => {
      const I = (c.component = bl(c, w, h))
      if ((Qn(c) && (I.ctx.renderer = $), wl(I, !1, P), I.asyncDep)) {
        if ((h && h.registerDep(I, ne, P), !c.el)) {
          const N = (I.subTree = _e(De))
          ;(E(null, N, f, g), (c.placeholder = N.el))
        }
      } else ne(I, c, f, g, h, v, P)
    },
    Me = (c, f, g) => {
      const w = (f.component = c.component)
      if (ul(c, f, g))
        if (w.asyncDep && !w.asyncResolved) {
          ue(w, f, g)
          return
        } else ((w.next = f), w.update())
      else ((f.el = c.el), (w.vnode = f))
    },
    ne = (c, f, g, w, h, v, P) => {
      const I = () => {
        if (c.isMounted) {
          let { next: q, bu: te, u: ae, parent: pe, vnode: Ce } = c
          {
            const rt = as(c)
            if (rt) {
              ;(q && ((q.el = Ce.el), ue(c, q, P)),
                rt.asyncDep.then(() => {
                  c.isUnmounted || I()
                }))
              return
            }
          }
          let be = q,
            Ue
          ;(Pt(c, !1),
            q ? ((q.el = Ce.el), ue(c, q, P)) : (q = Ce),
            te && oi(te),
            (Ue = q.props && q.props.onVnodeBeforeUpdate) && st(Ue, pe, q, Ce),
            Pt(c, !0))
          const Ke = Rr(c),
            it = c.subTree
          ;((c.subTree = Ke),
            _(it, Ke, p(it.el), ve(it), c, h, v),
            (q.el = Ke.el),
            be === null && dl(c, Ke.el),
            ae && Be(ae, h),
            (Ue = q.props && q.props.onVnodeUpdated) && Be(() => st(Ue, pe, q, Ce), h))
        } else {
          let q
          const { el: te, props: ae } = f,
            { bm: pe, m: Ce, parent: be, root: Ue, type: Ke } = c,
            it = jt(f)
          ;(Pt(c, !1),
            pe && oi(pe),
            !it && (q = ae && ae.onVnodeBeforeMount) && st(q, be, f),
            Pt(c, !0))
          {
            Ue.ce && Ue.ce._def.shadowRoot !== !1 && Ue.ce._injectChildStyle(Ke)
            const rt = (c.subTree = Rr(c))
            ;(_(null, rt, g, w, c, h, v), (f.el = rt.el))
          }
          if ((Ce && Be(Ce, h), !it && (q = ae && ae.onVnodeMounted))) {
            const rt = f
            Be(() => st(q, be, rt), h)
          }
          ;((f.shapeFlag & 256 || (be && jt(be.vnode) && be.vnode.shapeFlag & 256)) &&
            c.a &&
            Be(c.a, h),
            (c.isMounted = !0),
            (f = g = w = null))
        }
      }
      c.scope.on()
      const N = (c.effect = new go(I))
      c.scope.off()
      const L = (c.update = N.run.bind(N)),
        Q = (c.job = N.runIfDirty.bind(N))
      ;((Q.i = c), (Q.id = c.uid), (N.scheduler = () => Zi(Q)), Pt(c, !0), L())
    },
    ue = (c, f, g) => {
      f.component = c
      const w = c.vnode.props
      ;((c.vnode = f),
        (c.next = null),
        qa(c, f.props, w, g),
        Za(c, f.children, g),
        mt(),
        yr(c),
        vt())
    },
    fe = (c, f, g, w, h, v, P, I, N = !1) => {
      const L = c && c.children,
        Q = c ? c.shapeFlag : 0,
        q = f.children,
        { patchFlag: te, shapeFlag: ae } = f
      if (te > 0) {
        if (te & 128) {
          G(L, q, g, w, h, v, P, I, N)
          return
        } else if (te & 256) {
          D(L, q, g, w, h, v, P, I, N)
          return
        }
      }
      ae & 8
        ? (Q & 16 && Ae(L, h, v), q !== L && u(g, q))
        : Q & 16
          ? ae & 16
            ? G(L, q, g, w, h, v, P, I, N)
            : Ae(L, h, v, !0)
          : (Q & 8 && u(g, ''), ae & 16 && z(q, g, w, h, v, P, I, N))
    },
    D = (c, f, g, w, h, v, P, I, N) => {
      ;((c = c || Bt), (f = f || Bt))
      const L = c.length,
        Q = f.length,
        q = Math.min(L, Q)
      let te
      for (te = 0; te < q; te++) {
        const ae = (f[te] = N ? Ct(f[te]) : lt(f[te]))
        _(c[te], ae, g, null, h, v, P, I, N)
      }
      L > Q ? Ae(c, h, v, !0, !1, q) : z(f, g, w, h, v, P, I, N, q)
    },
    G = (c, f, g, w, h, v, P, I, N) => {
      let L = 0
      const Q = f.length
      let q = c.length - 1,
        te = Q - 1
      for (; L <= q && L <= te; ) {
        const ae = c[L],
          pe = (f[L] = N ? Ct(f[L]) : lt(f[L]))
        if (Ot(ae, pe)) _(ae, pe, g, null, h, v, P, I, N)
        else break
        L++
      }
      for (; L <= q && L <= te; ) {
        const ae = c[q],
          pe = (f[te] = N ? Ct(f[te]) : lt(f[te]))
        if (Ot(ae, pe)) _(ae, pe, g, null, h, v, P, I, N)
        else break
        ;(q--, te--)
      }
      if (L > q) {
        if (L <= te) {
          const ae = te + 1,
            pe = ae < Q ? f[ae].el : w
          for (; L <= te; ) (_(null, (f[L] = N ? Ct(f[L]) : lt(f[L])), g, pe, h, v, P, I, N), L++)
        }
      } else if (L > te) for (; L <= q; ) (re(c[L], h, v, !0), L++)
      else {
        const ae = L,
          pe = L,
          Ce = new Map()
        for (L = pe; L <= te; L++) {
          const Xe = (f[L] = N ? Ct(f[L]) : lt(f[L]))
          Xe.key != null && Ce.set(Xe.key, L)
        }
        let be,
          Ue = 0
        const Ke = te - pe + 1
        let it = !1,
          rt = 0
        const qt = new Array(Ke)
        for (L = 0; L < Ke; L++) qt[L] = 0
        for (L = ae; L <= q; L++) {
          const Xe = c[L]
          if (Ue >= Ke) {
            re(Xe, h, v, !0)
            continue
          }
          let ot
          if (Xe.key != null) ot = Ce.get(Xe.key)
          else
            for (be = pe; be <= te; be++)
              if (qt[be - pe] === 0 && Ot(Xe, f[be])) {
                ot = be
                break
              }
          ot === void 0
            ? re(Xe, h, v, !0)
            : ((qt[ot - pe] = L + 1),
              ot >= rt ? (rt = ot) : (it = !0),
              _(Xe, f[ot], g, null, h, v, P, I, N),
              Ue++)
        }
        const fr = it ? tl(qt) : Bt
        for (be = fr.length - 1, L = Ke - 1; L >= 0; L--) {
          const Xe = pe + L,
            ot = f[Xe],
            pr = f[Xe + 1],
            hr = Xe + 1 < Q ? pr.el || pr.placeholder : w
          qt[L] === 0
            ? _(null, ot, g, hr, h, v, P, I, N)
            : it && (be < 0 || L !== fr[be] ? ee(ot, g, hr, 2) : be--)
        }
      }
    },
    ee = (c, f, g, w, h = null) => {
      const { el: v, type: P, transition: I, children: N, shapeFlag: L } = c
      if (L & 6) {
        ee(c.component.subTree, f, g, w)
        return
      }
      if (L & 128) {
        c.suspense.move(f, g, w)
        return
      }
      if (L & 64) {
        P.move(c, f, g, $)
        return
      }
      if (P === Ee) {
        i(v, f, g)
        for (let q = 0; q < N.length; q++) ee(N[q], f, g, w)
        i(c.anchor, f, g)
        return
      }
      if (P === pi) {
        M(c, f, g)
        return
      }
      if (w !== 2 && L & 1 && I)
        if (w === 0) (I.beforeEnter(v), i(v, f, g), Be(() => I.enter(v), h))
        else {
          const { leave: q, delayLeave: te, afterLeave: ae } = I,
            pe = () => {
              c.ctx.isUnmounted ? r(v) : i(v, f, g)
            },
            Ce = () => {
              ;(v._isLeaving && v[ht](!0),
                q(v, () => {
                  ;(pe(), ae && ae())
                }))
            }
          te ? te(v, pe, Ce) : Ce()
        }
      else i(v, f, g)
    },
    re = (c, f, g, w = !1, h = !1) => {
      const {
        type: v,
        props: P,
        ref: I,
        children: N,
        dynamicChildren: L,
        shapeFlag: Q,
        patchFlag: q,
        dirs: te,
        cacheIndex: ae
      } = c
      if (
        (q === -2 && (h = !1),
        I != null && (mt(), nn(I, null, g, c, !0), vt()),
        ae != null && (f.renderCache[ae] = void 0),
        Q & 256)
      ) {
        f.ctx.deactivate(c)
        return
      }
      const pe = Q & 1 && te,
        Ce = !jt(c)
      let be
      if ((Ce && (be = P && P.onVnodeBeforeUnmount) && st(be, f, c), Q & 6)) oe(c.component, g, w)
      else {
        if (Q & 128) {
          c.suspense.unmount(g, w)
          return
        }
        ;(pe && Rt(c, null, f, 'beforeUnmount'),
          Q & 64
            ? c.type.remove(c, f, g, $, w)
            : L && !L.hasOnce && (v !== Ee || (q > 0 && q & 64))
              ? Ae(L, f, g, !1, !0)
              : ((v === Ee && q & 384) || (!h && Q & 16)) && Ae(N, f, g),
          w && X(c))
      }
      ;((Ce && (be = P && P.onVnodeUnmounted)) || pe) &&
        Be(() => {
          ;(be && st(be, f, c), pe && Rt(c, null, f, 'unmounted'))
        }, g)
    },
    X = (c) => {
      const { type: f, el: g, anchor: w, transition: h } = c
      if (f === Ee) {
        de(g, w)
        return
      }
      if (f === pi) {
        b(c)
        return
      }
      const v = () => {
        ;(r(g), h && !h.persisted && h.afterLeave && h.afterLeave())
      }
      if (c.shapeFlag & 1 && h && !h.persisted) {
        const { leave: P, delayLeave: I } = h,
          N = () => P(g, v)
        I ? I(c.el, v, N) : N()
      } else v()
    },
    de = (c, f) => {
      let g
      for (; c !== f; ) ((g = m(c)), r(c), (c = g))
      r(f)
    },
    oe = (c, f, g) => {
      const { bum: w, scope: h, job: v, subTree: P, um: I, m: N, a: L } = c
      ;(Mr(N),
        Mr(L),
        w && oi(w),
        h.stop(),
        v && ((v.flags |= 8), re(P, c, f, g)),
        I && Be(I, f),
        Be(() => {
          c.isUnmounted = !0
        }, f))
    },
    Ae = (c, f, g, w = !1, h = !1, v = 0) => {
      for (let P = v; P < c.length; P++) re(c[P], f, g, w, h)
    },
    ve = (c) => {
      if (c.shapeFlag & 6) return ve(c.component.subTree)
      if (c.shapeFlag & 128) return c.suspense.next()
      const f = m(c.anchor || c.el),
        g = f && f[No]
      return g ? m(g) : f
    }
  let R = !1
  const x = (c, f, g) => {
      ;(c == null
        ? f._vnode && re(f._vnode, null, null, !0)
        : _(f._vnode || null, c, f, null, null, null, g),
        (f._vnode = c),
        R || ((R = !0), yr(), Io(), (R = !1)))
    },
    $ = { p: _, um: re, m: ee, r: X, mt: he, mc: z, pc: fe, pbc: B, n: ve, o: e }
  return { render: x, hydrate: void 0, createApp: ja(x) }
}
function fi({ type: e, props: t }, n) {
  return (n === 'svg' && e === 'foreignObject') ||
    (n === 'mathml' && e === 'annotation-xml' && t && t.encoding && t.encoding.includes('html'))
    ? void 0
    : n
}
function Pt({ effect: e, job: t }, n) {
  n ? ((e.flags |= 32), (t.flags |= 4)) : ((e.flags &= -33), (t.flags &= -5))
}
function el(e, t) {
  return (!e || (e && !e.pendingBranch)) && t && !t.persisted
}
function ir(e, t, n = !1) {
  const i = e.children,
    r = t.children
  if (se(i) && se(r))
    for (let o = 0; o < i.length; o++) {
      const s = i[o]
      let a = r[o]
      ;(a.shapeFlag & 1 &&
        !a.dynamicChildren &&
        ((a.patchFlag <= 0 || a.patchFlag === 32) && ((a = r[o] = Ct(r[o])), (a.el = s.el)),
        !n && a.patchFlag !== -2 && ir(s, a)),
        a.type === ni && a.patchFlag !== -1 && (a.el = s.el),
        a.type === De && !a.el && (a.el = s.el))
    }
}
function tl(e) {
  const t = e.slice(),
    n = [0]
  let i, r, o, s, a
  const l = e.length
  for (i = 0; i < l; i++) {
    const d = e[i]
    if (d !== 0) {
      if (((r = n[n.length - 1]), e[r] < d)) {
        ;((t[i] = r), n.push(i))
        continue
      }
      for (o = 0, s = n.length - 1; o < s; )
        ((a = (o + s) >> 1), e[n[a]] < d ? (o = a + 1) : (s = a))
      d < e[n[o]] && (o > 0 && (t[i] = n[o - 1]), (n[o] = i))
    }
  }
  for (o = n.length, s = n[o - 1]; o-- > 0; ) ((n[o] = s), (s = t[s]))
  return n
}
function as(e) {
  const t = e.subTree.component
  if (t) return t.asyncDep && !t.asyncResolved ? t : as(t)
}
function Mr(e) {
  if (e) for (let t = 0; t < e.length; t++) e[t].flags |= 8
}
const nl = Symbol.for('v-scx'),
  il = () => Ln(nl)
function Re(e, t, n) {
  return ls(e, t, n)
}
function ls(e, t, n = Te) {
  const { immediate: i, deep: r, flush: o, once: s } = n,
    a = Le({}, n),
    l = (t && i) || (!t && o !== 'post')
  let d
  if (pn) {
    if (o === 'sync') {
      const y = il()
      d = y.__watcherHandles || (y.__watcherHandles = [])
    } else if (!l) {
      const y = () => {}
      return ((y.stop = ct), (y.resume = ct), (y.pause = ct), y)
    }
  }
  const u = We
  a.call = (y, C, _) => nt(y, u, C, _)
  let p = !1
  ;(o === 'post'
    ? (a.scheduler = (y) => {
        Be(y, u && u.suspense)
      })
    : o !== 'sync' &&
      ((p = !0),
      (a.scheduler = (y, C) => {
        C ? y() : Zi(y)
      })),
    (a.augmentJob = (y) => {
      ;(t && (y.flags |= 4), p && ((y.flags |= 2), u && ((y.id = u.uid), (y.i = u))))
    }))
  const m = ya(e, t, a)
  return (pn && (d ? d.push(m) : l && m()), m)
}
function rl(e, t, n) {
  const i = this.proxy,
    r = ke(e) ? (e.includes('.') ? cs(i, e) : () => i[e]) : e.bind(i, i)
  let o
  le(t) ? (o = t) : ((o = t.handler), (n = t))
  const s = vn(this),
    a = ls(r, o.bind(i), n)
  return (s(), a)
}
function cs(e, t) {
  const n = t.split('.')
  return () => {
    let i = e
    for (let r = 0; r < n.length && i; r++) i = i[n[r]]
    return i
  }
}
const ol = (e, t) =>
  t === 'modelValue' || t === 'model-value'
    ? e.modelModifiers
    : e[`${t}Modifiers`] || e[`${Et(t)}Modifiers`] || e[`${Mt(t)}Modifiers`]
function sl(e, t, ...n) {
  if (e.isUnmounted) return
  const i = e.vnode.props || Te
  let r = n
  const o = t.startsWith('update:'),
    s = o && ol(i, t.slice(7))
  s && (s.trim && (r = n.map((u) => (ke(u) ? u.trim() : u))), s.number && (r = n.map(Ls)))
  let a,
    l = i[(a = ri(t))] || i[(a = ri(Et(t)))]
  ;(!l && o && (l = i[(a = ri(Mt(t)))]), l && nt(l, e, 6, r))
  const d = i[a + 'Once']
  if (d) {
    if (!e.emitted) e.emitted = {}
    else if (e.emitted[a]) return
    ;((e.emitted[a] = !0), nt(d, e, 6, r))
  }
}
const al = new WeakMap()
function us(e, t, n = !1) {
  const i = n ? al : t.emitsCache,
    r = i.get(e)
  if (r !== void 0) return r
  const o = e.emits
  let s = {},
    a = !1
  if (!le(e)) {
    const l = (d) => {
      const u = us(d, t, !0)
      u && ((a = !0), Le(s, u))
    }
    ;(!n && t.mixins.length && t.mixins.forEach(l),
      e.extends && l(e.extends),
      e.mixins && e.mixins.forEach(l))
  }
  return !o && !a
    ? (xe(e) && i.set(e, null), null)
    : (se(o) ? o.forEach((l) => (s[l] = null)) : Le(s, o), xe(e) && i.set(e, s), s)
}
function ti(e, t) {
  return !e || !qn(t)
    ? !1
    : ((t = t.slice(2).replace(/Once$/, '')),
      ye(e, t[0].toLowerCase() + t.slice(1)) || ye(e, Mt(t)) || ye(e, t))
}
function Rr(e) {
  const {
      type: t,
      vnode: n,
      proxy: i,
      withProxy: r,
      propsOptions: [o],
      slots: s,
      attrs: a,
      emit: l,
      render: d,
      renderCache: u,
      props: p,
      data: m,
      setupState: y,
      ctx: C,
      inheritAttrs: _
    } = e,
    F = Bn(e)
  let E, S
  try {
    if (n.shapeFlag & 4) {
      const b = r || i,
        W = b
      ;((E = lt(d.call(W, b, u, p, y, m, C))), (S = a))
    } else {
      const b = t
      ;((E = lt(b.length > 1 ? b(p, { attrs: a, slots: s, emit: l }) : b(p, null))),
        (S = t.props ? a : ll(a)))
    }
  } catch (b) {
    ;((on.length = 0), Jn(b, e, 1), (E = _e(De)))
  }
  let M = E
  if (S && _ !== !1) {
    const b = Object.keys(S),
      { shapeFlag: W } = M
    b.length && W & 7 && (o && b.some(Bi) && (S = cl(S, o)), (M = At(M, S, !1, !0)))
  }
  return (
    n.dirs && ((M = At(M, null, !1, !0)), (M.dirs = M.dirs ? M.dirs.concat(n.dirs) : n.dirs)),
    n.transition && un(M, n.transition),
    (E = M),
    Bn(F),
    E
  )
}
const ll = (e) => {
    let t
    for (const n in e) (n === 'class' || n === 'style' || qn(n)) && ((t || (t = {}))[n] = e[n])
    return t
  },
  cl = (e, t) => {
    const n = {}
    for (const i in e) (!Bi(i) || !(i.slice(9) in t)) && (n[i] = e[i])
    return n
  }
function ul(e, t, n) {
  const { props: i, children: r, component: o } = e,
    { props: s, children: a, patchFlag: l } = t,
    d = o.emitsOptions
  if (t.dirs || t.transition) return !0
  if (n && l >= 0) {
    if (l & 1024) return !0
    if (l & 16) return i ? Pr(i, s, d) : !!s
    if (l & 8) {
      const u = t.dynamicProps
      for (let p = 0; p < u.length; p++) {
        const m = u[p]
        if (s[m] !== i[m] && !ti(d, m)) return !0
      }
    }
  } else
    return (r || a) && (!a || !a.$stable) ? !0 : i === s ? !1 : i ? (s ? Pr(i, s, d) : !0) : !!s
  return !1
}
function Pr(e, t, n) {
  const i = Object.keys(t)
  if (i.length !== Object.keys(e).length) return !0
  for (let r = 0; r < i.length; r++) {
    const o = i[r]
    if (t[o] !== e[o] && !ti(n, o)) return !0
  }
  return !1
}
function dl({ vnode: e, parent: t }, n) {
  for (; t; ) {
    const i = t.subTree
    if ((i.suspense && i.suspense.activeBranch === e && (i.el = e.el), i === e))
      (((e = t.vnode).el = n), (t = t.parent))
    else break
  }
}
const ds = (e) => e.__isSuspense
function fl(e, t) {
  t && t.pendingBranch ? (se(e) ? t.effects.push(...e) : t.effects.push(e)) : _a(e)
}
const Ee = Symbol.for('v-fgt'),
  ni = Symbol.for('v-txt'),
  De = Symbol.for('v-cmt'),
  pi = Symbol.for('v-stc'),
  on = []
let Ze = null
function V(e = !1) {
  on.push((Ze = e ? null : []))
}
function pl() {
  ;(on.pop(), (Ze = on[on.length - 1] || null))
}
let dn = 1
function jn(e, t = !1) {
  ;((dn += e), e < 0 && Ze && t && (Ze.hasOnce = !0))
}
function fs(e) {
  return ((e.dynamicChildren = dn > 0 ? Ze || Bt : null), pl(), dn > 0 && Ze && Ze.push(e), e)
}
function Z(e, t, n, i, r, o) {
  return fs(k(e, t, n, i, r, o, !0))
}
function Ne(e, t, n, i, r) {
  return fs(_e(e, t, n, i, r, !0))
}
function fn(e) {
  return e ? e.__v_isVNode === !0 : !1
}
function Ot(e, t) {
  return e.type === t.type && e.key === t.key
}
const ps = ({ key: e }) => e ?? null,
  $n = ({ ref: e, ref_key: t, ref_for: n }) => (
    typeof e == 'number' && (e = '' + e),
    e != null ? (ke(e) || Pe(e) || le(e) ? { i: qe, r: e, k: t, f: !!n } : e) : null
  )
function k(e, t = null, n = null, i = 0, r = null, o = e === Ee ? 0 : 1, s = !1, a = !1) {
  const l = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e,
    props: t,
    key: t && ps(t),
    ref: t && $n(t),
    scopeId: Do,
    slotScopeIds: null,
    children: n,
    component: null,
    suspense: null,
    ssContent: null,
    ssFallback: null,
    dirs: null,
    transition: null,
    el: null,
    anchor: null,
    target: null,
    targetStart: null,
    targetAnchor: null,
    staticCount: 0,
    shapeFlag: o,
    patchFlag: i,
    dynamicProps: r,
    dynamicChildren: null,
    appContext: null,
    ctx: qe
  }
  return (
    a ? (rr(l, n), o & 128 && e.normalize(l)) : n && (l.shapeFlag |= ke(n) ? 8 : 16),
    dn > 0 && !s && Ze && (l.patchFlag > 0 || o & 6) && l.patchFlag !== 32 && Ze.push(l),
    l
  )
}
const _e = hl
function hl(e, t = null, n = null, i = 0, r = null, o = !1) {
  if (((!e || e === Da) && (e = De), fn(e))) {
    const a = At(e, t, !0)
    return (
      n && rr(a, n),
      dn > 0 && !o && Ze && (a.shapeFlag & 6 ? (Ze[Ze.indexOf(e)] = a) : Ze.push(a)),
      (a.patchFlag = -2),
      a
    )
  }
  if ((Sl(e) && (e = e.__vccOpts), t)) {
    t = gl(t)
    let { class: a, style: l } = t
    ;(a && !ke(a) && (t.class = ze(a)),
      xe(l) && (Xi(l) && !se(l) && (l = Le({}, l)), (t.style = ut(l))))
  }
  const s = ke(e) ? 1 : ds(e) ? 128 : Fo(e) ? 64 : xe(e) ? 4 : le(e) ? 2 : 0
  return k(e, t, n, i, r, s, o, !0)
}
function gl(e) {
  return e ? (Xi(e) || ts(e) ? Le({}, e) : e) : null
}
function At(e, t, n = !1, i = !1) {
  const { props: r, ref: o, patchFlag: s, children: a, transition: l } = e,
    d = t ? ml(r || {}, t) : r,
    u = {
      __v_isVNode: !0,
      __v_skip: !0,
      type: e.type,
      props: d,
      key: d && ps(d),
      ref: t && t.ref ? (n && o ? (se(o) ? o.concat($n(t)) : [o, $n(t)]) : $n(t)) : o,
      scopeId: e.scopeId,
      slotScopeIds: e.slotScopeIds,
      children: a,
      target: e.target,
      targetStart: e.targetStart,
      targetAnchor: e.targetAnchor,
      staticCount: e.staticCount,
      shapeFlag: e.shapeFlag,
      patchFlag: t && e.type !== Ee ? (s === -1 ? 16 : s | 16) : s,
      dynamicProps: e.dynamicProps,
      dynamicChildren: e.dynamicChildren,
      appContext: e.appContext,
      dirs: e.dirs,
      transition: l,
      component: e.component,
      suspense: e.suspense,
      ssContent: e.ssContent && At(e.ssContent),
      ssFallback: e.ssFallback && At(e.ssFallback),
      placeholder: e.placeholder,
      el: e.el,
      anchor: e.anchor,
      ctx: e.ctx,
      ce: e.ce
    }
  return (l && i && un(u, l.clone(u)), u)
}
function Un(e = ' ', t = 0) {
  return _e(ni, null, e, t)
}
function we(e = '', t = !1) {
  return t ? (V(), Ne(De, null, e)) : _e(De, null, e)
}
function lt(e) {
  return e == null || typeof e == 'boolean'
    ? _e(De)
    : se(e)
      ? _e(Ee, null, e.slice())
      : fn(e)
        ? Ct(e)
        : _e(ni, null, String(e))
}
function Ct(e) {
  return (e.el === null && e.patchFlag !== -1) || e.memo ? e : At(e)
}
function rr(e, t) {
  let n = 0
  const { shapeFlag: i } = e
  if (t == null) t = null
  else if (se(t)) n = 16
  else if (typeof t == 'object')
    if (i & 65) {
      const r = t.default
      r && (r._c && (r._d = !1), rr(e, r()), r._c && (r._d = !0))
      return
    } else {
      n = 32
      const r = t._
      !r && !ts(t)
        ? (t._ctx = qe)
        : r === 3 && qe && (qe.slots._ === 1 ? (t._ = 1) : ((t._ = 2), (e.patchFlag |= 1024)))
    }
  else
    le(t)
      ? ((t = { default: t, _ctx: qe }), (n = 32))
      : ((t = String(t)), i & 64 ? ((n = 16), (t = [Un(t)])) : (n = 8))
  ;((e.children = t), (e.shapeFlag |= n))
}
function ml(...e) {
  const t = {}
  for (let n = 0; n < e.length; n++) {
    const i = e[n]
    for (const r in i)
      if (r === 'class') t.class !== i.class && (t.class = ze([t.class, i.class]))
      else if (r === 'style') t.style = ut([t.style, i.style])
      else if (qn(r)) {
        const o = t[r],
          s = i[r]
        s && o !== s && !(se(o) && o.includes(s)) && (t[r] = o ? [].concat(o, s) : s)
      } else r !== '' && (t[r] = i[r])
  }
  return t
}
function st(e, t, n, i = null) {
  nt(e, t, 7, [n, i])
}
const vl = Jo()
let yl = 0
function bl(e, t, n) {
  const i = e.type,
    r = (t ? t.appContext : e.appContext) || vl,
    o = {
      uid: yl++,
      vnode: e,
      type: i,
      parent: t,
      appContext: r,
      root: null,
      next: null,
      subTree: null,
      effect: null,
      update: null,
      job: null,
      scope: new Bs(!0),
      render: null,
      proxy: null,
      exposed: null,
      exposeProxy: null,
      withProxy: null,
      provides: t ? t.provides : Object.create(r.provides),
      ids: t ? t.ids : ['', 0, 0],
      accessCache: null,
      renderCache: [],
      components: null,
      directives: null,
      propsOptions: is(i, r),
      emitsOptions: us(i, r),
      emit: null,
      emitted: null,
      propsDefaults: Te,
      inheritAttrs: i.inheritAttrs,
      ctx: Te,
      data: Te,
      props: Te,
      attrs: Te,
      slots: Te,
      refs: Te,
      setupState: Te,
      setupContext: null,
      suspense: n,
      suspenseId: n ? n.pendingId : 0,
      asyncDep: null,
      asyncResolved: !1,
      isMounted: !1,
      isUnmounted: !1,
      isDeactivated: !1,
      bc: null,
      c: null,
      bm: null,
      m: null,
      bu: null,
      u: null,
      um: null,
      bum: null,
      da: null,
      a: null,
      rtg: null,
      rtc: null,
      ec: null,
      sp: null
    }
  return (
    (o.ctx = { _: o }),
    (o.root = t ? t.root : o),
    (o.emit = sl.bind(null, o)),
    e.ce && e.ce(o),
    o
  )
}
let We = null
const or = () => We || qe
let Kn, Ii
{
  const e = Xn(),
    t = (n, i) => {
      let r
      return (
        (r = e[n]) || (r = e[n] = []),
        r.push(i),
        (o) => {
          r.length > 1 ? r.forEach((s) => s(o)) : r[0](o)
        }
      )
    }
  ;((Kn = t('__VUE_INSTANCE_SETTERS__', (n) => (We = n))),
    (Ii = t('__VUE_SSR_SETTERS__', (n) => (pn = n))))
}
const vn = (e) => {
    const t = We
    return (
      Kn(e),
      e.scope.on(),
      () => {
        ;(e.scope.off(), Kn(t))
      }
    )
  },
  Lr = () => {
    ;(We && We.scope.off(), Kn(null))
  }
function hs(e) {
  return e.vnode.shapeFlag & 4
}
let pn = !1
function wl(e, t = !1, n = !1) {
  t && Ii(t)
  const { props: i, children: r } = e.vnode,
    o = hs(e)
  ;(Ka(e, i, o, t), Xa(e, r, n || t))
  const s = o ? _l(e, t) : void 0
  return (t && Ii(!1), s)
}
function _l(e, t) {
  const n = e.type
  ;((e.accessCache = Object.create(null)), (e.proxy = new Proxy(e.ctx, Na)))
  const { setup: i } = n
  if (i) {
    mt()
    const r = (e.setupContext = i.length > 1 ? Cl(e) : null),
      o = vn(e),
      s = mn(i, e, 0, [e.props, r]),
      a = oo(s)
    if ((vt(), o(), (a || e.sp) && !jt(e) && Ko(e), a)) {
      if ((s.then(Lr, Lr), t))
        return s
          .then((l) => {
            $r(e, l)
          })
          .catch((l) => {
            Jn(l, e, 0)
          })
      e.asyncDep = s
    } else $r(e, s)
  } else gs(e)
}
function $r(e, t, n) {
  ;(le(t)
    ? e.type.__ssrInlineRender
      ? (e.ssrRender = t)
      : (e.render = t)
    : xe(t) && (e.setupState = Ro(t)),
    gs(e))
}
function gs(e, t, n) {
  const i = e.type
  e.render || (e.render = i.render || ct)
  {
    const r = vn(e)
    mt()
    try {
      Fa(e)
    } finally {
      ;(vt(), r())
    }
  }
}
const xl = {
  get(e, t) {
    return (Oe(e, 'get', ''), e[t])
  }
}
function Cl(e) {
  const t = (n) => {
    e.exposed = n || {}
  }
  return { attrs: new Proxy(e.attrs, xl), slots: e.slots, emit: e.emit, expose: t }
}
function sr(e) {
  return e.exposed
    ? e.exposeProxy ||
        (e.exposeProxy = new Proxy(Ro(la(e.exposed)), {
          get(t, n) {
            if (n in t) return t[n]
            if (n in rn) return rn[n](e)
          },
          has(t, n) {
            return n in t || n in rn
          }
        }))
    : e.proxy
}
function Sl(e) {
  return le(e) && '__vccOpts' in e
}
const ge = (e, t) => ma(e, t, pn)
function Tl(e, t, n) {
  try {
    jn(-1)
    const i = arguments.length
    return i === 2
      ? xe(t) && !se(t)
        ? fn(t)
          ? _e(e, null, [t])
          : _e(e, t)
        : _e(e, null, t)
      : (i > 3 ? (n = Array.prototype.slice.call(arguments, 2)) : i === 3 && fn(n) && (n = [n]),
        _e(e, t, n))
  } finally {
    jn(1)
  }
}
const El = '3.5.22'
/**
 * @vue/runtime-dom v3.5.22
 * (c) 2018-present Yuxi (Evan) You and Vue contributors
 * @license MIT
 **/ let Oi
const Ir = typeof window < 'u' && window.trustedTypes
if (Ir)
  try {
    Oi = Ir.createPolicy('vue', { createHTML: (e) => e })
  } catch {}
const ms = Oi ? (e) => Oi.createHTML(e) : (e) => e,
  kl = 'http://www.w3.org/2000/svg',
  Al = 'http://www.w3.org/1998/Math/MathML',
  pt = typeof document < 'u' ? document : null,
  Or = pt && pt.createElement('template'),
  Ml = {
    insert: (e, t, n) => {
      t.insertBefore(e, n || null)
    },
    remove: (e) => {
      const t = e.parentNode
      t && t.removeChild(e)
    },
    createElement: (e, t, n, i) => {
      const r =
        t === 'svg'
          ? pt.createElementNS(kl, e)
          : t === 'mathml'
            ? pt.createElementNS(Al, e)
            : n
              ? pt.createElement(e, { is: n })
              : pt.createElement(e)
      return (
        e === 'select' && i && i.multiple != null && r.setAttribute('multiple', i.multiple),
        r
      )
    },
    createText: (e) => pt.createTextNode(e),
    createComment: (e) => pt.createComment(e),
    setText: (e, t) => {
      e.nodeValue = t
    },
    setElementText: (e, t) => {
      e.textContent = t
    },
    parentNode: (e) => e.parentNode,
    nextSibling: (e) => e.nextSibling,
    querySelector: (e) => pt.querySelector(e),
    setScopeId(e, t) {
      e.setAttribute(t, '')
    },
    insertStaticContent(e, t, n, i, r, o) {
      const s = n ? n.previousSibling : t.lastChild
      if (r && (r === o || r.nextSibling))
        for (; t.insertBefore(r.cloneNode(!0), n), !(r === o || !(r = r.nextSibling)); );
      else {
        Or.innerHTML = ms(
          i === 'svg' ? `<svg>${e}</svg>` : i === 'mathml' ? `<math>${e}</math>` : e
        )
        const a = Or.content
        if (i === 'svg' || i === 'mathml') {
          const l = a.firstChild
          for (; l.firstChild; ) a.appendChild(l.firstChild)
          a.removeChild(l)
        }
        t.insertBefore(a, n)
      }
      return [s ? s.nextSibling : t.firstChild, n ? n.previousSibling : t.lastChild]
    }
  },
  _t = 'transition',
  Yt = 'animation',
  hn = Symbol('_vtc'),
  vs = {
    name: String,
    type: String,
    css: { type: Boolean, default: !0 },
    duration: [String, Number, Object],
    enterFromClass: String,
    enterActiveClass: String,
    enterToClass: String,
    appearFromClass: String,
    appearActiveClass: String,
    appearToClass: String,
    leaveFromClass: String,
    leaveActiveClass: String,
    leaveToClass: String
  },
  Rl = Le({}, Vo, vs),
  Pl = (e) => ((e.displayName = 'Transition'), (e.props = Rl), e),
  ys = Pl((e, { slots: t }) => Tl(Ta, Ll(e), t)),
  Lt = (e, t = []) => {
    se(e) ? e.forEach((n) => n(...t)) : e && e(...t)
  },
  Dr = (e) => (e ? (se(e) ? e.some((t) => t.length > 1) : e.length > 1) : !1)
function Ll(e) {
  const t = {}
  for (const O in e) O in vs || (t[O] = e[O])
  if (e.css === !1) return t
  const {
      name: n = 'v',
      type: i,
      duration: r,
      enterFromClass: o = `${n}-enter-from`,
      enterActiveClass: s = `${n}-enter-active`,
      enterToClass: a = `${n}-enter-to`,
      appearFromClass: l = o,
      appearActiveClass: d = s,
      appearToClass: u = a,
      leaveFromClass: p = `${n}-leave-from`,
      leaveActiveClass: m = `${n}-leave-active`,
      leaveToClass: y = `${n}-leave-to`
    } = e,
    C = $l(r),
    _ = C && C[0],
    F = C && C[1],
    {
      onBeforeEnter: E,
      onEnter: S,
      onEnterCancelled: M,
      onLeave: b,
      onLeaveCancelled: W,
      onBeforeAppear: j = E,
      onAppear: J = S,
      onAppearCancelled: z = M
    } = t,
    T = (O, ie, he, Me) => {
      ;((O._enterCancelled = Me), $t(O, ie ? u : a), $t(O, ie ? d : s), he && he())
    },
    B = (O, ie) => {
      ;((O._isLeaving = !1), $t(O, p), $t(O, y), $t(O, m), ie && ie())
    },
    Y = (O) => (ie, he) => {
      const Me = O ? J : S,
        ne = () => T(ie, O, he)
      ;(Lt(Me, [ie, ne]),
        Nr(() => {
          ;($t(ie, O ? l : o), ft(ie, O ? u : a), Dr(Me) || Fr(ie, i, _, ne))
        }))
    }
  return Le(t, {
    onBeforeEnter(O) {
      ;(Lt(E, [O]), ft(O, o), ft(O, s))
    },
    onBeforeAppear(O) {
      ;(Lt(j, [O]), ft(O, l), ft(O, d))
    },
    onEnter: Y(!1),
    onAppear: Y(!0),
    onLeave(O, ie) {
      O._isLeaving = !0
      const he = () => B(O, ie)
      ;(ft(O, p),
        O._enterCancelled ? (ft(O, m), Vr(O)) : (Vr(O), ft(O, m)),
        Nr(() => {
          O._isLeaving && ($t(O, p), ft(O, y), Dr(b) || Fr(O, i, F, he))
        }),
        Lt(b, [O, he]))
    },
    onEnterCancelled(O) {
      ;(T(O, !1, void 0, !0), Lt(M, [O]))
    },
    onAppearCancelled(O) {
      ;(T(O, !0, void 0, !0), Lt(z, [O]))
    },
    onLeaveCancelled(O) {
      ;(B(O), Lt(W, [O]))
    }
  })
}
function $l(e) {
  if (e == null) return null
  if (xe(e)) return [hi(e.enter), hi(e.leave)]
  {
    const t = hi(e)
    return [t, t]
  }
}
function hi(e) {
  return $s(e)
}
function ft(e, t) {
  ;(t.split(/\s+/).forEach((n) => n && e.classList.add(n)), (e[hn] || (e[hn] = new Set())).add(t))
}
function $t(e, t) {
  t.split(/\s+/).forEach((i) => i && e.classList.remove(i))
  const n = e[hn]
  n && (n.delete(t), n.size || (e[hn] = void 0))
}
function Nr(e) {
  requestAnimationFrame(() => {
    requestAnimationFrame(e)
  })
}
let Il = 0
function Fr(e, t, n, i) {
  const r = (e._endId = ++Il),
    o = () => {
      r === e._endId && i()
    }
  if (n != null) return setTimeout(o, n)
  const { type: s, timeout: a, propCount: l } = Ol(e, t)
  if (!s) return i()
  const d = s + 'end'
  let u = 0
  const p = () => {
      ;(e.removeEventListener(d, m), o())
    },
    m = (y) => {
      y.target === e && ++u >= l && p()
    }
  ;(setTimeout(() => {
    u < l && p()
  }, a + 1),
    e.addEventListener(d, m))
}
function Ol(e, t) {
  const n = window.getComputedStyle(e),
    i = (C) => (n[C] || '').split(', '),
    r = i(`${_t}Delay`),
    o = i(`${_t}Duration`),
    s = Hr(r, o),
    a = i(`${Yt}Delay`),
    l = i(`${Yt}Duration`),
    d = Hr(a, l)
  let u = null,
    p = 0,
    m = 0
  t === _t
    ? s > 0 && ((u = _t), (p = s), (m = o.length))
    : t === Yt
      ? d > 0 && ((u = Yt), (p = d), (m = l.length))
      : ((p = Math.max(s, d)),
        (u = p > 0 ? (s > d ? _t : Yt) : null),
        (m = u ? (u === _t ? o.length : l.length) : 0))
  const y = u === _t && /\b(?:transform|all)(?:,|$)/.test(i(`${_t}Property`).toString())
  return { type: u, timeout: p, propCount: m, hasTransform: y }
}
function Hr(e, t) {
  for (; e.length < t.length; ) e = e.concat(e)
  return Math.max(...t.map((n, i) => Br(n) + Br(e[i])))
}
function Br(e) {
  return e === 'auto' ? 0 : Number(e.slice(0, -1).replace(',', '.')) * 1e3
}
function Vr(e) {
  return (e ? e.ownerDocument : document).body.offsetHeight
}
function Dl(e, t, n) {
  const i = e[hn]
  ;(i && (t = (t ? [t, ...i] : [...i]).join(' ')),
    t == null ? e.removeAttribute('class') : n ? e.setAttribute('class', t) : (e.className = t))
}
const Wr = Symbol('_vod'),
  Nl = Symbol('_vsh'),
  Fl = Symbol(''),
  Hl = /(?:^|;)\s*display\s*:/
function Bl(e, t, n) {
  const i = e.style,
    r = ke(n)
  let o = !1
  if (n && !r) {
    if (t)
      if (ke(t))
        for (const s of t.split(';')) {
          const a = s.slice(0, s.indexOf(':')).trim()
          n[a] == null && In(i, a, '')
        }
      else for (const s in t) n[s] == null && In(i, s, '')
    for (const s in n) (s === 'display' && (o = !0), In(i, s, n[s]))
  } else if (r) {
    if (t !== n) {
      const s = i[Fl]
      ;(s && (n += ';' + s), (i.cssText = n), (o = Hl.test(n)))
    }
  } else t && e.removeAttribute('style')
  Wr in e && ((e[Wr] = o ? i.display : ''), e[Nl] && (i.display = 'none'))
}
const zr = /\s*!important$/
function In(e, t, n) {
  if (se(n)) n.forEach((i) => In(e, t, i))
  else if ((n == null && (n = ''), t.startsWith('--'))) e.setProperty(t, n)
  else {
    const i = Vl(e, t)
    zr.test(n) ? e.setProperty(Mt(i), n.replace(zr, ''), 'important') : (e[i] = n)
  }
}
const jr = ['Webkit', 'Moz', 'ms'],
  gi = {}
function Vl(e, t) {
  const n = gi[t]
  if (n) return n
  let i = Et(t)
  if (i !== 'filter' && i in e) return (gi[t] = i)
  i = lo(i)
  for (let r = 0; r < jr.length; r++) {
    const o = jr[r] + i
    if (o in e) return (gi[t] = o)
  }
  return t
}
const Ur = 'http://www.w3.org/1999/xlink'
function Kr(e, t, n, i, r, o = Hs(t)) {
  i && t.startsWith('xlink:')
    ? n == null
      ? e.removeAttributeNS(Ur, t.slice(6, t.length))
      : e.setAttributeNS(Ur, t, n)
    : n == null || (o && !uo(n))
      ? e.removeAttribute(t)
      : e.setAttribute(t, o ? '' : yt(n) ? String(n) : n)
}
function qr(e, t, n, i, r) {
  if (t === 'innerHTML' || t === 'textContent') {
    n != null && (e[t] = t === 'innerHTML' ? ms(n) : n)
    return
  }
  const o = e.tagName
  if (t === 'value' && o !== 'PROGRESS' && !o.includes('-')) {
    const a = o === 'OPTION' ? e.getAttribute('value') || '' : e.value,
      l = n == null ? (e.type === 'checkbox' ? 'on' : '') : String(n)
    ;((a !== l || !('_value' in e)) && (e.value = l),
      n == null && e.removeAttribute(t),
      (e._value = n))
    return
  }
  let s = !1
  if (n === '' || n == null) {
    const a = typeof e[t]
    a === 'boolean'
      ? (n = uo(n))
      : n == null && a === 'string'
        ? ((n = ''), (s = !0))
        : a === 'number' && ((n = 0), (s = !0))
  }
  try {
    e[t] = n
  } catch {}
  s && e.removeAttribute(r || t)
}
function Wl(e, t, n, i) {
  e.addEventListener(t, n, i)
}
function zl(e, t, n, i) {
  e.removeEventListener(t, n, i)
}
const Gr = Symbol('_vei')
function jl(e, t, n, i, r = null) {
  const o = e[Gr] || (e[Gr] = {}),
    s = o[t]
  if (i && s) s.value = i
  else {
    const [a, l] = Ul(t)
    if (i) {
      const d = (o[t] = Gl(i, r))
      Wl(e, a, d, l)
    } else s && (zl(e, a, s, l), (o[t] = void 0))
  }
}
const Yr = /(?:Once|Passive|Capture)$/
function Ul(e) {
  let t
  if (Yr.test(e)) {
    t = {}
    let i
    for (; (i = e.match(Yr)); )
      ((e = e.slice(0, e.length - i[0].length)), (t[i[0].toLowerCase()] = !0))
  }
  return [e[2] === ':' ? e.slice(3) : Mt(e.slice(2)), t]
}
let mi = 0
const Kl = Promise.resolve(),
  ql = () => mi || (Kl.then(() => (mi = 0)), (mi = Date.now()))
function Gl(e, t) {
  const n = (i) => {
    if (!i._vts) i._vts = Date.now()
    else if (i._vts <= n.attached) return
    nt(Yl(i, n.value), t, 5, [i])
  }
  return ((n.value = e), (n.attached = ql()), n)
}
function Yl(e, t) {
  if (se(t)) {
    const n = e.stopImmediatePropagation
    return (
      (e.stopImmediatePropagation = () => {
        ;(n.call(e), (e._stopped = !0))
      }),
      t.map((i) => (r) => !r._stopped && i && i(r))
    )
  } else return t
}
const Xr = (e) =>
    e.charCodeAt(0) === 111 &&
    e.charCodeAt(1) === 110 &&
    e.charCodeAt(2) > 96 &&
    e.charCodeAt(2) < 123,
  Xl = (e, t, n, i, r, o) => {
    const s = r === 'svg'
    t === 'class'
      ? Dl(e, i, s)
      : t === 'style'
        ? Bl(e, n, i)
        : qn(t)
          ? Bi(t) || jl(e, t, n, i, o)
          : (
                t[0] === '.'
                  ? ((t = t.slice(1)), !0)
                  : t[0] === '^'
                    ? ((t = t.slice(1)), !1)
                    : Zl(e, t, i, s)
              )
            ? (qr(e, t, i),
              !e.tagName.includes('-') &&
                (t === 'value' || t === 'checked' || t === 'selected') &&
                Kr(e, t, i, s, o, t !== 'value'))
            : e._isVueCE && (/[A-Z]/.test(t) || !ke(i))
              ? qr(e, Et(t), i, o, t)
              : (t === 'true-value'
                  ? (e._trueValue = i)
                  : t === 'false-value' && (e._falseValue = i),
                Kr(e, t, i, s))
  }
function Zl(e, t, n, i) {
  if (i) return !!(t === 'innerHTML' || t === 'textContent' || (t in e && Xr(t) && le(n)))
  if (
    t === 'spellcheck' ||
    t === 'draggable' ||
    t === 'translate' ||
    t === 'autocorrect' ||
    t === 'form' ||
    (t === 'list' && e.tagName === 'INPUT') ||
    (t === 'type' && e.tagName === 'TEXTAREA')
  )
    return !1
  if (t === 'width' || t === 'height') {
    const r = e.tagName
    if (r === 'IMG' || r === 'VIDEO' || r === 'CANVAS' || r === 'SOURCE') return !1
  }
  return Xr(t) && ke(n) ? !1 : t in e
}
const Jl = ['ctrl', 'shift', 'alt', 'meta'],
  Ql = {
    stop: (e) => e.stopPropagation(),
    prevent: (e) => e.preventDefault(),
    self: (e) => e.target !== e.currentTarget,
    ctrl: (e) => !e.ctrlKey,
    shift: (e) => !e.shiftKey,
    alt: (e) => !e.altKey,
    meta: (e) => !e.metaKey,
    left: (e) => 'button' in e && e.button !== 0,
    middle: (e) => 'button' in e && e.button !== 1,
    right: (e) => 'button' in e && e.button !== 2,
    exact: (e, t) => Jl.some((n) => e[`${n}Key`] && !t.includes(n))
  },
  et = (e, t) => {
    const n = e._withMods || (e._withMods = {}),
      i = t.join('.')
    return (
      n[i] ||
      (n[i] = (r, ...o) => {
        for (let s = 0; s < t.length; s++) {
          const a = Ql[t[s]]
          if (a && a(r, t)) return
        }
        return e(r, ...o)
      })
    )
  },
  ec = {
    esc: 'escape',
    space: ' ',
    up: 'arrow-up',
    left: 'arrow-left',
    right: 'arrow-right',
    down: 'arrow-down',
    delete: 'backspace'
  },
  tc = (e, t) => {
    const n = e._withKeys || (e._withKeys = {}),
      i = t.join('.')
    return (
      n[i] ||
      (n[i] = (r) => {
        if (!('key' in r)) return
        const o = Mt(r.key)
        if (t.some((s) => s === o || ec[s] === o)) return e(r)
      })
    )
  },
  nc = Le({ patchProp: Xl }, Ml)
let Zr
function ic() {
  return Zr || (Zr = Ja(nc))
}
const rc = (...e) => {
  const t = ic().createApp(...e),
    { mount: n } = t
  return (
    (t.mount = (i) => {
      const r = sc(i)
      if (!r) return
      const o = t._component
      ;(!le(o) && !o.render && !o.template && (o.template = r.innerHTML),
        r.nodeType === 1 && (r.textContent = ''))
      const s = n(r, !1, oc(r))
      return (
        r instanceof Element && (r.removeAttribute('v-cloak'), r.setAttribute('data-v-app', '')),
        s
      )
    }),
    t
  )
}
function oc(e) {
  if (e instanceof SVGElement) return 'svg'
  if (typeof MathMLElement == 'function' && e instanceof MathMLElement) return 'mathml'
}
function sc(e) {
  return ke(e) ? document.querySelector(e) : e
}
const Di = K('zh-CN'),
  ac = {
    'zh-CN': {
      setting: '设置',
      general: '常规',
      idleDisplay: '待机自动展示',
      idleDisplayHint: '空闲后打开小小博物馆；对话、视频播放、打印期间不计时',
      idleTarget: '展示内容',
      idleTargetDetail: '首个文物详情',
      idleTargetGroup: '首个文物分类组（默认）',
      idleTargetExplore: '探索',
      idleMinutes: '待机等待时间（分钟）',
      idleMinutesHint: '最少 1 分钟，最多 360 分钟，默认 15 分钟',
      guideDebugPanel: '调试面板',
      guideDebugPanelHint: '在支持调试的页面显示调试面板，默认隐藏',
      device: '设备',
      printer: '3D打印机',
      test: '测试',
      about: '关于',
      startup: '开机自动启动',
      startupHint: '登录 Windows 后自动启动客户端',
      startupUnavailable: '请在已安装的 Windows 客户端中设置',
      automatic: '自动检测并更新',
      automaticHint: '启动后及运行期间自动检查并下载更新',
      autoCheckInterval: '自动检查间隔',
      autoCheckIntervalHint: '按分钟设置，最少 1 分钟，最多 360 分钟',
      viewportBackground: '视口背景图片',
      viewportBackgroundHint: '用于测试不同视口背景效果',
      viewportBackgroundModes: {
        off: '透明',
        simulation: '模拟空间',
        white: '纯白（默认）',
        black: '纯黑',
        blackboard: '黑板绿'
      },
      language: '语言',
      textSize: '文字大小',
      textSizeHint: '调整客户端界面的文字显示大小',
      textSizes: { small: '小', standard: '标准', large: '大' },
      volume: '系统音量',
      networkStatus: '网络状态',
      connected: '已连接',
      disconnected: '未连接',
      connectionTypes: { wifi: 'Wi-Fi', ethernet: '有线网络', other: '其他网络', offline: '离线' },
      macAddress: 'MAC 地址',
      systemSettingUnavailable: '此设备不支持该项系统调节',
      restartRequired: '客户端功能已更新，请完全退出并重新启动后再试',
      version: '当前版本',
      serial: '序列号',
      check: '检查更新',
      checkCooldown: '{seconds} 秒后可检查',
      checking: '正在检查…',
      install: '重启并安装',
      quit: '退出应用',
      reset: '重置设置',
      clearCache: '清除缓存',
      clearingCache: '正在清理…',
      cacheCleared: '缓存已清除；再次查看藏品时将重新下载',
      clearCacheHint:
        '清理应用缓存及下载的藏品模型、图片与打印文件，保留登录、设备配置和个人设置。',
      resetting: '正在重置…',
      resetComplete: '设置已恢复为默认值',
      resetPartial: '部分设置无法重置，请检查设备支持情况后重试',
      loading: '正在读取…',
      error: '操作失败，请稍后重试',
      unavailable: '桌面功能不可用',
      newVersion: '新版本',
      progress: '下载进度',
      open: '展开菜单',
      close: '收起菜单',
      navigation: '主菜单',
      menu: [
        '首页',
        '实物展陈',
        '历史主题',
        '代表人物',
        '小小博物馆',
        '游乐岛',
        '游戏龙虎榜',
        '主题片段',
        '央博-知识库',
        '设置'
      ],
      statuses: {
        idle: '尚未检查更新',
        'recovery-pending': '存在未完成的升级恢复，请先完成恢复或联系管理员',
        checking: '正在检查更新',
        available: '发现新版本',
        downloading: '正在下载更新',
        downloaded: '更新已下载，可以重启安装',
        installing: '正在准备升级，请稍候',
        'up-to-date': '当前已是最新版本',
        unavailable: '更新功能暂不可用',
        error: '更新失败，请重试'
      }
    },
    'zh-TW': {
      setting: '設定',
      general: '一般',
      idleDisplay: '待機自動展示',
      idleDisplayHint: '閒置後開啟小小博物館；對話、影片播放、列印期間不計時',
      idleTarget: '展示內容',
      idleTargetDetail: '首個文物詳情',
      idleTargetGroup: '首個文物分類組（預設）',
      idleTargetExplore: '探索',
      idleMinutes: '待機等待時間（分鐘）',
      idleMinutesHint: '最少 1 分鐘，最多 360 分鐘，預設 15 分鐘',
      guideDebugPanel: '除錯面板',
      guideDebugPanelHint: '在支援除錯的頁面顯示除錯面板，預設隱藏',
      device: '裝置',
      printer: '3D印表機',
      test: '測試',
      about: '關於',
      startup: '開機自動啟動',
      startupHint: '登入 Windows 後自動啟動用戶端',
      startupUnavailable: '請在已安裝的 Windows 用戶端中設定',
      automatic: '自動偵測並更新',
      automaticHint: '啟動後及執行期間自動檢查並下載更新',
      autoCheckInterval: '自動檢查間隔',
      autoCheckIntervalHint: '以分鐘設定，最少 1 分鐘，最多 360 分鐘',
      viewportBackground: '視口背景圖片',
      viewportBackgroundHint: '用於測試不同視口背景效果',
      viewportBackgroundModes: {
        off: '透明',
        simulation: '模擬空間',
        white: '純白（預設）',
        black: '純黑',
        blackboard: '黑板綠'
      },
      language: '語言',
      textSize: '文字大小',
      textSizeHint: '調整用戶端介面的文字顯示大小',
      textSizes: { small: '小', standard: '標準', large: '大' },
      volume: '系統音量',
      networkStatus: '網路狀態',
      connected: '已連線',
      disconnected: '未連線',
      connectionTypes: { wifi: 'Wi-Fi', ethernet: '有線網路', other: '其他網路', offline: '離線' },
      macAddress: 'MAC 位址',
      systemSettingUnavailable: '此裝置不支援此系統調節',
      restartRequired: '用戶端功能已更新，請完全結束並重新啟動後再試',
      version: '目前版本',
      serial: '序號',
      check: '檢查更新',
      checkCooldown: '{seconds} 秒後可檢查',
      checking: '正在檢查…',
      install: '重新啟動並安裝',
      quit: '結束應用程式',
      reset: '重設設定',
      clearCache: '清除快取',
      clearingCache: '正在清理…',
      cacheCleared: '快取已清除；再次查看藏品時將重新下載',
      clearCacheHint:
        '清理應用快取及下載的藏品模型、圖片與列印檔案，保留登入、裝置設定和個人設定。',
      resetting: '正在重設…',
      resetComplete: '設定已恢復為預設值',
      resetPartial: '部分設定無法重設，請檢查裝置支援情況後再試',
      loading: '正在讀取…',
      error: '操作失敗，請稍後再試',
      unavailable: '桌面功能無法使用',
      newVersion: '新版本',
      progress: '下載進度',
      open: '展開選單',
      close: '收合選單',
      navigation: '主選單',
      menu: [
        '首頁',
        '實物展陳',
        '歷史主題',
        '代表人物',
        '小小博物館',
        '遊樂島',
        '遊戲龍虎榜',
        '主題片段',
        '央博-知識庫',
        '設定'
      ],
      statuses: {
        idle: '尚未檢查更新',
        'recovery-pending': '上次升級尚待恢復，請先完成恢復或聯絡管理員',
        checking: '正在檢查更新',
        available: '發現新版本',
        downloading: '正在下載更新',
        downloaded: '更新已下載，可以重新啟動安裝',
        installing: '正在準備升級，請稍候',
        'up-to-date': '目前已是最新版本',
        unavailable: '更新功能暫時無法使用',
        error: '更新失敗，請重試'
      }
    },
    en: {
      setting: 'Settings',
      general: 'General',
      idleDisplay: 'Idle museum display',
      idleDisplayHint:
        'Open the Little Museum after inactivity. Timing pauses during conversations, playback and printing.',
      idleTarget: 'Display content',
      idleTargetDetail: 'First artifact details',
      idleTargetGroup: 'First artifact category group (default)',
      idleTargetExplore: 'Explore',
      idleMinutes: 'Idle delay (minutes)',
      idleMinutesHint: 'From 1 to 360 minutes; default 15',
      guideDebugPanel: 'Debug panel',
      guideDebugPanelHint: 'Show the debug panel on supported pages. Hidden by default.',
      device: 'Device',
      printer: '3D Printer',
      test: 'Test',
      about: 'About',
      startup: 'Launch at startup',
      startupHint: 'Start the app when you sign in to Windows',
      startupUnavailable: 'Available in the installed Windows app',
      automatic: 'Automatic updates',
      automaticHint: 'Automatically check for and download updates',
      autoCheckInterval: 'Automatic check interval',
      autoCheckIntervalHint: 'In minutes, from 1 to 360',
      viewportBackground: 'Viewport background image',
      viewportBackgroundHint: 'Test the viewport against different backgrounds',
      viewportBackgroundModes: {
        off: 'Transparent',
        simulation: 'Simulated space',
        white: 'Pure white (default)',
        black: 'Pure black',
        blackboard: 'Blackboard green'
      },
      language: 'Language',
      textSize: 'Text size',
      textSizeHint: 'Adjust text throughout the client interface',
      textSizes: { small: 'Small', standard: 'Standard', large: 'Large' },
      volume: 'System volume',
      networkStatus: 'Network status',
      connected: 'Connected',
      disconnected: 'Disconnected',
      connectionTypes: { wifi: 'Wi-Fi', ethernet: 'Ethernet', other: 'Other', offline: 'Offline' },
      macAddress: 'MAC address',
      systemSettingUnavailable: 'This system control is unavailable on this device',
      restartRequired: 'The client was updated. Quit it completely and restart, then try again.',
      version: 'Current version',
      serial: 'Serial number',
      check: 'Check for updates',
      checkCooldown: 'Check again in {seconds}s',
      checking: 'Checking…',
      install: 'Restart and install',
      quit: 'Quit application',
      reset: 'Reset settings',
      clearCache: 'Clear cache',
      clearingCache: 'Clearing…',
      cacheCleared: 'Cache cleared. Collections will download again when opened.',
      clearCacheHint:
        'Removes app cache and downloaded collection assets. Keeps sign-in, device configuration and preferences.',
      resetting: 'Resetting…',
      resetComplete: 'Settings restored to defaults',
      resetPartial: 'Some settings could not be reset. Check device support and try again.',
      loading: 'Loading…',
      error: 'Something went wrong. Please try again.',
      unavailable: 'Desktop features unavailable',
      newVersion: 'New version',
      progress: 'Download progress',
      open: 'Open menu',
      close: 'Close menu',
      navigation: 'Main menu',
      menu: [
        'Home',
        'Physical Exhibits',
        'History',
        'People',
        'Little Museum',
        'Play Island',
        'Game Leaderboard',
        'Theme Clips',
        'Knowledge Base',
        'Settings'
      ],
      statuses: {
        idle: 'Updates have not been checked',
        'recovery-pending':
          'A previous upgrade is awaiting recovery. Complete recovery or contact your administrator.',
        checking: 'Checking for updates',
        available: 'An update is available',
        downloading: 'Downloading update',
        downloaded: 'Update ready to install',
        installing: 'Preparing to install…',
        'up-to-date': 'You are up to date',
        unavailable: 'Updates unavailable',
        error: 'Update failed. Please try again.'
      }
    }
  }
ge(() => ac[Di.value])
const Jr = {
  '拖动瓷片靠近对应缺口，吸附后松手': [
    '拖動瓷片靠近對應缺口，吸附後鬆手',
    'Drag a shard near its matching gap, then release when it snaps into place.'
  ],
  娃娃机: ['娃娃機', 'Claw arcade'],
  三角钢琴: ['三角鋼琴', 'Grand piano'],
  钢琴键盘: ['鋼琴鍵盤', 'Piano keyboard'],
  已到达钢琴旁: ['已到達鋼琴旁', 'At the piano'],
  弹奏: ['彈奏', 'Play'],
  '正在准备琴音…': ['正在準備琴音…', 'Preparing piano sounds…'],
  琴音加载失败: ['琴音載入失敗', 'Piano sounds could not be loaded'],
  投币: ['投幣', 'Insert coin'],
  正在装入扭蛋: ['正在裝入扭蛋', 'Loading capsules'],
  '无法显示扭蛋机，请返回游乐岛': [
    '無法顯示扭蛋機，請返回遊樂島',
    'Capsule machine unavailable. Return to the island.'
  ],
  拖动金币投入币口: ['拖動金幣投入幣口', 'Drag the gold coin into the slot'],
  投币中: ['投幣中', 'Inserting coin'],
  正在出球: ['正在出球', 'Releasing capsule'],
  扭蛋沿滑道滚下: ['扭蛋沿滑道滾下', 'Capsule rolling down the spiral'],
  扭蛋已落入取球盘: ['扭蛋已落入取球盤', 'Capsule landed in the tray'],
  镜头回到原位: ['鏡頭回到原位', 'Returning to your view'],
  扭蛋正在打开: ['扭蛋正在打開', 'Opening capsule'],
  拖动可旋转藏品: ['拖動可旋轉藏品', 'Drag to rotate the exhibit'],
  扭蛋机: ['扭蛋機', 'Capsule arcade'],
  文物修理铺: ['文物修理舖', 'Restoration studio'],
  文博游乐岛: ['文博遊樂島', 'Museum Play Island'],
  '轻点任意位置散步，点店铺前往': [
    '輕點任意位置散步，點店舖前往',
    'Tap anywhere to walk or a shop to visit'
  ],
  正在前往目的地: ['正在前往目的地', 'Walking…'],
  已到达设施门口: ['已到達設施門口', 'At the entrance'],
  '进入{name}': ['進入{name}', 'Enter {name}'],
  选择游乐设施: ['選擇遊樂設施', 'Choose an attraction'],
  返回小岛: ['返回小島', 'Back to island'],
  琥珀小熊: ['琥珀小熊', 'Amber bear'],
  青玉小熊: ['青玉小熊', 'Jade bear'],
  丁香小熊: ['丁香小熊', 'Lilac bear'],
  '差一点，再试一次': ['差一點，再試一次', 'So close! Try again'],
  试试另一处缺口: ['試試另一處缺口', 'Try another gap'],
  青花瓶修复完成: ['青花瓶修復完成', 'Porcelain vase restored'],
  奖球正在落下: ['獎球正在落下', 'Filling the prize tray'],
  '左右拖动摇杆，按下抓取': [
    '左右拖動搖桿，按下抓取',
    'Move the stick left or right, then press Grab'
  ],
  弹开: ['彈開', 'Burst'],
  奖球正在弹开: ['獎球正在彈開', 'Capsules scattering'],
  吹气: ['吹氣', 'Blow'],
  气流正在吹起奖球: ['氣流正在吹起獎球', 'Air is lifting the capsules'],
  抓爪下降中: ['抓爪下降中', 'Lowering the claw'],
  抓爪合拢中: ['抓爪合攏中', 'Closing the claw'],
  抓爪上升中: ['抓爪上升中', 'Raising the claw'],
  奖球正在送往取物口: ['獎球正在送往取物口', 'Carrying the capsule to the chute'],
  奖球正在落入取物口: ['獎球正在落入取物口', 'Dropping the capsule into the chute'],
  奖球正在打开: ['獎球正在打開', 'Opening the capsule'],
  '抓到{name}了': ['抓到{name}了', 'You caught {name}'],
  '这次抓空了，试着瞄准奖球中心': [
    '這次抓空了，試著瞄準獎球中心',
    'Missed. Try aiming at the center of a capsule.'
  ],
  '本局已抓到 {count} 个奖品': ['本局已抓到 {count} 個獎品', 'Prizes this session: {count}'],
  '无法显示娃娃机，请返回游乐岛': [
    '無法顯示娃娃機，請返回遊樂島',
    'Claw machine unavailable. Return to the island.'
  ],
  灯塔摆件: ['燈塔擺件', 'Lighthouse'],
  薄荷帆船: ['薄荷帆船', 'Mint sailboat'],
  海盐小熊: ['海鹽小熊', 'Sea salt bear'],
  星星罗盘: ['星星羅盤', 'Star compass'],
  再试一次: ['再試一次', 'Try again'],
  继续抓取: ['繼續抓取', 'Keep playing'],
  '转动旋钮，再打开掉落的扭蛋': [
    '轉動旋鈕，再打開掉落的扭蛋',
    'Turn the dial, then open your capsule'
  ],
  '先选一块瓷片，再点瓶身上对应的缺口': [
    '先選一塊瓷片，再點瓶身上對應的缺口',
    'Select a shard, then tap its matching gap'
  ],
  打开扭蛋: ['打開扭蛋', 'Open capsule'],
  青花瓶: ['青花瓶', 'Porcelain vase'],
  '缺口 {n}': ['缺口 {n}', 'Gap {n}'],
  '瓷片 {n}': ['瓷片 {n}', 'Shard {n}'],
  再玩一次: ['再玩一次', 'Play again'],
  抓取: ['抓取', 'Grab'],
  转动旋钮: ['轉動旋鈕', 'Turn dial'],
  返回: ['返回', 'Back'],
  画笔: ['畫筆', 'Brush'],
  宣纸: ['宣紙', 'Xuan paper'],
  收回宣纸: ['收回宣紙', 'Roll up paper'],
  擦除: ['擦除', 'Clear ink'],
  关闭画笔: ['關閉畫筆', 'Turn off brush'],
  关闭: ['關閉', 'Close'],
  '返 回': ['返 回', 'Back'],
  返回主页: ['返回首頁', 'Back to home'],
  内容详情: ['內容詳情', 'Content details'],
  暂无内容: ['暫無內容', 'No content available'],
  '内容加载失败，请关闭后重试。': [
    '內容載入失敗，請關閉後重試。',
    'Content could not be loaded. Close and try again.'
  ],
  弹窗操作: ['視窗操作', 'Dialog actions'],
  关闭弹窗: ['關閉視窗', 'Close dialog'],
  缩小: ['縮小', 'Exit fullscreen'],
  全屏: ['全螢幕', 'Fullscreen'],
  敬请期待: ['敬請期待', 'Coming soon'],
  知识大冒险: ['知識大冒險', 'Knowledge Adventure'],
  游戏导航: ['遊戲導覽', 'Game navigation'],
  答题大厅: ['答題大廳', 'Quiz lobby'],
  大厅: ['大廳', 'Lobby'],
  排行榜: ['排行榜', 'Rankings'],
  联校龙虎榜: ['聯校龍虎榜', 'Inter-school rankings'],
  校内龙虎榜: ['校內龍虎榜', 'School rankings'],
  '本地演示数据，非真实排名': ['本機示範資料，非真實排名', 'Local demo data, not real rankings'],
  '本地演示题，不上传成绩': [
    '本機示範題，不上傳成績',
    'Local demo questions; scores are not uploaded'
  ],
  返回答题大厅: ['返回答題大廳', 'Back to quiz lobby'],
  答题界面: ['答題介面', 'Quiz'],
  练习模式: ['練習模式', 'Practice mode'],
  限时模式: ['限時模式', 'Timed mode'],
  闯关模式: ['闖關模式', 'Stage mode'],
  校际模式: ['校際模式', 'Inter-school mode'],
  '答对 {correct} 题，答错 {wrong} 题': [
    '答對 {correct} 題，答錯 {wrong} 題',
    '{correct} correct, {wrong} incorrect'
  ],
  '剩余时间（秒）': ['剩餘時間（秒）', 'Seconds remaining'],
  '已用时间（秒）': ['已用時間（秒）', 'Seconds elapsed'],
  '（单选题）': ['（單選題）', '(Single choice)'],
  选择答案: ['選擇答案', 'Choose an answer'],
  回答正确: ['回答正確', 'Correct'],
  回答错误: ['回答錯誤', 'Incorrect'],
  下一题: ['下一題', 'Next question'],
  查看结果: ['查看結果', 'View result'],
  本轮结束: ['本輪結束', 'Round complete'],
  本轮答题完成: ['本輪答題完成', 'Round complete'],
  再来一轮: ['再來一輪', 'Play again'],
  答题数: ['答題數', 'Answered'],
  正确率: ['正確率', 'Accuracy'],
  用时: ['用時', 'Time'],
  '总得分{score}分': ['總得分{score}分', 'Total: {score} points'],
  '答对{correct}题，正确率{accuracy}%': [
    '答對{correct}題，正確率{accuracy}%',
    '{correct} correct, {accuracy}% accuracy'
  ],
  演示成绩不计入排行榜: ['示範成績不計入排行榜', 'Demo scores do not enter rankings'],
  '{score}分': ['{score}分', '{score} points'],
  选择学科: ['選擇學科', 'Choose a subject'],
  上一学科: ['上一學科', 'Previous subject'],
  下一学科: ['下一學科', 'Next subject'],
  语文: ['語文', 'Chinese'],
  历史: ['歷史', 'History'],
  数学: ['數學', 'Math'],
  英语: ['英語', 'English'],
  科学: ['科學', 'Science'],
  年级难度: ['年級難度', 'Grade level'],
  上一年级: ['上一年級', 'Previous grade'],
  下一年级: ['下一年級', 'Next grade'],
  '{grade}年级': ['{grade}年級', 'Grade {grade}'],
  '{grade}年级冒险角色': ['{grade}年級冒險角色', 'Grade {grade} adventurer'],
  选择游戏模式: ['選擇遊戲模式', 'Choose a game mode'],
  自由练习: ['自由練習', 'Free practice'],
  限时挑战: ['限時挑戰', 'Timed challenge'],
  逐关解锁: ['逐關解鎖', 'Stage challenge'],
  校际对决: ['校際對決', 'Inter-school contest'],
  '{name}暂未开放': ['{name}暫未開放', '{name} is not available yet'],
  知识分类: ['知識分類', 'Knowledge categories'],
  知识资料: ['知識資料', 'Knowledge resources'],
  图文: ['圖文', 'Article'],
  人文科: ['人文科', 'Humanities'],
  科学科: ['科學科', 'Science'],
  中国历史: ['中國歷史', 'Chinese history'],
  返回资料列表: ['返回資料列表', 'Back to resources'],
  播放视频: ['播放影片', 'Play video'],
  暂停视频: ['暫停影片', 'Pause video'],
  视频播放控制: ['影片播放控制', 'Video controls'],
  视频进度: ['影片進度', 'Video progress'],
  静音: ['靜音', 'Mute'],
  取消静音: ['取消靜音', 'Unmute'],
  调节音量: ['調整音量', 'Adjust volume'],
  音量: ['音量', 'Volume'],
  退出全屏: ['退出全螢幕', 'Exit fullscreen'],
  视频全屏: ['影片全螢幕', 'Fullscreen video'],
  '视频暂时无法播放，请重试': ['影片暫時無法播放，請重試', 'Video unavailable. Please try again.'],
  '播放未能开始，请重试': ['無法開始播放，請重試', 'Playback could not start. Please try again.'],
  暂时无法进入全屏: ['暫時無法進入全螢幕', 'Fullscreen is unavailable'],
  重试: ['重試', 'Retry'],
  视频加载失败: ['影片載入失敗', 'Video failed to load'],
  历史主题: ['歷史主題', 'History'],
  历史主题视频: ['歷史主題影片', 'History videos'],
  选择历史主题视频: ['選擇歷史主題影片', 'Choose a history video'],
  数字讲解员: ['數位講解員', 'Museum guide'],
  代表人物: ['代表人物', 'People'],
  选择代表人物: ['選擇代表人物', 'Choose a person'],
  上一位人物: ['上一位人物', 'Previous person'],
  下一位人物: ['下一位人物', 'Next person'],
  选择: ['選擇', 'Select'],
  取消选择: ['取消選擇', 'Deselect'],
  写实数字人: ['寫實數位人', 'Realistic guide'],
  卡通数字人: ['卡通數位人', 'Cartoon guide'],
  李清照: ['李清照', 'Li Qingzhao'],
  杜甫: ['杜甫', 'Du Fu'],
  诊断日志: ['診斷日誌', 'Diagnostic logs'],
  '记录异常和关键操作；查看最近日志，下载包含保留的历史记录。': [
    '記錄異常和關鍵操作；查看最近日誌，下載包含保留的歷史記錄。',
    'Records errors and key actions. View recent logs or download retained history.'
  ],
  查看日志: ['查看日誌', 'View logs'],
  下载日志: ['下載日誌', 'Download logs'],
  日志内容: ['日誌內容', 'Log contents'],
  暂无日志记录: ['暫無日誌記錄', 'No logs available'],
  日志已保存: ['日誌已儲存', 'Logs saved'],
  已取消保存: ['已取消儲存', 'Save cancelled'],
  '日志功能不可用，请重启新版客户端': [
    '日誌功能無法使用，請重新啟動新版用戶端',
    'Logs unavailable. Restart the updated client.'
  ],
  '读取或导出日志失败，请检查保存位置和磁盘权限': [
    '讀取或匯出日誌失敗，請檢查儲存位置和磁碟權限',
    'Could not read or export logs. Check the save location and disk permissions.'
  ],
  'TRONXY 3D打印机': ['TRONXY 3D印表機', 'TRONXY 3D printer'],
  '启动自动连接 · 状态每 3 秒更新': [
    '啟動自動連線 · 狀態每 3 秒更新',
    'Connects at startup · Status refreshes every 3 seconds'
  ],
  最后更新: ['最後更新', 'Last updated'],
  '数据已过期 · 最后更新': ['資料已過期 · 最後更新', 'Stale data · Last updated'],
  '请检查打印机电源、网线及 IP 地址。离线不代表已关机。': [
    '請檢查印表機電源、網路線及 IP 位址。離線不代表已關機。',
    'Check printer power, network cable and IP address. Offline does not mean powered off.'
  ],
  喷嘴温度: ['噴嘴溫度', 'Nozzle temperature'],
  热床温度: ['熱床溫度', 'Bed temperature'],
  喷嘴: ['噴嘴', 'Nozzle'],
  热床: ['熱床', 'Bed'],
  目标: ['目標', 'Target'],
  打印任务: ['列印工作', 'Print job'],
  暂无任务: ['暫無工作', 'No job'],
  等待打印任务: ['等待列印工作', 'Waiting for a print job'],
  打印进度: ['列印進度', 'Print progress'],
  已打印: ['已列印', 'Elapsed'],
  层数: ['層數', 'Layers'],
  桌面连接服务不可用: ['桌面連線服務無法使用', 'Desktop connection unavailable'],
  正在连接: ['正在連線', 'Connecting'],
  需要设备授权: ['需要裝置授權', 'Device authorization required'],
  '离线 · 自动重连中': ['離線 · 自動重新連線中', 'Offline · Reconnecting'],
  打印中: ['列印中', 'Printing'],
  打印已暂停: ['列印已暫停', 'Printing paused'],
  '待清理 · 请联系管理员': ['待清理 · 請聯絡管理員', 'Cleanup required · Contact an administrator'],
  '已连接 · 可打印': ['已連線 · 可列印', 'Connected · Ready to print'],
  '设备未就绪 · 请联系管理员': [
    '裝置未就緒 · 請聯絡管理員',
    'Device not ready · Contact an administrator'
  ],
  打印机暂不可用: ['印表機暫時無法使用', 'Printer unavailable'],
  '无法检查打印机状态，请稍后重试': [
    '無法檢查印表機狀態，請稍後重試',
    'Could not check the printer. Try again later.'
  ],
  未就绪: ['未就緒', 'Not ready'],
  已暂停: ['已暫停', 'Paused'],
  待清理: ['待清理', 'Cleanup required'],
  已就绪: ['已就緒', 'Ready'],
  查看3D打印详情: ['查看3D列印詳情', 'View 3D print details'],
  '打印中 · 临时演示': ['列印中 · 臨時示範', 'Printing · Demo'],
  图书馆: ['圖書館', 'Library'],
  小小博物馆: ['小小博物館', 'Little Museum'],
  这间店的入口没有连通道路: ['這間店的入口沒有連通道路', 'No path connects to this shop entrance'],
  探索: ['探索', 'Explore'],
  分类: ['分類', 'Categories'],
  切换到探索: ['切換到探索', 'Switch to Explore'],
  切换到分类: ['切換到分類', 'Switch to Categories'],
  返回探索: ['返回探索', 'Back to Explore'],
  点击重试: ['點擊重試', 'Tap to retry'],
  暂无可探索的三维模型: ['暫無可探索的三維模型', 'No 3D models to explore yet'],
  '正在加载藏品列表…': ['正在載入藏品清單…', 'Loading collections…'],
  暂无已发布藏品: ['暫無已發布藏品', 'No published collections'],
  文物: ['文物', 'Artifact'],
  '藏品图集，左右滑动或按方向键切换图片': [
    '藏品圖集，左右滑動或按方向鍵切換圖片',
    'Artifact gallery. Swipe or use arrow keys to switch images.'
  ],
  正在更新藏品: ['正在更新藏品', 'Updating artifact'],
  正在加载藏品: ['正在載入藏品', 'Loading artifact'],
  '暂无网络，请检查网络连接': ['沒有網路，請檢查網路連線', 'No network. Check your connection.'],
  选择文物: ['選擇文物', 'Choose an artifact'],
  藏宝: ['藏寶', 'Treasure'],
  可打印: ['可列印', 'Printable'],
  '可打印：已配置 G-code 文件': ['可列印：已設定 G-code 檔案', 'Printable: G-code file configured'],
  已收藏: ['已收藏', 'Saved'],
  '时间 / 年代': ['時間 / 年代', 'Period / Date'],
  尺寸: ['尺寸', 'Dimensions'],
  质地: ['材質', 'Material'],
  收藏单位: ['收藏單位', 'Collection holder'],
  类别: ['類別', 'Type'],
  藏品展示类别: ['藏品展示類別', 'Artifact display type'],
  图集: ['圖集', 'Gallery'],
  文物详情操作: ['文物詳情操作', 'Artifact detail actions'],
  文物操作: ['文物操作', 'Artifact actions'],
  取消收藏文物: ['取消收藏文物', 'Remove artifact from favorites'],
  收藏文物: ['收藏文物', 'Save artifact to favorites'],
  请重启客户端以启用收藏: ['請重新啟動用戶端以啟用收藏', 'Restart the client to enable favorites'],
  取消收藏: ['取消收藏', 'Remove favorite'],
  收藏: ['收藏', 'Save favorite'],
  清屏: ['清除畫面', 'Hide controls'],
  复位文物: ['重設文物', 'Reset artifact'],
  复位: ['重設', 'Reset'],
  详情功能: ['詳情功能', 'Detail features'],
  操作指南: ['操作指南', 'Interaction guide'],
  模型打印: ['模型列印', 'Model printing'],
  '单指拖动旋转，滚轮或双指缩放，双击模型复位。': [
    '單指拖曳旋轉，滾輪或雙指縮放，點兩下模型重設。',
    'Drag to rotate, scroll or pinch to zoom, and double-tap to reset.'
  ],
  '左右滑动切换图片，支持首尾循环；也可使用键盘左右方向键切换。': [
    '左右滑動切換圖片，支援首尾循環；也可使用鍵盤左右方向鍵切換。',
    'Swipe left or right to cycle through images, or use the arrow keys.'
  ],
  正在检查打印机: ['正在檢查印表機', 'Checking printer'],
  暂时不能打印: ['暫時無法列印', 'Printing unavailable'],
  模型打印服务尚未接入: ['模型列印服務尚未接入', 'Model printing is not connected'],
  '当前仅提供三维浏览，不会向打印设备发送任务。': [
    '目前僅提供三維瀏覽，不會向列印裝置傳送工作。',
    '3D preview only. No job will be sent to the printer.'
  ],
  返回文物详情: ['返回文物詳情', 'Back to artifact details'],
  返回小小博物馆首页: ['返回小小博物館首頁', 'Back to Little Museum'],
  '该藏品尚未配置 G-code 打印文件': [
    '此藏品尚未設定 G-code 列印檔案',
    'No G-code file is configured for this artifact'
  ],
  '打印任务中，请等待当前任务结束后再预览。': [
    '列印工作進行中，請等待目前工作結束後再預覽。',
    'Wait for the current print job to finish before previewing.'
  ],
  '文物展示未就绪，请重新加载': [
    '文物展示未就緒，請重新載入',
    'Artifact display not ready. Reload it.'
  ],
  '读取收藏失败，请重新进入页面': [
    '讀取收藏失敗，請重新進入頁面',
    'Could not load favorites. Reopen this page.'
  ],
  '收藏保存失败，请重试': ['收藏儲存失敗，請重試', 'Could not save favorite. Try again.'],
  '下载失败，请重试': ['下載失敗，請重試', 'Download failed. Try again.'],
  当前设备无法使用系统语音朗读: [
    '目前裝置無法使用系統語音朗讀',
    'System speech is unavailable on this device'
  ],
  暂无可朗读的文稿: ['暫無可朗讀的文稿', 'No text available to read'],
  '语音播放失败或已中断，请重试': [
    '語音播放失敗或已中斷，請重試',
    'Speech failed or was interrupted. Try again.'
  ],
  '语音播放失败，请重试': ['語音播放失敗，請重試', 'Speech failed. Try again.'],
  暂停讲解: ['暫停講解', 'Pause narration'],
  继续讲解: ['繼續講解', 'Resume narration'],
  重播讲解: ['重播講解', 'Replay narration'],
  播放讲解: ['播放講解', 'Play narration'],
  语音讲解文稿: ['語音講解文稿', 'Narration transcript'],
  讲解更多选项: ['講解更多選項', 'More narration options'],
  讲解选项: ['講解選項', 'Narration options'],
  关闭讲解: ['關閉講解', 'Close narration'],
  语速: ['語速', 'Speech rate'],
  朗读速度: ['朗讀速度', 'Reading speed'],
  调整语速会从当前朗读位置附近继续: [
    '調整語速會從目前朗讀位置附近繼續',
    'Changing speed resumes near the current reading position'
  ],
  文稿纠错: ['文稿糾錯', 'Suggest a correction'],
  查看完整文稿: ['查看完整文稿', 'View full transcript'],
  完整文稿: ['完整文稿', 'Full transcript'],
  暂无文稿: ['暫無文稿', 'No transcript'],
  '纠错尚未接入后台提交，可填写并复制后交给管理员。': [
    '糾錯尚未接入後台提交，可填寫並複製後交給管理員。',
    'Corrections cannot be submitted yet. Copy your suggestion and give it to an administrator.'
  ],
  纠错建议: ['糾錯建議', 'Correction suggestion'],
  请描述原文中的问题及建议修改内容: [
    '請描述原文中的問題及建議修改內容',
    'Describe the issue and your suggested correction'
  ],
  复制纠错内容: ['複製糾錯內容', 'Copy correction'],
  '已复制纠错内容，尚未提交至后台': [
    '已複製糾錯內容，尚未提交至後台',
    'Correction copied; not submitted'
  ],
  '无法自动复制，请手动复制选中的纠错建议；尚未提交至后台': [
    '無法自動複製，請手動複製選取的糾錯建議；尚未提交至後台',
    'Could not copy automatically. Copy the selected suggestion manually; it has not been submitted.'
  ],
  正在听你询问: ['正在聽你詢問', 'Listening'],
  '正在听你询问...': ['正在聽你詢問…', 'Listening…'],
  正在思考: ['正在思考', 'Thinking'],
  '正在思考...': ['正在思考…', 'Thinking…'],
  开始录音: ['開始錄音', 'Start recording'],
  结束录音: ['結束錄音', 'Stop recording'],
  停止回答: ['停止回答', 'Stop response'],
  选中文字操作: ['選取文字操作', 'Selected text actions'],
  朗读: ['朗讀', 'Read aloud'],
  追问: ['追問', 'Ask a follow-up'],
  标记: ['標記', 'Highlight'],
  标记颜色: ['標記顏色', 'Highlight color'],
  蓝色标记: ['藍色標記', 'Blue highlight'],
  绿色标记: ['綠色標記', 'Green highlight'],
  黄色标记: ['黃色標記', 'Yellow highlight'],
  红色标记: ['紅色標記', 'Red highlight'],
  紫色标记: ['紫色標記', 'Purple highlight'],
  更多: ['更多', 'More'],
  喜欢: ['喜歡', 'Like'],
  不喜欢: ['不喜歡', 'Dislike'],
  反馈与举报: ['意見回饋與檢舉', 'Feedback and report'],
  图片缩放控制: ['圖片縮放控制', 'Image zoom controls'],
  缩小图片: ['縮小圖片', 'Zoom out'],
  放大图片: ['放大圖片', 'Zoom in'],
  还原: ['還原', 'Reset'],
  游乐岛: ['遊樂島', 'Play Island'],
  游乐岛加载失败: ['遊樂島載入失敗', 'Could not load Play Island'],
  游戏龙虎榜: ['遊戲龍虎榜', 'Game Leaderboard'],
  主题片段: ['主題片段', 'Theme Clips'],
  '央博-知识库': ['央博-知識庫', 'Knowledge Base'],
  '博物馆智慧向导，带你探索中华文明与珍贵文物背后的故事。': [
    '博物館智慧嚮導，帶你探索中華文明與珍貴文物背後的故事。',
    'Your museum guide to Chinese civilization and the stories behind its treasures.'
  ],
  '唐代伟大的现实主义诗人，被后世尊称为“诗圣”，诗作深刻记录时代与民生。': [
    '唐代偉大的寫實詩人，被後世尊稱為「詩聖」，詩作深刻記錄時代與民生。',
    'A Tang dynasty poet revered as the Poet Sage, whose work chronicles his era and everyday lives.'
  ],
  '宋代杰出女词人，婉约词派代表人物，以清丽含蓄、情真意切的词风著称。': [
    '宋代傑出女詞人，婉約詞派代表人物，以清麗含蓄、情真意切的詞風著稱。',
    'A celebrated Song dynasty poet known for her graceful, restrained and deeply heartfelt verse.'
  ],
  '以自然亲切的形象提供沉浸式讲解，让历史文化知识更生动地呈现。': [
    '以自然親切的形象提供沉浸式講解，讓歷史文化知識更生動地呈現。',
    'A welcoming guide who brings history and culture to life through immersive storytelling.'
  ],
  '活泼友好的虚拟伙伴，用轻松有趣的方式陪伴你开启博物馆探索之旅。': [
    '活潑友好的虛擬夥伴，用輕鬆有趣的方式陪伴你開啟博物館探索之旅。',
    'A lively virtual companion for a playful journey through the museum.'
  ],
  '你好，我是数字讲解员，很高兴陪你一起探索中华文明的故事。': [
    '你好，我是數位講解員，很高興陪你一起探索中華文明的故事。',
    'Hello, I am your museum guide. Let us explore the stories of Chinese civilization together.'
  ],
  '你好，我是杜甫。让我们一同在诗句中感受唐代的山河与民生。': [
    '你好，我是杜甫。讓我們一同在詩句中感受唐代的山河與民生。',
    'Hello, I am Du Fu. Let us discover the landscapes and lives of the Tang dynasty through poetry.'
  ],
  '你好，我是李清照。愿与你一同品读词句，感受宋韵之美。': [
    '你好，我是李清照。願與你一同品讀詞句，感受宋韻之美。',
    'Hello, I am Li Qingzhao. Join me in exploring the beauty of Song dynasty poetry.'
  ],
  '你好，我是你的写实数字向导，很高兴为你讲解博物馆里的精彩故事。': [
    '你好，我是你的寫實數位嚮導，很高興為你講解博物館裡的精彩故事。',
    'Hello, I am your virtual guide. I look forward to sharing the stories of this museum.'
  ],
  '你好呀，我是你的卡通数字伙伴，一起开启轻松有趣的博物馆探索吧。': [
    '你好呀，我是你的卡通數位夥伴，一起開啟輕鬆有趣的博物館探索吧。',
    'Hi, I am your cartoon companion. Let us have fun exploring the museum together.'
  ],
  '《国家宝藏》': ['《國家寶藏》', 'National Treasure'],
  '《非遗里的中国》': ['《非遺裡的中國》', 'Intangible Heritage in China'],
  '《探索发现》': ['《探索發現》', 'Exploration and Discovery'],
  '《故宫讲坛》': ['《故宮講壇》', 'Palace Museum Lectures'],
  '一回拈出一回新：《千里江山图》解读': [
    '一回拈出一回新：《千里江山圖》解讀',
    'New perspectives on A Thousand Li of Rivers and Mountains'
  ],
  '礼制与节俗的完美展示——“贺岁迎祥——紫禁城里过大年”展简论': [
    '禮制與節俗的完美展示——「賀歲迎祥——紫禁城裡過大年」展簡論',
    'Rituals and traditions: Celebrating the New Year in the Forbidden City'
  ],
  从皇宫到博物院: ['從皇宮到博物院', 'From imperial palace to museum'],
  从安提凯希拉沉船看希腊罗马文明的互鉴与交融: [
    '從安提凱希拉沉船看希臘羅馬文明的互鑒與交融',
    'Greek and Roman cultural exchange through the Antikythera shipwreck'
  ],
  '寓兴：花木的图像史': ['寓興：花木的圖像史', 'Flowers and trees: A history of imagery'],
  '打印任务中，请等待当前任务结束。': [
    '列印工作進行中，請等待目前工作結束。',
    'Wait for the current print job to finish.'
  ],
  '藏品 · 展示任务': ['藏品 · 展示工作', 'Artifact · Demo job'],
  '已取消 · 待清理': ['已取消 · 待清理', 'Cancelled · Cleanup required'],
  '紧急停止 · 待检查': ['緊急停止 · 待檢查', 'Emergency stop · Inspection required'],
  演示: ['示範', 'Demo'],
  '未能确认操作结果，请查看设备实际状态；有危险时请使用机器上的物理急停。': [
    '無法確認操作結果，請查看裝置實際狀態；有危險時請使用機器上的實體急停。',
    'Could not confirm the result. Check the device; use its physical emergency stop if there is danger.'
  ],
  '3D打印详情 · 临时演示': ['3D列印詳情 · 臨時示範', '3D print details · Demo'],
  '3D打印详情': ['3D列印詳情', '3D print details'],
  打印机状态与操作: ['印表機狀態與操作', 'Printer status and controls'],
  当前没有打印任务: ['目前沒有列印工作', 'No current print job'],
  '确认模型后点击开始打印，由管理员检查并清理打印平台。': [
    '確認模型後點選開始列印，由管理員檢查並清理列印平台。',
    'Confirm the model, then select Start printing. An administrator must inspect and clean the platform.'
  ],
  打印前管理员检查: ['列印前管理員檢查', 'Administrator pre-print inspection'],
  '下一次打印前，需要管理员检查': [
    '下一次列印前，需要管理員檢查',
    'Administrator inspection required before the next print'
  ],
  '请取走模型和支撑、清除平台残料，确认平台安装正确、设备无异常。': [
    '請取走模型和支撐、清除平台殘料，確認平台安裝正確、裝置無異常。',
    'Remove the model, supports and residue. Check platform installation and device condition.'
  ],
  '管理员：确认已清理并检查': [
    '管理員：確認已清理並檢查',
    'Administrator: confirm cleanup and inspection'
  ],
  '检查确认完成。当前仅为界面预览，尚未发送打印任务；后续接入 G-code 文件后开启真实打印。': [
    '檢查確認完成。目前僅為介面預覽，尚未傳送列印工作；後續接入 G-code 檔案後開啟實際列印。',
    'Inspection confirmed. This is a preview; no print job has been sent. Actual printing requires G-code integration.'
  ],
  '正在检查设备…': ['正在檢查裝置…', 'Checking device…'],
  开始打印: ['開始列印', 'Start printing'],
  '暂停可继续；停止任务会取消本次打印；紧急停止后需管理员排查恢复。': [
    '暫停可繼續；停止工作會取消本次列印；緊急停止後需管理員排查恢復。',
    'Paused jobs can resume. Stopping cancels the job. An emergency stop requires administrator recovery.'
  ],
  继续打印: ['繼續列印', 'Resume printing'],
  暂停打印: ['暫停列印', 'Pause printing'],
  '停止任务（取消）': ['停止工作（取消）', 'Stop job (cancel)'],
  紧急停止: ['緊急停止', 'Emergency stop'],
  重新演示: ['重新示範', 'Restart demo'],
  '请管理员取走模型、清理平台并检查设备。': [
    '請管理員取走模型、清理平台並檢查裝置。',
    'Ask an administrator to remove the model, clean the platform and inspect the device.'
  ],
  确认已清理: ['確認已清理', 'Confirm cleanup'],
  打印模型预览: ['列印模型預覽', 'Print model preview'],
  当前任务未关联三维模型: ['目前工作未關聯三維模型', 'No 3D model linked to this job'],
  设备未连接或未就绪: ['裝置未連線或未就緒', 'Device disconnected or not ready'],
  '接入博物馆打印任务后，在这里展示对应模型。': [
    '接入博物館列印工作後，在這裡展示對應模型。',
    'The model will appear here once museum print jobs are integrated.'
  ],
  '等待设备恢复后更新状态。': [
    '等待裝置恢復後更新狀態。',
    'Status will update when the device recovers.'
  ],
  '藏品 · 演示模型': ['藏品 · 示範模型', 'Artifact · Demo model'],
  当前打印模型: ['目前列印模型', 'Current print model'],
  模型尺寸: ['模型尺寸', 'Model dimensions'],
  'FDM 层纹示意 · 非实际切片效果': [
    'FDM 層紋示意 · 非實際切片效果',
    'Illustrative FDM layers · Not actual slicing'
  ],
  模型预览: ['模型預覽', 'Model preview'],
  任务进度: ['工作進度', 'Job progress'],
  设备状态: ['裝置狀態', 'Device status'],
  未提交打印: ['未提交列印', 'Not submitted'],
  当前打印进度: ['目前列印進度', 'Current print progress'],
  '无法确认：请确保打印任务已结束、设备在线且状态未发生变化，然后重试。': [
    '無法確認：請確保列印工作已結束、裝置在線且狀態未發生變化，然後重試。',
    'Could not confirm. Ensure the job has ended and the device is online with an unchanged state, then retry.'
  ],
  视频: ['影片', 'Video'],
  '图片查看器，可使用滚轮或双指缩放、拖动查看细节，也可使用加减号缩放、方向键移动、Home 键还原': [
    '圖片檢視器，可使用滾輪或雙指縮放、拖曳查看細節，也可使用加減號縮放、方向鍵移動、Home 鍵還原',
    'Image viewer. Scroll or pinch to zoom, drag to pan; use plus/minus to zoom, arrows to pan, and Home to reset.'
  ],
  '藏品服务接口不可用，请重启客户端': [
    '藏品服務介面無法使用，請重新啟動用戶端',
    'Collection service unavailable. Restart the client.'
  ],
  '无法连接藏品服务，请检查网络或服务端是否启动': [
    '無法連線至藏品服務，請檢查網路或伺服器是否啟動',
    'Cannot connect to collections. Check the network and server.'
  ],
  藏品服务不可用: ['藏品服務無法使用', 'Collection service unavailable'],
  '桌面缓存清理功能不可用，请重启客户端': [
    '桌面快取清理功能無法使用，請重新啟動用戶端',
    'Cache cleanup unavailable. Restart the client.'
  ],
  '停止{name}问候语': ['停止{name}問候語', "Stop {name}'s greeting"],
  '播放{name}问候语': ['播放{name}問候語', "Play {name}'s greeting"],
  '{hours} 小时 {minutes} 分钟': ['{hours} 小時 {minutes} 分鐘', '{hours} h {minutes} min'],
  '查看{name}详情': ['查看{name}詳情', 'View {name} details'],
  '{name}语音讲解': ['{name}語音講解', '{name} narration'],
  '展开{name}语音介绍': ['展開{name}語音介紹', 'Open {name} narration'],
  '，请点击藏品重试': ['，請點選藏品重試', '. Select the artifact to retry.'],
  正在聆听: ['正在聆聽', 'Listening'],
  点击停止回答: ['點選停止回答', 'Tap to stop the response'],
  点击或长按说话: ['點選或長按說話', 'Tap or hold to speak'],
  应用状态提示: ['應用狀態提示', 'Application status'],
  软件更新通知: ['軟體更新通知', 'Software update notification'],
  '安装后自动重启，升级期间请勿断电。': [
    '安裝後自動重新啟動，升級期間請勿斷電。',
    'The app will restart after installation. Keep power connected during the update.'
  ],
  '正在准备升级…': ['正在準備升級…', 'Preparing update…'],
  确认安装并重启: ['確認安裝並重新啟動', 'Install and restart'],
  '暂时无法开始安装，请重试。': [
    '暫時無法開始安裝，請重試。',
    'Could not start installation. Try again.'
  ],
  '安装未能启动，请重试。': ['安裝無法啟動，請重試。', 'Installation did not start. Try again.'],
  '版本 {version} 已准备就绪': ['版本 {version} 已準備就緒', 'Version {version} is ready'],
  请稍后重试: ['請稍後重試', 'Please try again later'],
  '正在加载…': ['正在載入…', 'Loading…'],
  央博移动博物馆正在加载: ['央博移動博物館正在載入', 'Loading the mobile museum'],
  央博移动博物馆: ['央博移動博物館', 'Mobile Museum'],
  离线资源暂时不可用: ['離線資源暫時無法使用', 'Offline resources unavailable'],
  重新加载: ['重新載入', 'Reload'],
  引用来源: ['引用來源', 'Source'],
  未提供: ['未提供', 'Not provided'],
  媒体加载分析中: ['媒體載入分析中', 'Loading media'],
  图片加载失败: ['圖片載入失敗', 'Image failed to load'],
  '暂无讲解内容。': ['暫無講解內容。', 'No explanation available.'],
  数字人服务尚未接入: ['數位人服務尚未接入', 'Digital guide service is not connected'],
  李清照视频动作预览: ['李清照影片動作預覽', 'Li Qingzhao motion preview'],
  李清照待机形象: ['李清照待機形象', 'Li Qingzhao idle portrait'],
  呼吸待机: ['呼吸待機', 'Idle breathing'],
  双手讲解: ['雙手講解', 'Explaining'],
  当前没有可用的软件更新任务: [
    '目前沒有可用的軟體更新任務',
    'No update task is assigned to this device'
  ],
  '本机身份能力异常，使用已批准的公共修复更新通道': [
    '本機身分驗證異常，使用已核准的公共修復通道',
    'Device identity is unavailable. Using the public recovery channel.'
  ],
  数字人问答文字提示: ['數位人問答文字提示', 'Digital guide conversation'],
  问: ['問', 'Question'],
  '等待你的提问…': ['等待你的提問…', 'Waiting for your question…'],
  加载中: ['載入中', 'Loading'],
  正在准备展示: ['正在準備展示', 'Preparing display'],
  数字人展示区域: ['數位人展示區域', 'Digital guide display'],
  '打印机未连接或状态已过期，请检查设备连接': [
    '印表機未連線或狀態已過期，請檢查裝置連線',
    'Printer disconnected or status expired. Check the connection.'
  ],
  '当前正在打印，请等待任务结束': [
    '目前正在列印，請等待工作結束',
    'Printing is in progress. Wait for the job to finish.'
  ],
  '当前任务已暂停，打印机仍被占用': [
    '目前工作已暫停，印表機仍被佔用',
    'The job is paused and the printer is still occupied'
  ],
  '打印机尚未就绪，请联系管理员检查': [
    '印表機尚未就緒，請聯絡管理員檢查',
    'Printer not ready. Contact an administrator.'
  ],
  '请联系管理员清理打印机，确认打印平台无模型和残料后才能继续': [
    '請聯絡管理員清理印表機，確認列印平台無模型和殘料後才能繼續',
    'Ask an administrator to clear the model and residue from the platform before continuing.'
  ],
  '查看图片：{name}': ['查看圖片：{name}', 'View image: {name}'],
  '查看视频：{name}': ['查看影片：{name}', 'View video: {name}'],
  '{name}的引用来源': ['{name}的引用來源', 'Source for {name}'],
  '{name}三维展示': ['{name}三維展示', '{name} 3D view'],
  '{name}三维预览': ['{name}三維預覽', '{name} 3D preview'],
  '{motion} · 动作{index}': ['{motion} · 動作{index}', '{motion} · Motion {index}']
}
function H(e, t = {}) {
  const n = Object.hasOwn(Jr, e) ? Jr[e] : void 0
  return (!n || Di.value === 'zh-CN' ? e : n[Di.value === 'zh-TW' ? 0 : 1]).replace(
    /\{(\w+)\}/g,
    (r, o) => (Object.hasOwn(t, o) ? String(t[o]) : r)
  )
}
function bs(e, t = {}) {
  const n = K(0),
    i = K(!1),
    r = ge(() => ki(e)),
    o = ge(() => Math.max(0, ki(t.intervalMs ?? 28)))
  let s = '',
    a
  const l = () => {
      ;(window.clearTimeout(a), (a = void 0))
    },
    d = () => {
      const m = Array.from(r.value).length
      if (n.value >= m) {
        i.value = !1
        return
      }
      ;((i.value = !0),
        (a = window.setTimeout(() => {
          ;((n.value += 1), d())
        }, o.value)))
    },
    u = (m) => {
      l()
      const y = Array.from(m).length
      if (y === 0) {
        ;((n.value = 0), (i.value = !1), (s = m))
        return
      }
      if (o.value <= 0) {
        ;((n.value = y), (i.value = !1), (s = m))
        return
      }
      ;(m.startsWith(s) ? (n.value = Math.min(n.value, y)) : (n.value = 0), (s = m), d())
    }
  return (
    Re([r, o], ([m]) => u(m), { immediate: !0 }),
    Ye(l),
    {
      visibleText: ge(() => Array.from(r.value).slice(0, n.value).join('')),
      visibleCharacterCount: n,
      isTyping: i
    }
  )
}
const lc = 1e3,
  Cn = 6e4,
  cc = 280,
  uc =
    '你好，我是央博移动博物馆的数字讲解员。点击或长按底部麦克风，就可以向我提问；我会陪你一起探索文物背后的故事。',
  dc = '我正在认真聆听，请说出你想了解的文物或历史问题。',
  fc = '录音时间太短，未能听清。请按住麦克风至少 1 秒后再松开，或点击开始录音后再点击结束。',
  pc = ['aria-label', 'aria-pressed'],
  hc = { key: 0, class: 'recording-wave', 'aria-hidden': 'true' },
  gc = { key: 1, class: 'answer-stop-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  mc = { class: 'visually-hidden' },
  vc = je({
    __name: 'VoiceRecordButton',
    props: {
      isRecording: { type: Boolean },
      isPressing: { type: Boolean },
      isAnswerOutputting: { type: Boolean }
    },
    setup(e) {
      return (t, n) => (
        V(),
        Z(
          'button',
          {
            type: 'button',
            class: ze([
              'voice-control voice-record-button glass-surface',
              {
                'is-recording': e.isRecording,
                'is-pressing': e.isPressing,
                'is-answer-outputting': e.isAnswerOutputting && !e.isRecording
              }
            ]),
            'aria-label': e.isRecording
              ? A(H)('结束录音')
              : e.isAnswerOutputting
                ? A(H)('停止回答')
                : A(H)('开始录音'),
            'aria-pressed': e.isRecording
          },
          [
            e.isRecording || !e.isAnswerOutputting
              ? (V(),
                Z('span', hc, [
                  (V(),
                  Z(
                    Ee,
                    null,
                    Qi(5, (i) => k('i', { key: i })),
                    64
                  ))
                ]))
              : e.isAnswerOutputting
                ? (V(),
                  Z('svg', gc, [
                    ...(n[0] ||
                      (n[0] = [
                        k('rect', { x: '6', y: '6', width: '12', height: '12', rx: '2' }, null, -1)
                      ]))
                  ]))
                : we('v-if', !0),
            k(
              'span',
              mc,
              ce(
                e.isRecording
                  ? A(H)('正在聆听')
                  : e.isAnswerOutputting
                    ? A(H)('点击停止回答')
                    : A(H)('点击或长按说话')
              ),
              1
            )
          ],
          10,
          pc
        )
      )
    }
  }),
  Fe = (e, t) => {
    const n = e.__vccOpts || e
    for (const [i, r] of t) n[i] = r
    return n
  },
  yc = Fe(vc, [['__scopeId', 'data-v-adcd3646']]),
  bc = '' + new URL('bronze-jue-image-o1BQJxzR.png', import.meta.url).href,
  wc = '' + new URL('bronze-jue-introduction-DNHKtT87.mp4', import.meta.url).href,
  ws = '青铜爵真的是用来直接喝酒的吗？',
  Xt = '中国国家博物馆',
  _c = [
    {
      type: 'text',
      content: [
        { text: '不宜简单把青铜爵当成今天端起来就喝的酒杯。它确实属于酒器，但' },
        { text: '酒器不等于直接饮酒的杯子', marks: ['mark-blue', 'bold'], source: Xt },
        {
          text: '，还可能承担盛酒、温酒、斟酒及礼仪中的用酒功能。影视剧里举爵豪饮的画面，并不能直接当作古人使用方法的证据。你可以先观察它的造型：前端伸出的槽状部分叫“流”，后端是“尾”，腹侧的把手叫“鋬”，下面通常有三足，有些爵的口沿还立着柱。与杯口圆整、便于贴近嘴唇的现代酒杯相比，这些结构更值得放到倾倒、加热以及礼仪操作的场景中理解。中国国家博物馆的青铜爵讲解就介绍了温酒的解释：三足将器腹架起，下方可以加热，酒液再经流口倒出。不过，器形会随时代而变化，不能仅凭某一个部位，就断定所有青铜爵只有一种用途。'
        }
      ]
    },
    { type: 'image', src: bc, source: Xt, alt: '青铜爵形制展示' },
    {
      type: 'text',
      content: [
        { text: '“小小博物馆”中的' },
        { text: '商代兽面纹“口癸”青铜爵', marks: ['underline', 'bold'] },
        {
          text: '，就能帮助我们从器物本身继续观察。藏品资料记载，它通高23厘米，柱身高挺，柱顶略呈半开的伞状，侧面有龙首形鋬，腹部装饰兽面纹。观看模型时，不妨转到侧面找一找把手，再看看器腹、三足与流口的位置，想象盛入液体后怎样保持平衡、怎样拿持和倾倒。细看纹饰，也能发现它并不是一件只求实用的日常容器：庄重的装饰、讲究的造型，与商代贵族的礼仪生活密切相关。这里还要区分'
        },
        { text: '“与饮酒有关”和“直接用嘴饮用”', marks: ['mark-green'] },
        {
          text: '：把酒温热、向其他器皿斟酒，或在祭祀中献酒，都属于酒器参与的活动，却不一定是端着器物直接喝。关于爵的具体用法以及柱等结构的功能，不同研究仍有不同解释；观察时应结合器物的年代、形制、出土环境和相关文献，而不是只凭影视印象作判断。'
        }
      ]
    },
    { type: 'video', src: wc, source: Xt, title: '青铜爵：真的是用来直接喝酒的吗？' },
    {
      type: 'text',
      content: [
        { text: '理解青铜爵，还不能忽略它所承载的' },
        { text: '礼仪与身份秩序', marks: ['mark-yellow', 'bold'], source: Xt },
        {
          text: '。在商周贵族社会，祭祀和宴飨并非随意聚饮，器物的组合、使用的场合以及参与者的身份，都与礼制有关。爵既有处理酒液的实用一面，也有表达敬意、区别身份和参与仪式的一面。正因为如此，讨论它的用途，不能只问“能不能装酒”，还应追问“谁在什么场合、按照怎样的程序使用”。再看这件青铜爵时，你可以把器形、纹饰和礼仪联系起来：三足与器腹提示我们思考温酒的可能，流口引导我们观察倾倒方式，精细的装饰则让我们看到青铜铸造的技艺和时代审美。简而言之，'
        },
        {
          text: '青铜爵是酒器，也是礼器，不应简单等同于现代酒杯',
          marks: ['underline'],
          source: Xt
        },
        {
          text: '。带着这个区别观看图片、视频和三维模型，比照着影视剧想象它的用法，更能接近文物背后的真实历史。'
        }
      ]
    }
  ],
  xc = { key: 0, class: 'voice-transcript', 'aria-live': 'polite' },
  Cc = { key: 1, class: 'voice-listening-status' },
  Sc = { class: 'recording-elapsed' },
  Tc = ['aria-label'],
  Ec = ['aria-label'],
  kc = je({
    __name: 'VoiceControl',
    props: {
      isRecording: { type: Boolean },
      isAnswerOutputting: { type: Boolean, default: !1 },
      transcript: { default: ws },
      transcriptIntervalMs: { default: 48 }
    },
    emits: ['start', 'stop', 'cancelAnswer'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = K(!1),
        o = K(0),
        s = ge(() => `${String(o.value).padStart(2, '0')}s`),
        a = Math.ceil(Cn / 1e3),
        l = ge(() => (n.isRecording ? n.transcript : '')),
        { visibleText: d, isTyping: u } = bs(l, { intervalMs: ge(() => n.transcriptIntervalMs) })
      let p,
        m,
        y,
        C = 0,
        _ = !1,
        F = !1,
        E = null
      const S = () => {
          ;(window.clearTimeout(p), (p = void 0))
        },
        M = () => {
          ;(window.clearInterval(m), window.clearTimeout(y), (m = void 0), (y = void 0))
        },
        b = () => {
          ;(M(),
            (o.value = 0),
            (C = Date.now()),
            (m = window.setInterval(() => {
              o.value = Math.min(a, Math.floor((Date.now() - C) / 1e3))
            }, 250)),
            (y = window.setTimeout(() => {
              ;((o.value = a), M(), i('stop', Cn))
            }, Cn)))
        },
        W = () => {
          const B = Math.min(Cn, Math.max(0, Date.now() - C))
          ;(M(), i('stop', B))
        }
      function j() {
        ;(document.removeEventListener('pointerup', J, !0),
          document.removeEventListener('pointercancel', J, !0))
      }
      function J(B) {
        E === null ||
          (B && B.pointerId !== E) ||
          ((E = null), j(), (r.value = !1), S(), _ && ((F = B?.type !== 'pointercancel'), W()))
      }
      const z = (B) => {
          if ((n.isAnswerOutputting && !n.isRecording) || E !== null) return
          ;(B.currentTarget.setPointerCapture?.(B.pointerId),
            (E = B.pointerId),
            document.addEventListener('pointerup', J, !0),
            document.addEventListener('pointercancel', J, !0),
            S(),
            (_ = !1),
            (F = !1),
            (r.value = !0),
            (p = window.setTimeout(() => {
              ;((_ = !0), n.isRecording || i('start'))
            }, cc)))
        },
        T = () => {
          if (F) {
            ;((F = !1), (_ = !1))
            return
          }
          if (n.isAnswerOutputting && !n.isRecording) {
            i('cancelAnswer')
            return
          }
          n.isRecording ? W() : i('start')
        }
      return (
        Re(
          () => n.isRecording,
          (B) => {
            B ? b() : (M(), (o.value = 0))
          },
          { immediate: !0 }
        ),
        Ye(() => {
          ;((E = null), j(), S(), M())
        }),
        (B, Y) => (
          V(),
          Z(
            Ee,
            null,
            [
              _e(
                ys,
                { name: 'recording-mask' },
                {
                  default: cn(() => [
                    e.isRecording
                      ? (V(),
                        Z(
                          'div',
                          {
                            key: 0,
                            class: 'recording-overlay glass-surface',
                            'aria-hidden': 'true',
                            onClick: Y[0] || (Y[0] = et(() => {}, ['stop', 'prevent'])),
                            onPointerdown: Y[1] || (Y[1] = et(() => {}, ['stop', 'prevent'])),
                            onPointerup: Y[2] || (Y[2] = et(() => {}, ['stop', 'prevent']))
                          },
                          null,
                          32
                        ))
                      : we('v-if', !0)
                  ]),
                  _: 1
                }
              ),
              k(
                'div',
                { class: ze(['voice-control-panel', { 'is-recording': e.isRecording }]) },
                [
                  e.isRecording
                    ? (V(),
                      Z('p', xc, [k('span', { class: ze({ 'is-typing': A(u) }) }, ce(A(d)), 3)]))
                    : we('v-if', !0),
                  _e(
                    yc,
                    {
                      'is-recording': e.isRecording,
                      'is-pressing': r.value,
                      'is-answer-outputting': e.isAnswerOutputting,
                      onClick: T,
                      onPointerdown: z,
                      onPointerup: J,
                      onPointercancel: J
                    },
                    null,
                    8,
                    ['is-recording', 'is-pressing', 'is-answer-outputting']
                  ),
                  e.isRecording
                    ? (V(),
                      Z('p', Cc, [
                        k('span', Sc, ce(s.value), 1),
                        k(
                          'span',
                          { 'aria-label': A(H)('正在听你询问...') },
                          [
                            Un(ce(A(H)('正在听你询问')), 1),
                            Y[3] ||
                              (Y[3] = k(
                                'span',
                                { class: 'status-dots', 'aria-hidden': 'true' },
                                null,
                                -1
                              ))
                          ],
                          8,
                          Tc
                        )
                      ]))
                    : e.isAnswerOutputting
                      ? (V(),
                        Z(
                          'p',
                          {
                            key: 2,
                            class: 'voice-thinking-status',
                            'aria-label': A(H)('正在思考...'),
                            'aria-live': 'polite'
                          },
                          [
                            Un(ce(A(H)('正在思考')), 1),
                            Y[4] ||
                              (Y[4] = k(
                                'span',
                                { class: 'status-dots', 'aria-hidden': 'true' },
                                null,
                                -1
                              ))
                          ],
                          8,
                          Ec
                        ))
                      : we('v-if', !0)
                ],
                2
              )
            ],
            64
          )
        )
      )
    }
  }),
  Ac = Fe(kc, [['__scopeId', 'data-v-7466aaa6']]),
  Mc = ['/physical-exhibition'],
  ar = { enabled: !0, minutes: 15, target: 'group' }
K(!1)
K([...Mc])
K(ar.enabled)
K(ar.minutes)
K(ar.target)
function Rc() {
  return {
    connection: 'connecting',
    state: 'unknown',
    message: '',
    updatedAt: null,
    nozzle: null,
    nozzleTarget: null,
    bed: null,
    bedTarget: null,
    filename: '',
    progress: null,
    duration: null,
    currentLayer: null,
    totalLayers: null,
    cleanupRequired: !0,
    canPrint: !1,
    blockReason: '正在检查打印机状态',
    previewEnabled: !1
  }
}
function lr(e) {
  return ['standby', 'ready', 'complete', 'cancelled'].includes(e)
}
function Pc(e, t = Date.now()) {
  return e.connection !== 'online' || e.updatedAt === null || t - e.updatedAt > 1e4
    ? '打印机未连接或状态已过期，请检查设备连接'
    : e.state === 'printing'
      ? '当前正在打印，请等待任务结束'
      : e.state === 'paused'
        ? '当前任务已暂停，打印机仍被占用'
        : lr(e.state)
          ? e.cleanupRequired
            ? '请联系管理员清理打印机，确认打印平台无模型和残料后才能继续'
            : ''
          : '打印机尚未就绪，请联系管理员检查'
}
const Ge = K(Rc()),
  cr = K(!1)
K(!1)
K('')
const ur = ge(() => !cr.value && Ge.value.connection === 'online'),
  Lc = ge(() => ur.value && (lr(Ge.value.state) || ['printing', 'paused'].includes(Ge.value.state)))
ge(() =>
  Lc.value
    ? Ge.value
    : {
        ...Ge.value,
        nozzle: null,
        nozzleTarget: null,
        bed: null,
        bedTarget: null,
        filename: '',
        progress: null,
        duration: null,
        currentLayer: null,
        totalLayers: null,
        message: ''
      }
)
const $c = ge(() => (cr.value ? H('桌面连接服务不可用') : H(Pc(Ge.value)))),
  Ic = ge(() => Ge.value.canPrint && !$c.value)
ge(() => ['printing', 'paused'].includes(Ge.value.state))
const Oc = ge(() => ur.value && Ge.value.cleanupRequired && lr(Ge.value.state))
ge(() =>
  cr.value
    ? H('桌面连接服务不可用')
    : Ge.value.connection === 'connecting'
      ? H('正在连接')
      : Ge.value.connection === 'unauthorized'
        ? H('需要设备授权')
        : ur.value
          ? Ge.value.state === 'printing'
            ? H('打印中')
            : Ge.value.state === 'paused'
              ? H('打印已暂停')
              : Oc.value
                ? H('待清理 · 请联系管理员')
                : Ic.value
                  ? H('已连接 · 可打印')
                  : H('设备未就绪 · 请联系管理员')
          : H('离线 · 自动重连中')
)
const vi = K(new Set())
function _s(e) {
  const t = Symbol('idle-blocker')
  ;(Re(
    e,
    (n) => {
      n ? vi.value.add(t) : vi.value.delete(t)
    },
    { immediate: !0, flush: 'sync' }
  ),
    ho(() => vi.value.delete(t)))
}
const Qr = 'transcript-read-along'
function Dc(e) {
  let t, n
  const i = K(!1),
    r = K('')
  _s(i)
  function o() {
    typeof CSS < 'u' && CSS.highlights?.delete(Qr)
  }
  function s() {
    ;(n !== void 0 && clearTimeout(n), (n = void 0))
    const l = t
    ;((t = void 0), l && window.speechSynthesis?.cancel(), (i.value = !1), o())
  }
  function a(l, d) {
    if ((s(), (r.value = ''), !window.speechSynthesis || typeof SpeechSynthesisUtterance > 'u')) {
      r.value = '当前设备无法使用系统语音朗读'
      return
    }
    const u = e.value,
      p = []
    let m = ''
    if (u && d) {
      const F = document.createTreeWalker(u, NodeFilter.SHOW_TEXT)
      let E
      for (; (E = F.nextNode()); ) {
        if (
          !d.intersectsNode(E) ||
          E.parentElement?.closest('.visually-hidden, .answer-media-trigger, .media-source')
        )
          continue
        const S = E,
          M = E === d.startContainer ? d.startOffset : 0,
          b = E === d.endContainer ? d.endOffset : S.length
        ;(p.push({ node: S, start: M, end: b, offset: m.length }), (m += S.data.slice(M, b)))
      }
    }
    const y = m.indexOf(l)
    function C(F, E) {
      if (y < 0 || typeof Highlight > 'u' || !CSS.highlights) return
      const S = []
      let M
      for (const J of p) {
        if (!J.node.isConnected || J.end > J.node.length) {
          s()
          return
        }
        const z = Math.max(0, y - J.offset),
          T = Math.min(J.end - J.start, y + F - J.offset)
        if (T <= z) continue
        const B = document.createRange()
        ;(B.setStart(J.node, J.start + z), B.setEnd(J.node, J.start + T), S.push(B), (M = B))
      }
      if ((CSS.highlights.set(Qr, new Highlight(...S)), !E || !M || !u)) return
      const b = M.cloneRange()
      b.setStart(b.endContainer, Math.max(0, b.endOffset - 1))
      const W = b.getBoundingClientRect(),
        j = u.getBoundingClientRect()
      if (W.top < j.top || W.bottom > j.bottom) {
        const J = u.clientHeight ? j.height / u.clientHeight : 1
        u.scrollTop += (W.top - j.top) / (J || 1)
      }
    }
    const _ = new SpeechSynthesisUtterance(l)
    ;((_.lang = 'zh-CN'),
      (t = _),
      (_.onboundary = (F) => {
        if (t !== _ || !Number.isFinite(F.charIndex)) return
        const E = F.name !== 'sentence' && F.charLength > 0 ? F.charLength : 1
        C(Math.min(l.length, Math.max(0, F.charIndex) + E), !0)
      }),
      (_.onend = () => {
        t === _ &&
          ((t = void 0),
          (i.value = !1),
          C(l.length, !1),
          (n = setTimeout(() => {
            ;((n = void 0), o())
          }, 2e3)))
      }),
      (_.onerror = () => {
        t === _ && (s(), (r.value = '语音播放失败或已中断，请重试'))
      }))
    try {
      ;(window.speechSynthesis.paused && window.speechSynthesis.resume(),
        (i.value = !0),
        window.speechSynthesis.speak(_))
    } catch {
      ;(s(), (r.value = '语音播放失败，请重试'))
    }
  }
  return (Ye(s), { read: a, stop: s, message: r })
}
const Nc = ['aria-label'],
  Fc = je({
    __name: 'GlassPanel',
    props: { ariaLabel: {} },
    setup(e) {
      return (t, n) => (
        V(),
        Z(
          'section',
          { class: 'glass-panel glass-surface', 'aria-label': e.ariaLabel },
          [er(t.$slots, 'default')],
          8,
          Nc
        )
      )
    }
  }),
  Hc = ['aria-label'],
  Bc = { class: 'selection-toolbar__mark' },
  Vc = ['aria-expanded'],
  Wc = ['aria-label'],
  zc = ['aria-label', 'aria-pressed'],
  jc = ['aria-label', 'aria-pressed'],
  Uc = ['aria-label', 'aria-pressed'],
  Kc = ['aria-label', 'aria-pressed'],
  qc = ['aria-label', 'aria-pressed'],
  Gc = { class: 'selection-toolbar__more' },
  Yc = ['aria-expanded'],
  Xc = { key: 0, class: 'selection-toolbar__menu', role: 'menu' },
  Zc = ['aria-pressed'],
  Jc = ['aria-pressed'],
  Qc = je({
    __name: 'TextSelectionToolbar',
    emits: ['action'],
    setup(e, { expose: t, emit: n }) {
      const i = n,
        r = K(),
        o = K(),
        s = K(!1),
        a = K(!1),
        l = K(!1),
        d = K(''),
        u = K(),
        p = K(),
        m = K({ left: 0, top: 0, below: !1 })
      let y,
        C = !1,
        _
      function F(R) {
        const x = R.getBoundingClientRect
        if (!x) return
        const $ = x.call(R)
        return $.width > 0 || $.height > 0 ? $ : void 0
      }
      function E(R, x) {
        if (R.focusNode)
          try {
            const U = document.createRange()
            ;(U.setStart(R.focusNode, R.focusOffset), U.collapse(!0))
            const c = F(U)
            if (c) return c
          } catch {}
        const $ = x.getClientRects
        if ($) {
          const U = Array.from($.call(x)).filter((c) => c.width > 0 && c.height > 0)
          if (U.length > 0) return U.at(-1)
        }
        return F(x)
      }
      function S(R) {
        let x = {
            top: 0,
            right: window.visualViewport?.width ?? window.innerWidth,
            bottom: window.visualViewport?.height ?? window.innerHeight,
            left: 0,
            width: window.visualViewport?.width ?? window.innerWidth,
            height: window.visualViewport?.height ?? window.innerHeight
          },
          $ = R.nodeType === Node.ELEMENT_NODE ? R : R.parentElement
        for (; $ && $ !== r.value; ) {
          const U = window.getComputedStyle($)
          if (/(auto|scroll|hidden|clip)/.test(`${U.overflow} ${U.overflowX} ${U.overflowY}`)) {
            const c = $.getBoundingClientRect()
            if (c.width > 0 && c.height > 0) {
              const f = Math.max(x.top, c.top),
                g = Math.min(x.right, c.right),
                w = Math.min(x.bottom, c.bottom),
                h = Math.max(x.left, c.left)
              x = {
                top: f,
                right: g,
                bottom: w,
                left: h,
                width: Math.max(0, g - h),
                height: Math.max(0, w - f)
              }
            }
          }
          $ = $.parentElement
        }
        return x
      }
      function M(R, x) {
        return R.bottom > x.top && R.top < x.bottom && R.right > x.left && R.left < x.right
      }
      function b(R, x) {
        const $ = r.value
        if (!$) return !1
        const U = x.commonAncestorContainer
        return $.contains(U.nodeType === Node.ELEMENT_NODE ? U : U.parentElement)
      }
      function W(R) {
        return ue(R).some((x) => x.parentElement?.closest('.transcript-panel__question'))
      }
      function j(R) {
        const x = R.commonAncestorContainer
        if (
          (x.nodeType === Node.ELEMENT_NODE ? x : x.parentElement)?.closest(
            '.answer-media-trigger, .media-source, img, video'
          )
        )
          return ''
        const U = document.createElement('div')
        return (
          U.append(R.cloneContents()),
          U.querySelectorAll(
            '.answer-media-trigger, .media-source, .visually-hidden, img, video'
          ).forEach((c) => c.remove()),
          U.textContent?.trim() ?? ''
        )
      }
      async function J() {
        const R = window.getSelection()
        if (!R || R.isCollapsed || R.rangeCount === 0) {
          ie()
          return
        }
        const x = R.getRangeAt(0),
          $ = j(x)
        if (!$ || !b(R, x) || W(x)) {
          ie()
          return
        }
        const U = E(R, x)
        if (!U) {
          ie()
          return
        }
        const c = S(R.focusNode ?? x.commonAncestorContainer)
        if (!M(U, c)) {
          ie()
          return
        }
        const f = fe(x)
        ;((_ = x.cloneRange()),
          (u.value = f.rating),
          (p.value = f.mark),
          (d.value = $),
          (s.value = !0),
          (a.value = !1),
          (l.value = !1),
          await Hn())
        const g = o.value?.offsetWidth ?? 360,
          w = o.value?.offsetHeight ?? 54,
          h = 12,
          v = window.visualViewport?.width ?? window.innerWidth,
          P = Math.min(Math.max(U.left + U.width / 2, g / 2 + h), v - g / 2 - h),
          I = U.top - w - h < c.top,
          N = I ? Math.min(U.bottom + h, c.bottom - w - h) : U.top - h
        m.value = { left: P, top: N, below: I }
      }
      function z() {
        ;(y !== void 0 && cancelAnimationFrame(y),
          (y = requestAnimationFrame(() => {
            ;((y = void 0), J())
          })))
      }
      function T() {
        if (C) {
          ie()
          return
        }
        z()
      }
      function B(R) {
        R.button === 0 && ((C = !0), ie())
      }
      function Y() {
        C && ((C = !1), z())
      }
      function O(R) {
        ;(R.shiftKey || ((R.ctrlKey || R.metaKey) && R.key.toLowerCase() === 'a')) &&
          ((C = !0), ie())
      }
      function ie() {
        ;((s.value = !1), (a.value = !1), (l.value = !1))
      }
      function he() {
        ;(ie(), (_ = void 0))
      }
      function Me(R) {
        const x = R.target
        !(x instanceof Node) || o.value?.contains(x) || r.value?.contains(x) || he()
      }
      function ne(R) {
        if (!(R.key !== 'Escape' || !s.value)) {
          if ((R.preventDefault(), l.value || a.value)) {
            const x = o.value?.querySelector('[aria-expanded="true"]')
            ;((l.value = !1), (a.value = !1), Hn(() => x?.focus()))
            return
          }
          ;(he(), window.getSelection()?.removeAllRanges())
        }
      }
      function ue(R) {
        const x = r.value,
          $ = []
        if (!x) return $
        const U = document.createTreeWalker(x, NodeFilter.SHOW_TEXT, {
          acceptNode(f) {
            const g = f.parentElement
            if (
              !f.textContent ||
              g?.closest('.visually-hidden, .answer-media-trigger, .media-source')
            )
              return NodeFilter.FILTER_REJECT
            try {
              return R.intersectsNode(f) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
            } catch {
              return NodeFilter.FILTER_REJECT
            }
          }
        })
        let c = U.nextNode()
        for (; c; ) ($.push(c), (c = U.nextNode()))
        return $
      }
      function fe(R) {
        const x = ue(R),
          $ = x.map((g) => {
            const w = g.parentElement?.closest('.text-selection-mark')?.classList
            return ['blue', 'green', 'yellow', 'red', 'purple'].find((h) =>
              w?.contains(`text-selection-mark--${h}`)
            )
          }),
          U = x.map((g) => {
            const w = g.parentElement
            if (w?.closest('.text-selection-like')) return 'like'
            if (w?.closest('.text-selection-dislike')) return 'dislike'
          }),
          c = $[0] && $.every((g) => g === $[0]) ? $[0] : void 0,
          f = U[0] && U.every((g) => g === U[0]) ? U[0] : void 0
        return { mark: c, rating: f }
      }
      function D(R) {
        const x = [
          ...(R instanceof HTMLElement && R.matches('.text-selection-decoration') ? [R] : []),
          ...R.querySelectorAll('.text-selection-decoration')
        ]
        for (const $ of x) G($)
        for (const $ of x.reverse())
          $.classList.contains('text-selection-generated') && $.replaceWith(...$.childNodes)
      }
      function G(R) {
        ;(R.classList.contains('text-selection-mark') &&
          R.classList.remove('is-highlight', 'is-bold'),
          R.classList.remove(
            'text-selection-decoration',
            'text-selection-mark',
            'text-selection-mark--blue',
            'text-selection-mark--green',
            'text-selection-mark--yellow',
            'text-selection-mark--red',
            'text-selection-mark--purple',
            'text-selection-like',
            'text-selection-dislike'
          ))
      }
      function ee() {
        const R = r.value
        if (!R) return
        const x = Array.from(R.querySelectorAll('.text-selection-decoration')).filter(
          ($) =>
            !$.textContent?.trim() &&
            !$.querySelector('.answer-media-trigger, .media-source, img, video')
        )
        for (const $ of x) G($)
        for (const $ of x.reverse())
          $.classList.contains('text-selection-generated') && $.replaceWith(...$.childNodes)
      }
      function re(R) {
        return !!(R.textContent || R.querySelector('*'))
      }
      function X(R) {
        const x = []
        let $ = R.parentElement
        for (; $ && $ !== r.value; )
          ($.classList.contains('text-selection-decoration') && x.push($), ($ = $.parentElement))
        const U = x.at(-1)
        if (!U) return R
        const c = document.createRange()
        ;(c.setStart(U, 0), c.setEndBefore(R))
        const f = c.cloneContents(),
          g = document.createRange()
        ;(g.setStartAfter(R), g.setEnd(U, U.childNodes.length))
        const w = g.cloneContents()
        let h = R
        for ($ = R.parentElement; $ && $ !== U; ) {
          const I = $.cloneNode(!1)
          ;(I.append(h), (h = I), ($ = $.parentElement))
        }
        const v = U.cloneNode(!1)
        v.append(h)
        const P = []
        if (re(f)) {
          const I = U.cloneNode(!1)
          ;(I.append(f), P.push(I))
        }
        if ((P.push(v), re(w))) {
          const I = U.cloneNode(!1)
          ;(I.append(w), P.push(I))
        }
        return (U.replaceWith(...P), v)
      }
      function de(R, x, $) {
        const U = R.extractContents(),
          c = document.createElement('span')
        ;(c.append(U), R.insertNode(c))
        const f = X(c)
        if ((D(f), !x && !$)) {
          c.replaceWith(...c.childNodes)
          return
        }
        ;(c.classList.add('text-selection-decoration', 'text-selection-generated'),
          x
            ? c.classList.add(
                'answer-rich-text__segment',
                'is-highlight',
                'is-bold',
                'text-selection-mark',
                `text-selection-mark--${x}`
              )
            : $ && c.classList.add(`text-selection-${$}`))
      }
      function oe(R, x) {
        let $,
          U = R.parentElement?.closest('.answer-rich-text__segment, .text-selection-decoration')
        for (; U; ) {
          const c = document.createRange()
          if (
            (c.selectNodeContents(U),
            !(
              x.compareBoundaryPoints(Range.START_TO_START, c) <= 0 &&
              x.compareBoundaryPoints(Range.END_TO_END, c) >= 0
            ))
          )
            break
          ;(($ = U),
            (U = U.parentElement?.closest(
              '.answer-rich-text__segment, .text-selection-decoration'
            )))
        }
        return $
      }
      function Ae(R, x) {
        const $ = window.getSelection(),
          U = _?.cloneRange() ?? $?.getRangeAt(0)?.cloneRange()
        if (!U) return
        let c, f
        R === 'mark'
          ? (c = p.value === x && !u.value ? void 0 : x)
          : (R === 'like' || R === 'dislike') && (f = u.value === R && !p.value ? void 0 : R)
        const g = new Map()
        for (const w of ue(U)) {
          const h = w.parentElement?.closest('.answer-rich-text, figcaption') ?? w.parentElement
          if (!h) continue
          const v = g.get(h) ?? []
          ;(v.push(w), g.set(h, v))
        }
        for (const w of [...g.values()].reverse()) {
          const h = w[0],
            v = w.at(-1),
            P = document.createRange(),
            I = U.startContainer === h ? U.startOffset : 0,
            N = U.endContainer === v ? U.endOffset : v.data.length,
            L = I === 0 ? oe(h, U) : void 0,
            Q = N === v.data.length ? oe(v, U) : void 0
          ;(L ? P.setStartBefore(L) : P.setStart(h, I),
            Q ? P.setEndAfter(Q) : P.setEnd(v, N),
            de(P, c, f))
        }
        ee()
      }
      function ve(R, x) {
        ;((R === 'mark' || R === 'like' || R === 'dislike') && Ae(R, x),
          i('action', R, d.value),
          he(),
          window.getSelection()?.removeAllRanges())
      }
      return (
        t({ getSelectionRange: () => _?.cloneRange() }),
        wt(() => {
          ;(document.addEventListener('selectionchange', T),
            document.addEventListener('pointerup', Y),
            document.addEventListener('pointercancel', Y),
            document.addEventListener('pointerdown', Me),
            document.addEventListener('keydown', ne),
            document.addEventListener('keyup', Y),
            window.addEventListener('resize', z),
            window.addEventListener('scroll', z, !0),
            window.visualViewport?.addEventListener('resize', z),
            window.visualViewport?.addEventListener('scroll', z))
        }),
        Ye(() => {
          ;(y !== void 0 && cancelAnimationFrame(y),
            document.removeEventListener('selectionchange', T),
            document.removeEventListener('pointerup', Y),
            document.removeEventListener('pointercancel', Y),
            document.removeEventListener('pointerdown', Me),
            document.removeEventListener('keydown', ne),
            document.removeEventListener('keyup', Y),
            window.removeEventListener('resize', z),
            window.removeEventListener('scroll', z, !0),
            window.visualViewport?.removeEventListener('resize', z),
            window.visualViewport?.removeEventListener('scroll', z))
        }),
        (R, x) => (
          V(),
          Z(
            Ee,
            null,
            [
              k(
                'div',
                {
                  ref_key: 'root',
                  ref: r,
                  class: 'text-selection-scope',
                  onPointerdownCapture: B,
                  onKeydownCapture: O
                },
                [er(R.$slots, 'default', {}, void 0, !0)],
                544
              ),
              (V(),
              Ne(Ji, { to: 'body' }, [
                s.value
                  ? (V(),
                    Z(
                      'div',
                      {
                        key: 0,
                        ref_key: 'toolbar',
                        ref: o,
                        class: ze([
                          'selection-toolbar',
                          { 'selection-toolbar--below': m.value.below }
                        ]),
                        style: ut({ left: `${m.value.left}px`, top: `${m.value.top}px` }),
                        role: 'toolbar',
                        'aria-label': A(H)('选中文字操作'),
                        onPointerdown: x[12] || (x[12] = et(() => {}, ['prevent']))
                      },
                      [
                        k(
                          'button',
                          { type: 'button', onClick: x[0] || (x[0] = ($) => ve('read')) },
                          [
                            x[13] ||
                              (x[13] = k(
                                'svg',
                                { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                [
                                  k('path', {
                                    d: 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.2-3.88v7.76A4.5 4.5 0 0 0 16.5 12Zm-2.2-8.5v2.06a7 7 0 0 1 0 12.88v2.06a9 9 0 0 0 0-17Z'
                                  })
                                ],
                                -1
                              )),
                            k('span', null, ce(A(H)('朗读')), 1)
                          ]
                        ),
                        k(
                          'button',
                          { type: 'button', onClick: x[1] || (x[1] = ($) => ve('follow-up')) },
                          [
                            x[14] ||
                              (x[14] = k(
                                'svg',
                                { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                [
                                  k('path', {
                                    d: 'M4 4h16v13H9l-5 4V4Zm3 4v2h10V8H7Zm0 4v2h7v-2H7Z'
                                  })
                                ],
                                -1
                              )),
                            k('span', null, ce(A(H)('追问')), 1)
                          ]
                        ),
                        k('div', Bc, [
                          k(
                            'button',
                            {
                              type: 'button',
                              'aria-haspopup': 'menu',
                              'aria-expanded': l.value,
                              onClick:
                                x[2] || (x[2] = ($) => ((l.value = !l.value), (a.value = !1)))
                            },
                            [
                              x[15] ||
                                (x[15] = k(
                                  'svg',
                                  { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                  [
                                    k('path', {
                                      d: 'm15.6 3.4 5 5-9.9 9.9-5.8.8.8-5.8 9.9-9.9ZM4 21h16v2H4v-2Zm3.4-8.2-.5 3.3 3.3-.5 7.6-7.6-2.8-2.8-7.6 7.6Z'
                                    })
                                  ],
                                  -1
                                )),
                              p.value
                                ? (V(),
                                  Z(
                                    'span',
                                    {
                                      key: 0,
                                      class: ze([
                                        'selection-toolbar__active-color',
                                        `is-${p.value}`
                                      ]),
                                      'aria-hidden': 'true'
                                    },
                                    null,
                                    2
                                  ))
                                : we('v-if', !0),
                              k('span', null, ce(A(H)('标记')), 1)
                            ],
                            8,
                            Vc
                          ),
                          l.value
                            ? (V(),
                              Z(
                                'div',
                                {
                                  key: 0,
                                  class: 'selection-toolbar__palette',
                                  role: 'menu',
                                  'aria-label': A(H)('标记颜色')
                                },
                                [
                                  k(
                                    'button',
                                    {
                                      type: 'button',
                                      class: 'selection-toolbar__swatch is-blue',
                                      role: 'menuitem',
                                      'aria-label': A(H)('蓝色标记'),
                                      'aria-pressed': p.value === 'blue',
                                      onClick: x[3] || (x[3] = ($) => ve('mark', 'blue'))
                                    },
                                    null,
                                    8,
                                    zc
                                  ),
                                  k(
                                    'button',
                                    {
                                      type: 'button',
                                      class: 'selection-toolbar__swatch is-green',
                                      role: 'menuitem',
                                      'aria-label': A(H)('绿色标记'),
                                      'aria-pressed': p.value === 'green',
                                      onClick: x[4] || (x[4] = ($) => ve('mark', 'green'))
                                    },
                                    null,
                                    8,
                                    jc
                                  ),
                                  k(
                                    'button',
                                    {
                                      type: 'button',
                                      class: 'selection-toolbar__swatch is-yellow',
                                      role: 'menuitem',
                                      'aria-label': A(H)('黄色标记'),
                                      'aria-pressed': p.value === 'yellow',
                                      onClick: x[5] || (x[5] = ($) => ve('mark', 'yellow'))
                                    },
                                    null,
                                    8,
                                    Uc
                                  ),
                                  k(
                                    'button',
                                    {
                                      type: 'button',
                                      class: 'selection-toolbar__swatch is-red',
                                      role: 'menuitem',
                                      'aria-label': A(H)('红色标记'),
                                      'aria-pressed': p.value === 'red',
                                      onClick: x[6] || (x[6] = ($) => ve('mark', 'red'))
                                    },
                                    null,
                                    8,
                                    Kc
                                  ),
                                  k(
                                    'button',
                                    {
                                      type: 'button',
                                      class: 'selection-toolbar__swatch is-purple',
                                      role: 'menuitem',
                                      'aria-label': A(H)('紫色标记'),
                                      'aria-pressed': p.value === 'purple',
                                      onClick: x[7] || (x[7] = ($) => ve('mark', 'purple'))
                                    },
                                    null,
                                    8,
                                    qc
                                  )
                                ],
                                8,
                                Wc
                              ))
                            : we('v-if', !0)
                        ]),
                        k('div', Gc, [
                          k(
                            'button',
                            {
                              type: 'button',
                              'aria-haspopup': 'menu',
                              'aria-expanded': a.value,
                              onClick:
                                x[8] || (x[8] = ($) => ((a.value = !a.value), (l.value = !1)))
                            },
                            [
                              x[16] ||
                                (x[16] = k(
                                  'svg',
                                  { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                  [
                                    k('path', {
                                      d: 'M5 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z'
                                    })
                                  ],
                                  -1
                                )),
                              k('span', null, ce(A(H)('更多')), 1)
                            ],
                            8,
                            Yc
                          ),
                          a.value
                            ? (V(),
                              Z('div', Xc, [
                                k(
                                  'button',
                                  {
                                    type: 'button',
                                    role: 'menuitem',
                                    'aria-pressed': u.value === 'like',
                                    onClick: x[9] || (x[9] = ($) => ve('like'))
                                  },
                                  [
                                    x[17] ||
                                      (x[17] = k(
                                        'svg',
                                        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                        [
                                          k('path', {
                                            d: 'M2 10h4v10H2V10Zm6 10V9l4-7 2 1v5h6l2 2-2 10H8Z'
                                          })
                                        ],
                                        -1
                                      )),
                                    k('span', null, ce(A(H)('喜欢')), 1)
                                  ],
                                  8,
                                  Zc
                                ),
                                k(
                                  'button',
                                  {
                                    type: 'button',
                                    role: 'menuitem',
                                    'aria-pressed': u.value === 'dislike',
                                    onClick: x[10] || (x[10] = ($) => ve('dislike'))
                                  },
                                  [
                                    x[18] ||
                                      (x[18] = k(
                                        'svg',
                                        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                        [
                                          k('path', {
                                            d: 'M2 4h4v10H2V4Zm6 0v11l4 7 2-1v-5h6l2-2-2-10H8Z'
                                          })
                                        ],
                                        -1
                                      )),
                                    k('span', null, ce(A(H)('不喜欢')), 1)
                                  ],
                                  8,
                                  Jc
                                ),
                                k(
                                  'button',
                                  {
                                    type: 'button',
                                    role: 'menuitem',
                                    onClick: x[11] || (x[11] = ($) => ve('feedback'))
                                  },
                                  [
                                    x[19] ||
                                      (x[19] = k(
                                        'svg',
                                        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
                                        [
                                          k('path', {
                                            d: 'M12 2 3 6v6c0 5.1 3.84 9.74 9 11 5.16-1.26 9-5.9 9-11V6l-9-4Zm-1 6h2v6h-2V8Zm0 8h2v2h-2v-2Z'
                                          })
                                        ],
                                        -1
                                      )),
                                    k('span', null, ce(A(H)('反馈与举报')), 1)
                                  ]
                                )
                              ]))
                            : we('v-if', !0)
                        ])
                      ],
                      46,
                      Hc
                    ))
                  : we('v-if', !0)
              ]))
            ],
            64
          )
        )
      )
    }
  }),
  eu = Fe(Qc, [['__scopeId', 'data-v-b0cfbda7']])
typeof window < 'u' &&
  (window.NodeList &&
    !NodeList.prototype.forEach &&
    (NodeList.prototype.forEach = Array.prototype.forEach),
  typeof window.CustomEvent != 'function' &&
    (window.CustomEvent = function (t, n) {
      n = n || { bubbles: !1, cancelable: !1, detail: null }
      var i = document.createEvent('CustomEvent')
      return (i.initCustomEvent(t, n.bubbles, n.cancelable, n.detail), i)
    }))
const tu = typeof document < 'u' && !!document.documentMode
let yi
function nu() {
  return yi || (yi = document.createElement('div').style)
}
const eo = ['webkit', 'moz', 'ms'],
  Sn = {}
function dr(e) {
  if (Sn[e]) return Sn[e]
  const t = nu()
  if (e in t) return (Sn[e] = e)
  const n = e[0].toUpperCase() + e.slice(1)
  let i = eo.length
  for (; i--; ) {
    const r = `${eo[i]}${n}`
    if (r in t) return (Sn[e] = r)
  }
}
function Tn(e, t) {
  return parseFloat(t[dr(e)]) || 0
}
function En(e, t, n = window.getComputedStyle(e)) {
  const i = t === 'border' ? 'Width' : ''
  return {
    left: Tn(`${t}Left${i}`, n),
    right: Tn(`${t}Right${i}`, n),
    top: Tn(`${t}Top${i}`, n),
    bottom: Tn(`${t}Bottom${i}`, n)
  }
}
function Ht(e, t, n) {
  e.style[dr(t)] = n
}
function iu(e, t) {
  const n = dr('transform')
  Ht(e, 'transition', `${n} ${t.duration}ms ${t.easing}`)
}
function ru(e, { x: t, y: n, scale: i, isSVG: r }, o) {
  if ((Ht(e, 'transform', `scale(${i}) translate(${t}px, ${n}px)`), r && tu)) {
    const s = window.getComputedStyle(e).getPropertyValue('transform')
    e.setAttribute('transform', s)
  }
}
function bi(e) {
  let t = e.parentNode
  ;(!t || t.nodeType !== 1) && (t = document.documentElement)
  const n = window.getComputedStyle(e),
    i = window.getComputedStyle(t),
    r = e.getBoundingClientRect(),
    o = t.getBoundingClientRect()
  return {
    elem: {
      style: n,
      width: r.width,
      height: r.height,
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
      margin: En(e, 'margin', n),
      border: En(e, 'border', n)
    },
    parent: {
      style: i,
      width: o.width,
      height: o.height,
      top: o.top,
      bottom: o.bottom,
      left: o.left,
      right: o.right,
      padding: En(t, 'padding', i),
      border: En(t, 'border', i)
    }
  }
}
let gn = { down: 'mousedown', move: 'mousemove', up: 'mouseup mouseleave' }
typeof window < 'u' &&
  (typeof window.PointerEvent == 'function'
    ? (gn = {
        down: 'pointerdown',
        move: 'pointermove',
        up: 'pointerup pointerleave pointercancel'
      })
    : typeof window.TouchEvent == 'function' &&
      (gn = { down: 'touchstart', move: 'touchmove', up: 'touchend touchcancel' }))
function wi(e, t, n, i) {
  gn[e].split(' ').forEach((r) => {
    t.addEventListener(r, n, i)
  })
}
function _i(e, t, n) {
  gn[e].split(' ').forEach((i) => {
    t.removeEventListener(i, n)
  })
}
function xs(e, t) {
  let n = e.length
  for (; n--; ) if (e[n].pointerId === t.pointerId) return n
  return -1
}
function Ni(e, t) {
  let n
  if (t.touches) {
    n = 0
    for (const i of t.touches) ((i.pointerId = n++), Ni(e, i))
    return
  }
  ;((n = xs(e, t)), n > -1 && e.splice(n, 1), e.push(t))
}
function ou(e, t) {
  if (t.touches) {
    for (; e.length; ) e.pop()
    return
  }
  const n = xs(e, t)
  n > -1 && e.splice(n, 1)
}
function to(e) {
  e = e.slice(0)
  let t = e.pop(),
    n
  for (; (n = e.pop()); )
    t = {
      clientX: (n.clientX - t.clientX) / 2 + t.clientX,
      clientY: (n.clientY - t.clientY) / 2 + t.clientY
    }
  return t
}
function xi(e) {
  if (e.length < 2) return 0
  const t = e[0],
    n = e[1]
  return Math.sqrt(
    Math.pow(Math.abs(n.clientX - t.clientX), 2) + Math.pow(Math.abs(n.clientY - t.clientY), 2)
  )
}
function su(e) {
  let t = e
  for (; t && t.parentNode; ) {
    if (t.parentNode === document) return !0
    t = t.parentNode instanceof ShadowRoot ? t.parentNode.host : t.parentNode
  }
  return !1
}
function au(e) {
  return (e.getAttribute('class') || '').trim()
}
function lu(e, t) {
  return e.nodeType === 1 && ` ${au(e)} `.indexOf(` ${t} `) > -1
}
function cu(e, t) {
  for (let n = e; n != null; n = n.parentNode)
    if (lu(n, t.excludeClass) || t.exclude.indexOf(n) > -1) return !0
  return !1
}
const uu = /^http:[\w\.\/]+svg$/
function du(e) {
  return uu.test(e.namespaceURI) && e.nodeName.toLowerCase() !== 'svg'
}
function fu(e) {
  const t = {}
  for (const n in e) e.hasOwnProperty(n) && (t[n] = e[n])
  return t
}
const Cs = {
  animate: !1,
  canvas: !1,
  cursor: 'move',
  disablePan: !1,
  disableZoom: !1,
  disableXAxis: !1,
  disableYAxis: !1,
  duration: 200,
  easing: 'ease-in-out',
  exclude: [],
  excludeClass: 'panzoom-exclude',
  handleStartEvent: (e) => {
    ;(e.preventDefault(), e.stopPropagation())
  },
  maxScale: 4,
  minScale: 0.125,
  overflow: 'hidden',
  panOnlyWhenZoomed: !1,
  pinchAndPan: !1,
  relative: !1,
  setTransform: ru,
  startX: 0,
  startY: 0,
  startScale: 1,
  step: 0.3,
  touchAction: 'none'
}
function Ss(e, t) {
  if (!e) throw new Error('Panzoom requires an element as an argument')
  if (e.nodeType !== 1) throw new Error('Panzoom requires an element with a nodeType of 1')
  if (!su(e))
    throw new Error('Panzoom should be called on elements that have been attached to the DOM')
  t = { ...Cs, ...t }
  const n = du(e),
    i = e.parentNode
  ;((i.style.overflow = t.overflow),
    (i.style.userSelect = 'none'),
    (i.style.touchAction = t.touchAction),
    ((t.canvas ? i : e).style.cursor = t.cursor),
    (e.style.userSelect = 'none'),
    (e.style.touchAction = t.touchAction),
    Ht(e, 'transformOrigin', typeof t.origin == 'string' ? t.origin : n ? '0 0' : '50% 50%'))
  function r() {
    ;((i.style.overflow = ''),
      (i.style.userSelect = ''),
      (i.style.touchAction = ''),
      (i.style.cursor = ''),
      (e.style.cursor = ''),
      (e.style.userSelect = ''),
      (e.style.touchAction = ''),
      Ht(e, 'transformOrigin', ''))
  }
  function o(D = {}) {
    for (const G in D) D.hasOwnProperty(G) && (t[G] = D[G])
    ;((D.hasOwnProperty('cursor') || D.hasOwnProperty('canvas')) &&
      ((i.style.cursor = e.style.cursor = ''), ((t.canvas ? i : e).style.cursor = t.cursor)),
      D.hasOwnProperty('overflow') && (i.style.overflow = D.overflow),
      D.hasOwnProperty('touchAction') &&
        ((i.style.touchAction = D.touchAction), (e.style.touchAction = D.touchAction)))
  }
  let s = 0,
    a = 0,
    l = 1,
    d = !1
  ;(_(t.startScale, { animate: !1, force: !0 }),
    setTimeout(() => {
      C(t.startX, t.startY, { animate: !1, force: !0 })
    }))
  function u(D, G, ee) {
    if (ee.silent) return
    const re = new CustomEvent(D, { detail: G })
    e.dispatchEvent(re)
  }
  function p(D, G, ee) {
    const re = { x: s, y: a, scale: l, isSVG: n, originalEvent: ee }
    return (
      requestAnimationFrame(() => {
        ;(typeof G.animate == 'boolean' && (G.animate ? iu(e, G) : Ht(e, 'transition', 'none')),
          G.setTransform(e, re, G),
          u(D, re, G),
          u('panzoomchange', re, G))
      }),
      re
    )
  }
  function m(D, G, ee, re) {
    const X = { ...t, ...re },
      de = { x: s, y: a, opts: X }
    if (!re?.force && (X.disablePan || (X.panOnlyWhenZoomed && l === X.startScale))) return de
    if (
      ((D = parseFloat(D)),
      (G = parseFloat(G)),
      X.disableXAxis || (de.x = (X.relative ? s : 0) + D),
      X.disableYAxis || (de.y = (X.relative ? a : 0) + G),
      X.contain)
    ) {
      const oe = bi(e),
        Ae = oe.elem.width / l,
        ve = oe.elem.height / l,
        R = Ae * ee,
        x = ve * ee,
        $ = (R - Ae) / 2,
        U = (x - ve) / 2
      if (X.contain === 'inside') {
        const c = (-oe.elem.margin.left - oe.parent.padding.left + $) / ee,
          f =
            (oe.parent.width -
              R -
              oe.parent.padding.left -
              oe.elem.margin.left -
              oe.parent.border.left -
              oe.parent.border.right +
              $) /
            ee
        de.x = Math.max(Math.min(de.x, f), c)
        const g = (-oe.elem.margin.top - oe.parent.padding.top + U) / ee,
          w =
            (oe.parent.height -
              x -
              oe.parent.padding.top -
              oe.elem.margin.top -
              oe.parent.border.top -
              oe.parent.border.bottom +
              U) /
            ee
        de.y = Math.max(Math.min(de.y, w), g)
      } else if (X.contain === 'outside') {
        const c =
            (-(R - oe.parent.width) -
              oe.parent.padding.left -
              oe.parent.border.left -
              oe.parent.border.right +
              $) /
            ee,
          f = ($ - oe.parent.padding.left) / ee
        de.x = Math.max(Math.min(de.x, f), c)
        const g =
            (-(x - oe.parent.height) -
              oe.parent.padding.top -
              oe.parent.border.top -
              oe.parent.border.bottom +
              U) /
            ee,
          w = (U - oe.parent.padding.top) / ee
        de.y = Math.max(Math.min(de.y, w), g)
      }
    }
    return (X.roundPixels && ((de.x = Math.round(de.x)), (de.y = Math.round(de.y))), de)
  }
  function y(D, G) {
    const ee = { ...t, ...G },
      re = { scale: l, opts: ee }
    if (!G?.force && ee.disableZoom) return re
    let X = t.minScale,
      de = t.maxScale
    if (ee.contain) {
      const oe = bi(e),
        Ae = oe.elem.width / l,
        ve = oe.elem.height / l
      if (Ae > 1 && ve > 1) {
        const R = oe.parent.width - oe.parent.border.left - oe.parent.border.right,
          x = oe.parent.height - oe.parent.border.top - oe.parent.border.bottom,
          $ = R / Ae,
          U = x / ve
        t.contain === 'inside'
          ? (de = Math.min(de, $, U))
          : t.contain === 'outside' && (X = Math.max(X, $, U))
      }
    }
    return ((re.scale = Math.min(Math.max(D, X), de)), re)
  }
  function C(D, G, ee, re) {
    const X = m(D, G, l, ee)
    return s !== X.x || a !== X.y
      ? ((s = X.x), (a = X.y), p('panzoompan', X.opts, re))
      : { x: s, y: a, scale: l, isSVG: n, originalEvent: re }
  }
  function _(D, G, ee) {
    const re = y(D, G),
      X = re.opts
    if (!G?.force && X.disableZoom) return
    D = re.scale
    let de = s,
      oe = a
    if (X.focal) {
      const ve = X.focal
      ;((de = (ve.x / D - ve.x / l + s * D) / D), (oe = (ve.y / D - ve.y / l + a * D) / D))
    }
    const Ae = m(de, oe, D, { relative: !1, force: !0 })
    return ((s = Ae.x), (a = Ae.y), (l = D), p('panzoomzoom', X, ee))
  }
  function F(D, G) {
    const ee = { ...t, animate: !0, ...G }
    return _(l * Math.exp((D ? 1 : -1) * ee.step), ee)
  }
  function E(D) {
    return F(!0, D)
  }
  function S(D) {
    return F(!1, D)
  }
  function M(D, G, ee, re) {
    const X = bi(e),
      de = {
        width:
          X.parent.width -
          X.parent.padding.left -
          X.parent.padding.right -
          X.parent.border.left -
          X.parent.border.right,
        height:
          X.parent.height -
          X.parent.padding.top -
          X.parent.padding.bottom -
          X.parent.border.top -
          X.parent.border.bottom
      }
    let oe =
        G.clientX -
        X.parent.left -
        X.parent.padding.left -
        X.parent.border.left -
        X.elem.margin.left,
      Ae = G.clientY - X.parent.top - X.parent.padding.top - X.parent.border.top - X.elem.margin.top
    n || ((oe -= X.elem.width / l / 2), (Ae -= X.elem.height / l / 2))
    const ve = { x: (oe / de.width) * (de.width * D), y: (Ae / de.height) * (de.height * D) }
    return _(D, { ...ee, animate: !1, focal: ve }, re)
  }
  function b(D, G) {
    D.preventDefault()
    const ee = { ...t, ...G, animate: !1 },
      X = (D.deltaY === 0 && D.deltaX ? D.deltaX : D.deltaY) < 0 ? 1 : -1,
      de = y(l * Math.exp((X * ee.step) / 3), ee).scale
    return M(de, D, ee, D)
  }
  function W(D) {
    const G = { ...t, animate: !0, force: !0, ...D }
    l = y(G.startScale, G).scale
    const ee = m(G.startX, G.startY, l, G)
    return ((s = ee.x), (a = ee.y), p('panzoomreset', G))
  }
  let j, J, z, T, B, Y
  const O = []
  function ie(D) {
    if (cu(D.target, t)) return
    ;(Ni(O, D),
      (d = !0),
      t.handleStartEvent(D),
      (j = s),
      (J = a),
      u('panzoomstart', { x: s, y: a, scale: l, isSVG: n, originalEvent: D }, t))
    const G = to(O)
    ;((z = G.clientX), (T = G.clientY), (B = l), (Y = xi(O)))
  }
  function he(D) {
    if (!d || j === void 0 || J === void 0 || z === void 0 || T === void 0) return
    Ni(O, D)
    const G = to(O),
      ee = O.length > 1
    let re = l
    if (ee) {
      Y === 0 && (Y = xi(O))
      const X = xi(O) - Y
      ;((re = y((X * t.step) / 80 + B).scale), M(re, G, { animate: !1 }, D))
    }
    ;(!ee || t.pinchAndPan) &&
      C(j + (G.clientX - z) / re, J + (G.clientY - T) / re, { animate: !1 }, D)
  }
  function Me(D) {
    ;(O.length === 1 && u('panzoomend', { x: s, y: a, scale: l, isSVG: n, originalEvent: D }, t),
      ou(O, D),
      d && ((d = !1), (j = J = z = T = void 0)))
  }
  let ne = !1
  function ue() {
    ne ||
      ((ne = !0),
      wi('down', t.canvas ? i : e, ie),
      wi('move', document, he, { passive: !0 }),
      wi('up', document, Me, { passive: !0 }))
  }
  function fe() {
    ;((ne = !1), _i('down', t.canvas ? i : e, ie), _i('move', document, he), _i('up', document, Me))
  }
  return (
    t.noBind || ue(),
    {
      bind: ue,
      destroy: fe,
      eventNames: gn,
      getPan: () => ({ x: s, y: a }),
      getScale: () => l,
      getOptions: () => fu(t),
      handleDown: ie,
      handleMove: he,
      handleUp: Me,
      pan: C,
      reset: W,
      resetStyle: r,
      setOptions: o,
      setStyle: (D, G) => Ht(e, D, G),
      zoom: _,
      zoomIn: E,
      zoomOut: S,
      zoomToPoint: M,
      zoomWithWheel: b
    }
  )
}
Ss.defaultOptions = Cs
const pu = ['aria-label'],
  hu = ['src', 'alt'],
  gu = ['aria-label'],
  mu = ['aria-label', 'disabled'],
  vu = { 'aria-live': 'polite' },
  yu = ['aria-label', 'disabled'],
  bu = ['disabled'],
  kn = 1,
  no = 8,
  An = 0.25,
  Mn = 48,
  wu = je({
    __name: 'ImageViewer',
    props: { src: {}, alt: {} },
    emits: ['load', 'error'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = K(),
        o = K(1),
        s = ge(() => `${Math.round(o.value * 100)}%`)
      let a
      function l() {
        o.value = a?.getScale() ?? 1
      }
      function d() {
        if (!a || a.getScale() > kn) return
        const { x: E, y: S } = a.getPan()
        ;(E !== 0 || S !== 0) && a.reset({ animate: !0 })
      }
      function u() {
        r.value &&
          (r.value.removeEventListener('panzoomchange', l),
          r.value.removeEventListener('panzoomend', d),
          a?.destroy(),
          (a = Ss(r.value, {
            canvas: !0,
            duration: 500,
            easing: 'ease-in-out',
            maxScale: no,
            minScale: kn,
            step: An,
            panOnlyWhenZoomed: !0
          })),
          r.value.addEventListener('panzoomchange', l),
          r.value.addEventListener('panzoomend', d),
          l())
      }
      function p() {
        a && a.zoom(Math.min(a.getScale() * Math.exp(An), no), { animate: !0 })
      }
      function m() {
        if (!a) return
        const E = a.getScale() * Math.exp(-An)
        E <= kn ? y() : a.zoom(E, { animate: !0 })
      }
      function y() {
        a?.reset({ animate: !0 })
      }
      function C(E) {
        if (!a) return
        const M = (E.deltaY === 0 && E.deltaX ? E.deltaX : E.deltaY) < 0 ? 1 : -1,
          b = a.getScale() * Math.exp((M * An) / 3)
        M < 0 && b <= kn ? y() : a.zoomWithWheel(E)
      }
      function _() {
        a && (a.getScale() > 1 ? y() : a.zoom(2, { animate: !0 }))
      }
      function F(E) {
        if (E.key === '+' || E.key === '=') p()
        else if (E.key === '-') m()
        else if (E.key === '0' || E.key === 'Home') y()
        else if (E.key === 'ArrowLeft') a?.pan(-Mn, 0, { relative: !0, animate: !0 })
        else if (E.key === 'ArrowRight') a?.pan(Mn, 0, { relative: !0, animate: !0 })
        else if (E.key === 'ArrowUp') a?.pan(0, -Mn, { relative: !0, animate: !0 })
        else if (E.key === 'ArrowDown') a?.pan(0, Mn, { relative: !0, animate: !0 })
        else return
        E.preventDefault()
      }
      return (
        Re(
          () => n.src,
          async () => {
            ;(await Hn(), u())
          }
        ),
        wt(u),
        Ye(() => {
          ;(r.value?.removeEventListener('panzoomchange', l),
            r.value?.removeEventListener('panzoomend', d),
            a?.destroy())
        }),
        (E, S) => (
          V(),
          Z(
            'div',
            {
              class: 'image-viewer',
              tabindex: '0',
              'aria-label': A(H)(
                '图片查看器，可使用滚轮或双指缩放、拖动查看细节，也可使用加减号缩放、方向键移动、Home 键还原'
              ),
              onWheel: et(C, ['prevent']),
              onDblclick: _,
              onKeydown: F
            },
            [
              k(
                'img',
                {
                  ref_key: 'image',
                  ref: r,
                  src: e.src,
                  alt: e.alt,
                  draggable: 'false',
                  onLoad: S[0] || (S[0] = (M) => i('load')),
                  onError: S[1] || (S[1] = (M) => i('error'))
                },
                null,
                40,
                hu
              ),
              k(
                'div',
                {
                  class: 'image-viewer__controls panzoom-exclude',
                  'aria-label': A(H)('图片缩放控制'),
                  onDblclick: S[2] || (S[2] = et(() => {}, ['stop']))
                },
                [
                  k(
                    'button',
                    {
                      type: 'button',
                      'aria-label': A(H)('缩小图片'),
                      disabled: o.value <= 1,
                      onClick: m
                    },
                    ' − ',
                    8,
                    mu
                  ),
                  k('output', vu, ce(s.value), 1),
                  k(
                    'button',
                    {
                      type: 'button',
                      'aria-label': A(H)('放大图片'),
                      disabled: o.value >= 8,
                      onClick: p
                    },
                    ' ＋ ',
                    8,
                    yu
                  ),
                  k(
                    'button',
                    {
                      type: 'button',
                      class: 'image-viewer__reset',
                      disabled: o.value === 1,
                      onClick: y
                    },
                    ce(A(H)('还原')),
                    9,
                    bu
                  )
                ],
                40,
                gu
              )
            ],
            40,
            pu
          )
        )
      )
    }
  }),
  _u = Fe(wu, [['__scopeId', 'data-v-dd49d8c0']]),
  xu = { class: 'media-source' },
  Cu = je({
    __name: 'MediaSource',
    props: { source: { default: void 0 } },
    setup(e) {
      return (t, n) => (
        V(),
        Z('p', xu, ce(A(H)('引用来源')) + '：' + ce(e.source?.trim() || A(H)('未提供')), 1)
      )
    }
  }),
  ii = Fe(Cu, [['__scopeId', 'data-v-9a9737e5']]),
  Su = {},
  Tu = { class: 'play-badge', 'aria-hidden': 'true' }
function Eu(e, t) {
  return (
    V(),
    Z('span', Tu, [
      ...(t[0] ||
        (t[0] = [k('svg', { viewBox: '0 0 24 24' }, [k('path', { d: 'm8 5 11 7-11 7Z' })], -1)]))
    ])
  )
}
const ku = Fe(Su, [
    ['render', Eu],
    ['__scopeId', 'data-v-1610f8ff']
  ]),
  Kt = ca({ volume: 1, muted: !1 })
function Rn(e, t) {
  Number.isFinite(e) &&
    ((e = Math.max(0, Math.min(1, e))),
    !(Kt.value.volume === e && Kt.value.muted === t) && (Kt.value = { volume: e, muted: t }))
}
const Au = ['tabindex'],
  Mu = ['src', 'poster', 'aria-label', 'preload', 'tabindex'],
  Ru = ['inert', 'aria-hidden', 'aria-label'],
  Pu = ['aria-label', 'inert', 'aria-hidden'],
  Lu = ['aria-label', 'disabled'],
  $u = { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  Iu = { key: 0, d: 'M7 5h3v14H7zM14 5h3v14h-3z' },
  Ou = { key: 1, d: 'm8 5 11 7-11 7Z' },
  Du = ['aria-label', 'max', 'value', 'disabled', 'aria-valuetext'],
  Nu = ['onKeydown'],
  Fu = ['textContent'],
  Hu = ['aria-label', 'aria-expanded', 'aria-controls'],
  Bu = { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  Vu = { key: 0, class: 'icon-stroke', d: 'm16 9 5 6m0-6-5 6' },
  Wu = { key: 1, class: 'icon-stroke', d: 'M16 8q5 4 0 8' },
  zu = ['id', 'inert', 'aria-hidden'],
  ju = ['aria-label', 'aria-valuetext', 'value'],
  Uu = ['aria-label'],
  Ku = { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  qu = ['d'],
  Gu = { key: 1, class: 'video-player__error', role: 'alert' },
  Yu = { key: 2, class: 'video-player__message', role: 'status' },
  Xu = 3e3,
  Zu = je({
    __name: 'VideoPlayer',
    props: {
      src: {},
      poster: { default: void 0 },
      title: { default: '视频' },
      preview: { type: Boolean, default: !1 },
      modalFullscreen: { type: Boolean, default: void 0 },
      posterFit: { default: 'contain' },
      preload: { default: 'metadata' }
    },
    emits: ['loadedmetadata', 'loadeddata', 'error', 'update:modalFullscreen'],
    setup(e, { expose: t, emit: n }) {
      const i = e,
        r = n,
        o = K(),
        s = K(),
        a = K(!1),
        l = K(!1),
        d = K(!1),
        u = K(0),
        p = K(0),
        m = ge(() => Kt.value.volume),
        y = ge(() => Kt.value.muted)
      let C = !1
      const _ = K(!1),
        F = K(),
        E = K(),
        S = Vn(),
        M = K(!1),
        b = ge(() => i.modalFullscreen ?? M.value),
        W = K(''),
        j = K(!0)
      let J,
        z = !1
      const T = ge(() => (p.value > 0 ? (u.value / p.value) * 100 : 0)),
        B = ge(() => `${D(u.value)} / ${D(p.value)}`),
        Y = ge(() => Math.round((y.value ? 0 : m.value) * 100))
      function O() {
        ;(J && clearTimeout(J),
          !(i.preview || !b.value) &&
            (J = setTimeout(() => {
              if (z) {
                O()
                return
              }
              ;((j.value = !1), (_.value = !1))
              const h = document.activeElement
              h instanceof HTMLElement &&
                o.value?.contains(h) &&
                h !== o.value &&
                o.value.focus({ preventScroll: !0 })
            }, Xu)))
      }
      function ie() {
        ;((j.value = !0), O())
      }
      function he(h) {
        i.preview || (j.value || (h.preventDefault(), h.stopPropagation()), ie())
      }
      function Me() {
        i.preview || !j.value || ((z = !0), O())
      }
      function ne() {
        z && ((z = !1), O())
      }
      function ue() {
        j.value && O()
      }
      function fe(h) {
        i.preview || (h.pointerType === 'mouse' ? ie() : ue())
      }
      function D(h) {
        const v = Math.floor(Number.isFinite(h) ? Math.max(0, h) : 0),
          P = Math.floor(v / 60)
        return P >= 60
          ? `${Math.floor(P / 60)}:${String(P % 60).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
          : `${P}:${String(v % 60).padStart(2, '0')}`
      }
      function G() {
        u.value = s.value?.currentTime ?? 0
        const h = s.value?.duration ?? 0
        p.value = Number.isFinite(h) ? h : 0
      }
      function ee() {
        C || !s.value || Rn(s.value.volume, s.value.muted)
      }
      function re() {
        if (s.value) {
          C = !0
          try {
            ;((s.value.volume = m.value), (s.value.muted = y.value))
          } finally {
            C = !1
          }
        }
      }
      Re([s, Kt], re, { flush: 'sync' })
      async function X() {
        const h = s.value
        if (!(!h || i.preview || d.value)) {
          if ((ie(), (W.value = ''), !h.paused)) {
            h.pause()
            return
          }
          try {
            await h.play()
          } catch {
            W.value = H('播放未能开始，请重试')
          }
        }
      }
      function de(h) {
        if (!s.value || p.value <= 0) return
        const v = Number(h.target.value)
        ;((s.value.currentTime = Math.max(0, Math.min(p.value, v))), G())
      }
      function oe(h) {
        Rn(Number(h.target.value), !1)
      }
      function Ae() {
        m.value === 0 ? Rn(0.5, !1) : Rn(m.value, !y.value)
      }
      function ve() {
        _.value ? Ae() : (_.value = !0)
      }
      function R(h) {
        h.target instanceof Node && !F.value?.contains(h.target) && (_.value = !1)
      }
      function x(h) {
        ;(!(h.relatedTarget instanceof Node) || !F.value?.contains(h.relatedTarget)) &&
          (_.value = !1)
      }
      function $() {
        ;((_.value = !1), E.value?.focus())
      }
      function U() {
        M.value = document.fullscreenElement === o.value
      }
      Re(b, ie)
      async function c() {
        if (i.modalFullscreen !== void 0) {
          r('update:modalFullscreen', !i.modalFullscreen)
          return
        }
        try {
          document.fullscreenElement === o.value
            ? await document.exitFullscreen()
            : await o.value?.requestFullscreen()
        } catch {
          W.value = H('暂时无法进入全屏')
        }
      }
      function f() {
        ;((d.value = !1), (W.value = ''), s.value?.load())
      }
      function g() {
        ;((d.value = !0), (a.value = !1), r('error'))
      }
      function w(h) {
        ;(i.preview || ie(),
          !(
            i.preview ||
            h.target instanceof HTMLInputElement ||
            h.target instanceof HTMLButtonElement
          ) &&
            (h.code === 'Space' || h.key === ' ') &&
            (h.preventDefault(), X()))
      }
      return (
        Re(
          () => i.src,
          () => {
            ;(s.value?.pause(),
              (a.value = !1),
              (l.value = !1),
              (d.value = !1),
              (u.value = 0),
              (p.value = 0),
              (W.value = ''),
              (_.value = !1),
              ie())
          }
        ),
        wt(() => {
          ;(document.addEventListener('fullscreenchange', U),
            document.addEventListener('pointerdown', R, !0),
            document.addEventListener('pointerup', ne, !0),
            document.addEventListener('pointercancel', ne, !0),
            window.addEventListener('blur', ne),
            O())
        }),
        Ye(() => {
          ;(document.removeEventListener('fullscreenchange', U),
            document.removeEventListener('pointerdown', R, !0),
            document.removeEventListener('pointerup', ne, !0),
            document.removeEventListener('pointercancel', ne, !0),
            window.removeEventListener('blur', ne),
            J && clearTimeout(J),
            s.value?.pause(),
            document.fullscreenElement === o.value && document.exitFullscreen().catch(() => {}))
        }),
        t({ pause: () => s.value?.pause() }),
        (h, v) => (
          V(),
          Z(
            'div',
            {
              ref_key: 'host',
              ref: o,
              class: ze([
                'video-player',
                { 'is-preview': e.preview, 'is-fullscreen': b.value, 'controls-hidden': !j.value }
              ]),
              tabindex: e.preview ? void 0 : 0,
              onKeydown: w,
              onKeydownCapture: ue,
              onContextmenu: v[5] || (v[5] = et(() => {}, ['prevent'])),
              onClickCapture: he,
              onPointerdownCapture: Me,
              onPointerenter: fe,
              onPointermove: fe,
              onInputCapture: ue
            },
            [
              (V(),
              Z(
                'video',
                {
                  key: e.src,
                  ref_key: 'video',
                  ref: s,
                  src: e.src,
                  poster: e.poster,
                  'aria-label': A(H)(e.title),
                  preload: e.preload,
                  style: ut({ objectFit: l.value ? 'contain' : e.posterFit }),
                  playsinline: '',
                  disablepictureinpicture: '',
                  disableremoteplayback: '',
                  controlslist: 'nodownload noplaybackrate noremoteplayback',
                  tabindex: e.preview ? -1 : void 0,
                  onClick: X,
                  onLoadedmetadata:
                    v[0] ||
                    (v[0] = (P) => {
                      ;(re(), G(), r('loadedmetadata'))
                    }),
                  onLoadeddata: v[1] || (v[1] = (P) => r('loadeddata')),
                  onDurationchange: G,
                  onTimeupdate: G,
                  onVolumechange: ee,
                  onPlay:
                    v[2] ||
                    (v[2] = (P) => {
                      ;((a.value = !0), (l.value = !0))
                    }),
                  onPause: v[3] || (v[3] = (P) => (a.value = !1)),
                  onEnded:
                    v[4] ||
                    (v[4] = (P) => {
                      ;((a.value = !1), G())
                    }),
                  onError: g
                },
                null,
                44,
                Mu
              )),
              e.preview
                ? we('v-if', !0)
                : (V(),
                  Z(
                    Ee,
                    { key: 0 },
                    [
                      !a.value && !d.value
                        ? (V(),
                          Z(
                            'button',
                            {
                              key: 0,
                              class: 'video-player__center',
                              inert: !j.value,
                              'aria-hidden': !j.value,
                              type: 'button',
                              'aria-label': A(H)('播放视频'),
                              onClick: X
                            },
                            [_e(ku)],
                            8,
                            Ru
                          ))
                        : we('v-if', !0),
                      k(
                        'div',
                        {
                          class: 'video-player__controls',
                          'aria-label': A(H)('视频播放控制'),
                          inert: !j.value,
                          'aria-hidden': !j.value
                        },
                        [
                          k(
                            'button',
                            {
                              type: 'button',
                              'aria-label': a.value ? A(H)('暂停视频') : A(H)('播放视频'),
                              disabled: d.value,
                              onClick: X
                            },
                            [
                              (V(),
                              Z('svg', $u, [a.value ? (V(), Z('path', Iu)) : (V(), Z('path', Ou))]))
                            ],
                            8,
                            Lu
                          ),
                          k(
                            'span',
                            { class: ze(['video-player__time', { 'has-hours': p.value >= 3600 }]) },
                            ce(B.value),
                            3
                          ),
                          k(
                            'div',
                            {
                              class: 'video-player__slider video-player__seek-slider',
                              style: ut({ '--range-ratio': T.value / 100 })
                            },
                            [
                              v[6] ||
                                (v[6] = k(
                                  'span',
                                  { class: 'video-player__track', 'aria-hidden': 'true' },
                                  [k('span', { class: 'video-player__fill' })],
                                  -1
                                )),
                              v[7] ||
                                (v[7] = k(
                                  'span',
                                  { class: 'video-player__thumb', 'aria-hidden': 'true' },
                                  null,
                                  -1
                                )),
                              k(
                                'input',
                                {
                                  class: 'video-player__seek',
                                  type: 'range',
                                  'aria-label': A(H)('视频进度'),
                                  min: '0',
                                  max: p.value || 0,
                                  step: '0.01',
                                  value: u.value,
                                  disabled: !p.value || d.value,
                                  'aria-valuetext': `${D(u.value)} / ${D(p.value)}`,
                                  onInput: de
                                },
                                null,
                                40,
                                Du
                              )
                            ],
                            4
                          ),
                          k(
                            'div',
                            {
                              ref_key: 'audioRegion',
                              ref: F,
                              class: ze(['video-player__audio', { 'is-open': _.value }]),
                              onFocusout: x,
                              onKeydown: tc(et($, ['stop', 'prevent']), ['esc'])
                            },
                            [
                              k(
                                'output',
                                {
                                  class: 'video-player__volume-value',
                                  'aria-hidden': 'true',
                                  textContent: ce(`${Y.value}%`)
                                },
                                null,
                                8,
                                Fu
                              ),
                              k(
                                'button',
                                {
                                  ref_key: 'volumeButton',
                                  ref: E,
                                  type: 'button',
                                  'aria-label': _.value
                                    ? y.value || !m.value
                                      ? A(H)('取消静音')
                                      : A(H)('静音')
                                    : A(H)('调节音量'),
                                  'aria-expanded': _.value,
                                  'aria-controls': A(S),
                                  onClick: ve
                                },
                                [
                                  (V(),
                                  Z('svg', Bu, [
                                    v[8] ||
                                      (v[8] = k('path', { d: 'M3 9h4l5-4v14l-5-4H3Z' }, null, -1)),
                                    y.value || !m.value
                                      ? (V(), Z('path', Vu))
                                      : (V(), Z('path', Wu))
                                  ]))
                                ],
                                8,
                                Hu
                              ),
                              k(
                                'div',
                                {
                                  id: A(S),
                                  class: 'video-player__slider video-player__volume-slider',
                                  inert: !_.value,
                                  'aria-hidden': !_.value,
                                  style: ut({ '--range-ratio': y.value ? 0 : m.value })
                                },
                                [
                                  v[9] ||
                                    (v[9] = k(
                                      'span',
                                      { class: 'video-player__track', 'aria-hidden': 'true' },
                                      [k('span', { class: 'video-player__fill' })],
                                      -1
                                    )),
                                  v[10] ||
                                    (v[10] = k(
                                      'span',
                                      { class: 'video-player__thumb', 'aria-hidden': 'true' },
                                      null,
                                      -1
                                    )),
                                  k(
                                    'input',
                                    {
                                      class: 'video-player__volume',
                                      type: 'range',
                                      'aria-label': A(H)('音量'),
                                      'aria-orientation': 'vertical',
                                      'aria-valuetext': `${Y.value}%`,
                                      min: '0',
                                      max: '1',
                                      step: '0.01',
                                      value: y.value ? 0 : m.value,
                                      onInput: oe
                                    },
                                    null,
                                    40,
                                    ju
                                  )
                                ],
                                12,
                                zu
                              )
                            ],
                            42,
                            Nu
                          ),
                          k(
                            'button',
                            {
                              type: 'button',
                              'aria-label': b.value ? A(H)('退出全屏') : A(H)('视频全屏'),
                              onClick: c
                            },
                            [
                              (V(),
                              Z('svg', Ku, [
                                v[11] ||
                                  (v[11] = k(
                                    'rect',
                                    {
                                      class: 'icon-stroke',
                                      x: '2',
                                      y: '2',
                                      width: '20',
                                      height: '20',
                                      rx: '2'
                                    },
                                    null,
                                    -1
                                  )),
                                k(
                                  'path',
                                  {
                                    class: 'icon-stroke',
                                    d: b.value
                                      ? 'M6 10h4V6m4 0v4h4M6 14h4v4m4 0v-4h4'
                                      : 'M10 6H6v4m8-4h4v4M6 14v4h4m4 0h4v-4'
                                  },
                                  null,
                                  8,
                                  qu
                                )
                              ]))
                            ],
                            8,
                            Uu
                          )
                        ],
                        8,
                        Pu
                      ),
                      d.value
                        ? (V(),
                          Z('div', Gu, [
                            k('p', null, ce(A(H)('视频暂时无法播放，请重试')), 1),
                            k('button', { type: 'button', onClick: f }, ce(A(H)('重新加载')), 1)
                          ]))
                        : we('v-if', !0),
                      W.value ? (V(), Z('p', Yu, ce(W.value), 1)) : we('v-if', !0)
                    ],
                    64
                  ))
            ],
            42,
            Au
          )
        )
      )
    }
  }),
  Ts = Fe(Zu, [['__scopeId', 'data-v-633bff68']]),
  Ju = ['aria-labelledby'],
  Qu = { key: 0, class: 'content-modal__panel' },
  ed = ['id'],
  td = { class: 'content-modal__body' },
  nd = { key: 0, class: 'content-modal__text' },
  id = { key: 1, class: 'content-modal__media' },
  rd = { class: 'content-modal__media-stage' },
  od = { key: 0 },
  sd = { key: 1, role: 'alert' },
  ad = ['aria-label'],
  ld = { class: 'content-modal__buttons' },
  cd = ['aria-label', 'aria-pressed'],
  ud = ['aria-label'],
  dd = je({
    __name: 'ContentModal',
    props: {
      modelValue: { type: Boolean },
      title: { default: '内容详情' },
      type: { default: 'text' },
      text: { default: void 0 },
      src: { default: void 0 },
      alt: { default: void 0 },
      poster: { default: void 0 },
      source: { default: void 0 },
      closeOnBackdrop: { type: Boolean, default: !1 }
    },
    emits: ['update:modelValue'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = K(),
        o = Vn(),
        s = K(!1),
        a = K(!1),
        l = K(!1)
      let d = null
      function u() {
        ;((l.value = !1), (s.value = !0))
      }
      function p() {
        i('update:modelValue', !1)
      }
      function m() {
        l.value ? (l.value = !1) : p()
      }
      function y() {
        ;(d?.isConnected && d.focus(), (d = null))
      }
      return (
        Re(
          [() => n.modelValue, r],
          ([C]) => {
            ;(C || (a.value = !1),
              C && r.value && !r.value.open
                ? ((d =
                    document.activeElement instanceof HTMLElement ? document.activeElement : null),
                  r.value.showModal())
                : !C && r.value?.open && (r.value.close(), y()))
          },
          { immediate: !0, flush: 'post' }
        ),
        Re(
          () => [n.modelValue, n.src, n.type],
          () => {
            ;((s.value = !1), (l.value = !1))
          },
          { immediate: !0 }
        ),
        Ye(() => {
          ;(r.value?.close(), y())
        }),
        (C, _) => (
          V(),
          Ne(Ji, { to: 'body' }, [
            k(
              'dialog',
              {
                ref_key: 'dialog',
                ref: r,
                class: ze([
                  'content-modal glass-surface',
                  {
                    'content-modal--fullscreen': a.value || l.value,
                    'content-modal--video-only': l.value
                  }
                ]),
                'aria-labelledby': A(o),
                onCancel: et(m, ['prevent']),
                onClose: _[2] || (_[2] = (F) => e.modelValue && p()),
                onClick: _[3] || (_[3] = et((F) => e.closeOnBackdrop && p(), ['self']))
              },
              [
                e.modelValue
                  ? (V(),
                    Z('section', Qu, [
                      k('header', null, [k('h2', { id: A(o) }, ce(A(H)(e.title)), 9, ed)]),
                      k('div', td, [
                        er(
                          C.$slots,
                          'default',
                          {},
                          () => [
                            e.type === 'text'
                              ? (V(), Z('p', nd, ce(e.text || A(H)('暂无内容')), 1))
                              : (V(),
                                Z('figure', id, [
                                  k('div', rd, [
                                    e.src
                                      ? s.value
                                        ? (V(),
                                          Z('p', sd, ce(A(H)('内容加载失败，请关闭后重试。')), 1))
                                        : (V(),
                                          Z(
                                            Ee,
                                            { key: 2 },
                                            [
                                              e.type === 'image'
                                                ? (V(),
                                                  Ne(
                                                    _u,
                                                    {
                                                      key: e.src,
                                                      src: e.src,
                                                      alt: e.alt || e.title,
                                                      onError: u
                                                    },
                                                    null,
                                                    8,
                                                    ['src', 'alt']
                                                  ))
                                                : (V(),
                                                  Ne(
                                                    Ts,
                                                    {
                                                      key: e.src,
                                                      'modal-fullscreen': l.value,
                                                      'onUpdate:modalFullscreen':
                                                        _[0] || (_[0] = (F) => (l.value = F)),
                                                      class: 'content-modal__video',
                                                      src: e.src,
                                                      poster: e.poster,
                                                      title: e.title,
                                                      onError: u
                                                    },
                                                    null,
                                                    8,
                                                    ['modal-fullscreen', 'src', 'poster', 'title']
                                                  ))
                                            ],
                                            64
                                          ))
                                      : (V(), Z('p', od, ce(A(H)('暂无内容')), 1))
                                  ]),
                                  k('figcaption', null, [
                                    _e(ii, { source: e.source }, null, 8, ['source'])
                                  ])
                                ]))
                          ],
                          !0
                        )
                      ]),
                      k(
                        'footer',
                        { class: 'content-modal__actions', 'aria-label': A(H)('弹窗操作') },
                        [
                          k('div', ld, [
                            k(
                              'button',
                              {
                                class: 'content-modal__resize',
                                type: 'button',
                                'aria-label': a.value ? A(H)('缩小') : A(H)('全屏'),
                                'aria-pressed': a.value,
                                onClick: _[1] || (_[1] = (F) => (a.value = !a.value))
                              },
                              ce(a.value ? A(H)('缩小') : A(H)('全屏')),
                              9,
                              cd
                            ),
                            k(
                              'button',
                              {
                                type: 'button',
                                'aria-label': A(H)('关闭弹窗'),
                                autofocus: '',
                                onClick: p
                              },
                              '×',
                              8,
                              ud
                            )
                          ])
                        ],
                        8,
                        ad
                      )
                    ]))
                  : we('v-if', !0)
              ],
              42,
              Ju
            )
          ])
        )
      )
    }
  }),
  fd = Fe(dd, [['__scopeId', 'data-v-b4f88657']]),
  Fi = 4500,
  pd = ['aria-label'],
  hd = ['src'],
  gd = ['src'],
  md = je({
    __name: 'ParticleLoadingMask',
    props: {
      src: { default: void 0 },
      fit: { default: 'cover' },
      aspectRatio: { default: void 0 }
    },
    setup(e) {
      const t = e,
        n = K(),
        i = K(),
        r = K(),
        o = { '--analysis-duration': `${Fi}ms` },
        s = K({ ...o, inset: '0' })
      let a = [],
        l = null,
        d = 0,
        u = 0,
        p,
        m = 0,
        y = 0
      const C = K(t.aspectRatio ?? 0)
      function _(z = 1297702388) {
        let T = z >>> 0
        return () => ((T = (T * 1664525 + 1013904223) >>> 0), T / 4294967296)
      }
      function F(z, T) {
        const B = _(),
          Y = Math.min(1600, Math.max(900, Math.round((z * T) / 250)))
        return Array.from({ length: Y }, (O, ie) => {
          const he = B()
          return {
            x: B() * z,
            y: B() * T,
            radius: 0.45 + he * he * 1.55,
            speed: 2.2 + he * 7.5,
            sway: 2 + B() * 8,
            phase: B() * Math.PI * 2,
            opacity: 0.32 + he * 0.62,
            warm: ie % 8 === 0,
            sparkle: ie % 29 === 0
          }
        })
      }
      function E(z) {
        return 1 - Math.pow(1 - z, 3)
      }
      function S(z, T, B) {
        const Y = Math.min(1, Math.max(0, (B - z) / (T - z)))
        return Y * Y * (3 - 2 * Y)
      }
      function M(z) {
        if (!l || !n.value) return
        const T = l,
          B = n.value.clientWidth,
          Y = n.value.clientHeight
        if (!B || !Y) return
        const O = z - m,
          ie = Math.min(0.04, Math.max(0, (z - y) / 1e3))
        y = z
        const he = E(Math.min(1, Math.max(0, (O - 500) / (Fi - 500)))),
          Me = 1 - S(0, 1, he)
        ;(T.clearRect(0, 0, B, Y),
          a.forEach((ne) => {
            ;((ne.y += ne.speed * ie), ne.y > Y + 4 && (ne.y = -4))
            const ue = Math.sin(O * 35e-5 + ne.phase) * ne.sway,
              fe = 0.64 + Math.sin(O * 0.0022 + ne.phase) * 0.36,
              D = ne.opacity * fe * Me
            if (D < 0.035) return
            const G = ne.x + ue,
              ee = ne.warm ? '255, 244, 214' : '255, 255, 250'
            if (
              ((T.fillStyle = `rgba(${ee}, ${D})`),
              T.beginPath(),
              T.arc(G, ne.y, ne.radius, 0, Math.PI * 2),
              T.fill(),
              ne.sparkle && D > 0.35)
            ) {
              const re = ne.radius * 3.2
              ;((T.strokeStyle = `rgba(${ee}, ${D * 0.42})`),
                (T.lineWidth = 0.55),
                T.beginPath(),
                T.moveTo(G - re, ne.y),
                T.lineTo(G + re, ne.y),
                T.moveTo(G, ne.y - re),
                T.lineTo(G, ne.y + re),
                T.stroke())
            }
          }),
          (d = window.requestAnimationFrame(M)))
      }
      function b() {
        if (!n.value || !r.value || !l) return
        const z = r.value.clientWidth,
          T = r.value.clientHeight
        if (!z || !T) return
        const B = Math.min(2, window.devicePixelRatio || 1)
        ;((n.value.width = Math.round(z * B)),
          (n.value.height = Math.round(T * B)),
          l.setTransform(B, 0, 0, B, 0, 0),
          (a = F(z, T)))
      }
      function W() {
        ;(window.cancelAnimationFrame(u), (u = window.requestAnimationFrame(b)))
      }
      function j() {
        if (!i.value || t.fit === 'cover' || !C.value) {
          ;((s.value = { ...o, inset: '0' }), W())
          return
        }
        const z = i.value.clientWidth,
          T = i.value.clientHeight
        if (!z || !T) return
        const B = z / T,
          Y = B > C.value ? T * C.value : z,
          O = B > C.value ? T : z / C.value
        ;((s.value = {
          ...o,
          width: `${Y}px`,
          height: `${O}px`,
          left: `${(z - Y) / 2}px`,
          top: `${(T - O) / 2}px`
        }),
          W())
      }
      function J(z) {
        if (t.aspectRatio) return
        const T = z.currentTarget
        !T.naturalWidth || !T.naturalHeight || ((C.value = T.naturalWidth / T.naturalHeight), j())
      }
      return (
        Re(
          () => [t.src, t.aspectRatio],
          () => {
            ;((C.value = t.aspectRatio ?? 0), j())
          }
        ),
        wt(() => {
          typeof CanvasRenderingContext2D > 'u' ||
            !n.value ||
            ((l = n.value.getContext('2d')),
            l &&
              (j(),
              b(),
              (m = performance.now()),
              (y = m),
              (p = new ResizeObserver(j)),
              i.value && p.observe(i.value),
              (d = window.requestAnimationFrame(M))))
        }),
        Ye(() => {
          ;(window.cancelAnimationFrame(d), window.cancelAnimationFrame(u), p?.disconnect())
        }),
        (z, T) => (
          V(),
          Z(
            'div',
            {
              ref_key: 'container',
              ref: i,
              class: 'particle-loading-mask',
              role: 'status',
              'aria-label': A(H)('媒体加载分析中')
            },
            [
              k(
                'div',
                {
                  ref_key: 'mask',
                  ref: r,
                  class: ze([
                    'particle-loading-mask__stage',
                    { 'is-pending-bounds': e.fit === 'contain' && !C.value }
                  ]),
                  style: ut(s.value)
                },
                [
                  e.src
                    ? (V(),
                      Z(
                        'img',
                        {
                          key: 0,
                          class: 'particle-loading-mask__blurred-image',
                          src: e.src,
                          alt: '',
                          'aria-hidden': 'true',
                          onLoad: J
                        },
                        null,
                        40,
                        hd
                      ))
                    : we('v-if', !0),
                  T[0] ||
                    (T[0] = k(
                      'span',
                      { class: 'particle-loading-mask__color-wash', 'aria-hidden': 'true' },
                      null,
                      -1
                    )),
                  e.src
                    ? (V(),
                      Z(
                        'img',
                        {
                          key: 1,
                          class: 'particle-loading-mask__reveal-image',
                          src: e.src,
                          alt: '',
                          'aria-hidden': 'true'
                        },
                        null,
                        8,
                        gd
                      ))
                    : we('v-if', !0),
                  T[1] ||
                    (T[1] = k(
                      'span',
                      { class: 'particle-loading-mask__fog', 'aria-hidden': 'true' },
                      null,
                      -1
                    )),
                  k(
                    'canvas',
                    {
                      ref_key: 'canvas',
                      ref: n,
                      class: 'particle-loading-mask__dust',
                      'aria-hidden': 'true'
                    },
                    null,
                    512
                  )
                ],
                6
              )
            ],
            8,
            pd
          )
        )
      )
    }
  }),
  Es = Fe(md, [['__scopeId', 'data-v-461a4ccd']])
function ks(e, t, n = Date.now) {
  const i = K(!1),
    r = K(!1)
  let o = n(),
    s
  function a() {
    ;(window.clearTimeout(s), (s = void 0))
  }
  function l() {
    ;(a(), (o = n()), (i.value = !1), (r.value = !1))
  }
  function d(u) {
    a()
    const p = Math.max(0, Fi - (n() - o))
    s = window.setTimeout(() => {
      ;((s = void 0), (i.value = u === 'loaded'), (r.value = u === 'error'), t())
    }, p)
  }
  return (
    Re(() => ki(e), l),
    Ye(a),
    { isLoaded: i, hasError: r, handleLoaded: () => d('loaded'), handleError: () => d('error') }
  )
}
const vd = { class: 'answer-image' },
  yd = ['aria-label'],
  bd = ['src', 'alt'],
  wd = { key: 0, class: 'answer-image__error', role: 'alert' },
  _d = { key: 0 },
  xd = je({
    __name: 'AnswerImage',
    props: { src: {}, alt: {}, caption: {}, source: {} },
    emits: ['preview', 'settled'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        {
          isLoaded: r,
          hasError: o,
          handleLoaded: s,
          handleError: a
        } = ks(Po(n, 'src'), () => i('settled'))
      return (l, d) => (
        V(),
        Z('figure', vd, [
          k(
            'button',
            {
              class: 'answer-media-trigger',
              type: 'button',
              'aria-label': A(H)('查看图片：{name}', { name: e.alt }),
              onClick: d[2] || (d[2] = (u) => l.$emit('preview'))
            },
            [
              k(
                'img',
                {
                  class: ze({ 'is-loaded': A(r) }),
                  src: e.src,
                  alt: e.alt,
                  loading: 'lazy',
                  decoding: 'async',
                  onLoad: d[0] || (d[0] = (...u) => A(s) && A(s)(...u)),
                  onError: d[1] || (d[1] = (...u) => A(a) && A(a)(...u))
                },
                null,
                42,
                bd
              ),
              _e(
                ys,
                { name: 'particle-mask' },
                {
                  default: cn(() => [
                    !A(r) && !A(o)
                      ? (V(), Ne(Es, { key: 0, src: e.src }, null, 8, ['src']))
                      : we('v-if', !0)
                  ]),
                  _: 1
                }
              ),
              A(o) ? (V(), Z('span', wd, ce(A(H)('图片加载失败')), 1)) : we('v-if', !0)
            ],
            8,
            yd
          ),
          k('figcaption', null, [
            e.caption ? (V(), Z('span', _d, ce(e.caption), 1)) : we('v-if', !0),
            _e(ii, { source: e.source }, null, 8, ['source'])
          ])
        ])
      )
    }
  }),
  Cd = Fe(xd, [['__scopeId', 'data-v-90c6fa61']]),
  Sd = ['aria-hidden'],
  Td = ['role', 'tabindex', 'onClick', 'onKeydown'],
  Ed = ['aria-hidden'],
  kd = ['aria-label'],
  Ad = je({
    __name: 'AnswerRichText',
    props: { segments: {}, intervalMs: { default: 28 } },
    emits: ['complete'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = K(),
        o = K({ left: 0, top: 0 }),
        s = ge(() => n.segments.map(({ text: S }) => S).join('')),
        { visibleCharacterCount: a, isTyping: l } = bs(s, { intervalMs: ge(() => n.intervalMs) })
      let d = !1
      Re(
        [l, a, s],
        ([S, M, b]) => {
          !d && !S && M >= Array.from(b).length && ((d = !0), i('complete'))
        },
        { flush: 'post', immediate: !0 }
      )
      const u = ge(() => s.value || H('暂无讲解内容。')),
        p = ge(() => n.segments.some((S) => S.marks?.includes('underline'))),
        m = ['blue', 'green', 'yellow', 'red', 'purple']
      function y(S = []) {
        const M = new Set(S.filter((W) => !W.startsWith('mark-')).map((W) => `is-${W}`)),
          b = m.find((W) => S.includes(`mark-${W}`))
        return (
          b &&
            (M.add('is-highlight'),
            M.add('is-bold'),
            M.add('text-selection-decoration'),
            M.add('text-selection-mark'),
            M.add(`text-selection-mark--${b}`)),
          [...M]
        )
      }
      const C = ge(() => {
        let S = a.value
        return n.segments
          .map((M) => {
            const b = Array.from(M.text),
              W = b.slice(0, Math.max(0, S)).join('')
            return ((S -= b.length), { ...M, text: W })
          })
          .filter(({ text: M }) => M.length > 0)
      })
      function _(S, M) {
        const b = S.currentTarget
        if (!(b instanceof HTMLElement)) return
        const W = b.getBoundingClientRect(),
          j = 360
        ;((o.value = {
          left: Math.min(
            Math.max(W.left + W.width / 2, j / 2 + 12),
            window.innerWidth - j / 2 - 12
          ),
          top: W.bottom + 10
        }),
          (r.value = { source: M.source, text: M.text }))
      }
      function F() {
        r.value = void 0
      }
      function E(S, M) {
        ;(S.key !== 'Enter' && S.key !== ' ') || (S.preventDefault(), _(S, M))
      }
      return (
        wt(() => {
          ;(document.addEventListener('pointerdown', F),
            window.addEventListener('resize', F),
            window.addEventListener('scroll', F, !0))
        }),
        Ye(() => {
          ;(document.removeEventListener('pointerdown', F),
            window.removeEventListener('resize', F),
            window.removeEventListener('scroll', F, !0))
        }),
        (S, M) => (
          V(),
          Z(
            Ee,
            null,
            [
              k(
                'span',
                { class: 'answer-rich-text', 'aria-hidden': p.value ? void 0 : !0 },
                [
                  s.value
                    ? (V(),
                      Z(
                        Ee,
                        { key: 0 },
                        [
                          we(' prettier-ignore '),
                          (V(!0),
                          Z(
                            Ee,
                            null,
                            Qi(
                              C.value,
                              (b, W) => (
                                V(),
                                Z(
                                  'span',
                                  {
                                    key: `${W}-${b.text}`,
                                    class: ze([
                                      'answer-rich-text__segment',
                                      [
                                        y(b.marks),
                                        { 'is-typing-tail': A(l) && W === C.value.length - 1 }
                                      ]
                                    ]),
                                    role: b.marks?.includes('underline') ? 'button' : void 0,
                                    tabindex: b.marks?.includes('underline') ? 0 : void 0,
                                    onClick: et(
                                      (j) => b.marks?.includes('underline') && _(j, b),
                                      ['stop']
                                    ),
                                    onKeydown: (j) => b.marks?.includes('underline') && E(j, b)
                                  },
                                  ce(b.text),
                                  43,
                                  Td
                                )
                              )
                            ),
                            128
                          ))
                        ],
                        64
                      ))
                    : (V(), Z(Ee, { key: 1 }, [Un(ce(A(H)('暂无讲解内容。')), 1)], 64))
                ],
                8,
                Sd
              ),
              k(
                'span',
                {
                  class: 'visually-hidden',
                  'aria-hidden': p.value || void 0,
                  'aria-live': 'polite',
                  'aria-atomic': 'true'
                },
                ce(u.value),
                9,
                Ed
              ),
              (V(),
              Ne(Ji, { to: 'body' }, [
                r.value
                  ? (V(),
                    Z(
                      'aside',
                      {
                        key: 0,
                        class: 'text-citation-popover',
                        style: ut({ left: `${o.value.left}px`, top: `${o.value.top}px` }),
                        role: 'status',
                        'aria-label': A(H)('{name}的引用来源', { name: r.value.text }),
                        onPointerdown: M[0] || (M[0] = et(() => {}, ['stop']))
                      },
                      [_e(ii, { source: r.value.source }, null, 8, ['source'])],
                      44,
                      kd
                    ))
                  : we('v-if', !0)
              ]))
            ],
            64
          )
        )
      )
    }
  }),
  Md = Fe(Ad, [['__scopeId', 'data-v-be5f210e']]),
  Rd = { class: 'answer-text' },
  Pd = je({
    __name: 'AnswerText',
    props: { content: {}, intervalMs: { default: 28 } },
    emits: ['complete'],
    setup(e) {
      return (t, n) => (
        V(),
        Z('p', Rd, [
          _e(
            Md,
            {
              segments: e.content,
              'interval-ms': e.intervalMs,
              onComplete: n[0] || (n[0] = (i) => t.$emit('complete'))
            },
            null,
            8,
            ['segments', 'interval-ms']
          )
        ])
      )
    }
  }),
  Ld = Fe(Pd, [['__scopeId', 'data-v-5a8452b8']]),
  $d = { class: 'answer-video' },
  Id = ['aria-label'],
  Od = { key: 1, class: 'answer-video__play', 'aria-hidden': 'true' },
  Dd = { key: 2, class: 'answer-video__error', role: 'alert' },
  Nd = { key: 0 },
  Fd = je({
    __name: 'AnswerVideo',
    props: { src: {}, title: {}, poster: {}, caption: {}, source: {} },
    emits: ['preview', 'settled'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        {
          isLoaded: r,
          hasError: o,
          handleLoaded: s,
          handleError: a
        } = ks(Po(n, 'src'), () => i('settled'))
      return (l, d) => (
        V(),
        Z('figure', $d, [
          k(
            'button',
            {
              class: 'answer-media-trigger',
              type: 'button',
              'aria-label': A(H)('查看视频：{name}', { name: e.title }),
              onClick: d[2] || (d[2] = (u) => l.$emit('preview'))
            },
            [
              _e(
                Ts,
                {
                  class: 'answer-video__preview',
                  preview: '',
                  src: e.src,
                  poster: e.poster,
                  title: e.title,
                  preload: e.poster ? 'metadata' : 'auto',
                  tabindex: '-1',
                  onLoadedmetadata: d[0] || (d[0] = (u) => e.poster && A(s)()),
                  onLoadeddata: d[1] || (d[1] = (u) => !e.poster && A(s)()),
                  onError: A(a)
                },
                null,
                8,
                ['src', 'poster', 'title', 'preload', 'onError']
              ),
              !A(r) && !A(o)
                ? (V(), Ne(Es, { key: 0, src: e.poster }, null, 8, ['src']))
                : we('v-if', !0),
              A(r) ? (V(), Z('span', Od, '▶')) : we('v-if', !0),
              A(o) ? (V(), Z('span', Dd, ce(A(H)('视频加载失败')), 1)) : we('v-if', !0)
            ],
            8,
            Id
          ),
          k('figcaption', null, [
            e.caption ? (V(), Z('span', Nd, ce(e.caption), 1)) : we('v-if', !0),
            _e(ii, { source: e.source }, null, 8, ['source'])
          ])
        ])
      )
    }
  }),
  Hd = Fe(Fd, [['__scopeId', 'data-v-5b2880f7']]),
  Bd = { class: 'answer-content' },
  Vd = je({
    __name: 'AnswerContent',
    props: { blocks: {}, textIntervalMs: { default: 28 } },
    emits: ['outputChange'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = K(),
        o = K(!1),
        s = K(0),
        a = K(0),
        l = new Set()
      let d = !1
      function u(S) {
        return S.map((M) =>
          M.type === 'text'
            ? { type: M.type, value: M.content.map(({ text: b }) => b).join('') }
            : { type: M.type, value: M.src }
        )
      }
      function p(S, M) {
        return (
          S.length <= M.length &&
          S.every((b, W) => {
            const j = M[W]
            return !j || b.type !== j.type
              ? !1
              : b.type === 'text'
                ? j.value.startsWith(b.value)
                : j.value === b.value
          })
        )
      }
      let m = u(n.blocks)
      const y = ge(() =>
        n.textIntervalMs <= 0 ? n.blocks : n.blocks.slice(0, Math.min(s.value + 1, n.blocks.length))
      )
      function C() {
        if (!(n.textIntervalMs <= 0))
          for (; l.has(s.value) && s.value < n.blocks.length - 1; ) s.value += 1
      }
      function _() {
        const S = n.textIntervalMs > 0 && n.blocks.length > 0 && n.blocks.some((M, b) => !l.has(b))
        S !== d && ((d = S), i('outputChange', S))
      }
      function F(S) {
        ;(l.add(S), C(), _())
      }
      ;(Re(
        () => n.blocks,
        (S) => {
          const M = u(S)
          ;(p(m, M) || ((s.value = 0), l.clear(), (a.value += 1)), (m = M), C(), _())
        },
        { deep: !0 }
      ),
        Re(
          () => n.textIntervalMs,
          () => {
            ;(C(), _())
          }
        ),
        Re(
          () => n.blocks.length,
          () => {
            ;(C(), _())
          }
        ),
        wt(_),
        Ye(() => {
          d && i('outputChange', !1)
        }))
      function E(S) {
        ;((r.value = S), (o.value = !0))
      }
      return (S, M) => (
        V(),
        Z(
          Ee,
          null,
          [
            k('div', Bd, [
              (V(!0),
              Z(
                Ee,
                null,
                Qi(
                  y.value,
                  (b, W) => (
                    V(),
                    Z(
                      Ee,
                      { key: `${a.value}-${b.type}-${W}` },
                      [
                        b.type === 'text'
                          ? (V(),
                            Ne(
                              Ld,
                              {
                                key: 0,
                                content: b.content,
                                'interval-ms': e.textIntervalMs,
                                onComplete: (j) => F(W)
                              },
                              null,
                              8,
                              ['content', 'interval-ms', 'onComplete']
                            ))
                          : b.type === 'image'
                            ? (V(),
                              Ne(
                                Cd,
                                {
                                  key: 1,
                                  src: b.src,
                                  alt: b.alt,
                                  source: b.source,
                                  caption: b.caption,
                                  onPreview: (j) => E(b),
                                  onSettled: (j) => F(W)
                                },
                                null,
                                8,
                                ['src', 'alt', 'source', 'caption', 'onPreview', 'onSettled']
                              ))
                            : (V(),
                              Ne(
                                Hd,
                                {
                                  key: 2,
                                  src: b.src,
                                  title: b.title,
                                  source: b.source,
                                  poster: b.poster,
                                  caption: b.caption,
                                  onPreview: (j) => E(b),
                                  onSettled: (j) => F(W)
                                },
                                null,
                                8,
                                [
                                  'src',
                                  'title',
                                  'source',
                                  'poster',
                                  'caption',
                                  'onPreview',
                                  'onSettled'
                                ]
                              ))
                      ],
                      64
                    )
                  )
                ),
                128
              ))
            ]),
            r.value
              ? (V(),
                Ne(
                  fd,
                  {
                    key: 0,
                    modelValue: o.value,
                    'onUpdate:modelValue': M[0] || (M[0] = (b) => (o.value = b)),
                    type: r.value.type,
                    src: r.value.src,
                    source: r.value.source,
                    title: r.value.type === 'image' ? r.value.alt : r.value.title,
                    alt: r.value.type === 'image' ? r.value.alt : void 0,
                    poster: r.value.type === 'video' ? r.value.poster : void 0
                  },
                  null,
                  8,
                  ['modelValue', 'type', 'src', 'source', 'title', 'alt', 'poster']
                ))
              : we('v-if', !0)
          ],
          64
        )
      )
    }
  }),
  Wd = Fe(Vd, [['__scopeId', 'data-v-71825921']]),
  zd = ['aria-labelledby'],
  jd = ['id'],
  Ud = ['title'],
  Kd = ['aria-labelledby'],
  qd = ['id'],
  Gd = { key: 0, class: 'read-along-message', role: 'status' },
  Yd = je({
    __name: 'TranscriptPanel',
    props: { guideName: {}, question: {}, answer: {}, textIntervalMs: { default: 28 } },
    emits: ['selectionAction', 'answerOutputChange'],
    setup(e, { emit: t }) {
      const n = e,
        i = t,
        r = Vn(),
        o = Vn(),
        s = K(),
        a = K(),
        { read: l, stop: d, message: u } = Dc(s)
      ;(Re(() => n.question, d), Re(() => n.answer, d, { deep: !0 }))
      function p(m, y) {
        ;(m === 'read' && l(y, a.value?.getSelectionRange()), i('selectionAction', m, y))
      }
      return (m, y) => (
        V(),
        Ne(
          Fc,
          { class: 'transcript-panel', 'aria-label': A(H)('数字人问答文字提示') },
          {
            default: cn(() => [
              _e(
                eu,
                { ref_key: 'selectionToolbar', ref: a, onAction: p },
                {
                  default: cn(() => [
                    k(
                      'section',
                      { class: 'transcript-panel__question', 'aria-labelledby': A(r) },
                      [
                        k(
                          'span',
                          { id: A(r), class: 'transcript-panel__label' },
                          ce(A(H)('问')),
                          9,
                          jd
                        ),
                        k(
                          'p',
                          { title: e.question },
                          ce(e.question || A(H)('等待你的提问…')),
                          9,
                          Ud
                        )
                      ],
                      8,
                      zd
                    ),
                    k(
                      'section',
                      { class: 'transcript-panel__answer', 'aria-labelledby': A(o) },
                      [
                        k(
                          'p',
                          { id: A(o), class: 'transcript-panel__title' },
                          ce(A(H)('数字讲解员')) + ' · ' + ce(e.guideName),
                          9,
                          qd
                        ),
                        k(
                          'div',
                          { ref_key: 'scroll', ref: s, class: 'transcript-panel__scroll' },
                          [
                            _e(
                              Wd,
                              {
                                blocks: e.answer,
                                'text-interval-ms': e.textIntervalMs,
                                onOutputChange: y[0] || (y[0] = (C) => i('answerOutputChange', C))
                              },
                              null,
                              8,
                              ['blocks', 'text-interval-ms']
                            )
                          ],
                          512
                        ),
                        A(u) ? (V(), Z('p', Gd, ce(A(u)), 1)) : we('v-if', !0)
                      ],
                      8,
                      Kd
                    )
                  ]),
                  _: 1
                },
                512
              )
            ]),
            _: 1
          },
          8,
          ['aria-label']
        )
      )
    }
  }),
  Xd = Fe(Yd, [['__scopeId', 'data-v-57dbbd6b']])
function Zd() {
  const e = K(!1),
    t = K(''),
    n = K([]),
    i = K(0),
    r = K(!1),
    o = K(!1)
  let s = !1,
    a
  _s(ge(() => o.value || r.value))
  function l() {
    ;(clearTimeout(a), (a = void 0), (o.value = !1))
  }
  function d() {
    ;((i.value = 0), (r.value = !1))
  }
  function u() {
    ;(l(), (r.value = !1))
  }
  function p(C) {
    if ((l(), (e.value = !0), (i.value = 60), (r.value = !1), C === 'too-short')) {
      ;((t.value = '未识别到有效语音'),
        (n.value = [{ type: 'text', content: [{ text: '录音时间太短，无法录取，请重新录制。' }] }]))
      return
    }
    ;((t.value = ws),
      (n.value = []),
      (o.value = !0),
      (a = setTimeout(() => {
        ;((a = void 0), s || (i.value = 0), (n.value = _c.map((_) => ({ ..._ }))), (o.value = !1))
      }, 300)))
  }
  function m() {
    s = !0
  }
  function y() {
    ;((s = !1), d())
  }
  return (
    ho(l),
    {
      hasConversation: e,
      question: t,
      answer: n,
      answerTextIntervalMs: i,
      isAnswerOutputting: r,
      awaitingAnswer: o,
      startInput: u,
      completeRecording: p,
      cancelAnswer: d,
      enterHome: m,
      leaveHome: y
    }
  )
}
function Jd(e, t = lc) {
  return e < t ? 'too-short' : 'idle'
}
function Qd(e = Date.now) {
  const t = K('idle')
  let n = null
  const i = ge(() => t.value === 'listening'),
    r = ge(() => (t.value === 'listening' ? dc : t.value === 'too-short' ? fc : uc))
  return {
    status: t,
    isRecording: i,
    panelText: r,
    startRecording: () => {
      t.value !== 'listening' && ((n = e()), (t.value = 'listening'))
    },
    stopRecording: (a) => {
      if (t.value !== 'listening' || n === null) return
      const l = Math.max(0, a ?? e() - n)
      n = null
      const d = Jd(l)
      return ((t.value = d), d)
    }
  }
}
const ef = { key: 0, class: 'stage', 'aria-label': '数字人展示区域' },
  tf = ['src'],
  nf = ['src', 'alt'],
  rf = {
    __name: 'Preview',
    setup(e) {
      const t = K(null),
        n = K(!1),
        i = K(1),
        r = ge(() => ({ transform: 'translate(-50%, -50%) scale(' + i.value + ')' })),
        o = Qd(),
        s = Zd(),
        {
          hasConversation: a,
          question: l,
          answer: d,
          answerTextIntervalMs: u,
          isAnswerOutputting: p
        } = s,
        { isRecording: m } = o
      function y() {
        i.value = Math.min(innerWidth / 3840, innerHeight / 2160)
      }
      function C(E) {
        E.origin !== location.origin ||
          E.source !== parent ||
          E.data?.type !== 'museum-guide-preview' ||
          ((t.value = E.data.guide), (n.value = !1))
      }
      function _() {
        ;(s.startInput(), o.startRecording())
      }
      function F(E) {
        const S = o.stopRecording(E)
        S && s.completeRecording(S)
      }
      return (
        wt(() => {
          ;(y(),
            s.enterHome(),
            addEventListener('resize', y),
            addEventListener('message', C),
            parent.postMessage({ type: 'museum-guide-preview-ready' }, location.origin))
        }),
        Ye(() => {
          ;(s.leaveHome(), removeEventListener('resize', y), removeEventListener('message', C))
        }),
        (E, S) => (
          V(),
          Z(
            'main',
            { class: 'screen', style: ut(r.value) },
            [
              t.value
                ? (V(),
                  Z('section', ef, [
                    A(a)
                      ? (V(),
                        Ne(
                          Xd,
                          {
                            key: 0,
                            'guide-name': t.value.name,
                            question: A(l),
                            answer: A(d),
                            'text-interval-ms': A(u),
                            onAnswerOutputChange: S[0] || (S[0] = (M) => (p.value = M))
                          },
                          null,
                          8,
                          ['guide-name', 'question', 'answer', 'text-interval-ms']
                        ))
                      : we('v-if', !0),
                    t.value.video && !n.value
                      ? (V(),
                        Z(
                          'video',
                          {
                            key: 1,
                            src: t.value.video,
                            autoplay: '',
                            loop: '',
                            muted: '',
                            playsinline: '',
                            onError: S[1] || (S[1] = (M) => (n.value = !0))
                          },
                          null,
                          40,
                          tf
                        ))
                      : (V(),
                        Z('img', { key: 2, src: t.value.avatar, alt: t.value.name }, null, 8, nf)),
                    _e(
                      Ac,
                      {
                        'is-recording': A(m),
                        'is-answer-outputting': A(p),
                        onStart: _,
                        onStop: F,
                        onCancelAnswer: A(s).cancelAnswer
                      },
                      null,
                      8,
                      ['is-recording', 'is-answer-outputting', 'onCancelAnswer']
                    )
                  ]))
                : we('v-if', !0)
            ],
            4
          )
        )
      )
    }
  },
  of = Fe(rf, [['__scopeId', 'data-v-5b6b59ac']])
rc(of).mount('#app')
