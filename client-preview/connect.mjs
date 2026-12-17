/**
* @vue/shared v3.5.22
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
// @__NO_SIDE_EFFECTS__
function fn(e) {
  const t = /* @__PURE__ */ Object.create(null);
  for (const n of e.split(",")) t[n] = 1;
  return (n) => n in t;
}
const dt = {}, Fe = () => {
}, Pt = Object.assign, dn = Object.prototype.hasOwnProperty, it = (e, t) => dn.call(e, t), H = Array.isArray, xe = (e) => Ue(e) === "[object Map]", pn = (e) => Ue(e) === "[object Set]", ie = (e) => typeof e == "function", hn = (e) => typeof e == "string", Te = (e) => typeof e == "symbol", oe = (e) => e !== null && typeof e == "object", gn = (e) => (oe(e) || ie(e)) && ie(e.then) && ie(e.catch), mn = Object.prototype.toString, Ue = (e) => mn.call(e), vn = (e) => Ue(e).slice(8, -1), yn = (e) => Ue(e) === "[object Object]", pt = (e) => hn(e) && e !== "NaN" && e[0] !== "-" && "" + parseInt(e, 10) === e, Z = (e, t) => !Object.is(e, t);
let Tt;
const ht = () => Tt || (Tt = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
/**
* @vue/reactivity v3.5.22
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
let T;
const et = /* @__PURE__ */ new WeakSet();
class bn {
  constructor(t) {
    this.fn = t, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0;
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, et.has(this) && (et.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || wn(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, Rt(this), Dt(this);
    const t = T, n = W;
    T = this, W = !0;
    try {
      return this.fn();
    } finally {
      kt(this), T = t, W = n, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let t = this.deps; t; t = t.nextDep)
        vt(t);
      this.deps = this.depsTail = void 0, Rt(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? et.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    st(this) && this.run();
  }
  get dirty() {
    return st(this);
  }
}
let Ct = 0, Se, Ee;
function wn(e, t = !1) {
  if (e.flags |= 8, t) {
    e.next = Ee, Ee = e;
    return;
  }
  e.next = Se, Se = e;
}
function gt() {
  Ct++;
}
function mt() {
  if (--Ct > 0)
    return;
  if (Ee) {
    let t = Ee;
    for (Ee = void 0; t; ) {
      const n = t.next;
      t.next = void 0, t.flags &= -9, t = n;
    }
  }
  let e;
  for (; Se; ) {
    let t = Se;
    for (Se = void 0; t; ) {
      const n = t.next;
      if (t.next = void 0, t.flags &= -9, t.flags & 1)
        try {
          t.trigger();
        } catch (i) {
          e || (e = i);
        }
      t = n;
    }
  }
  if (e) throw e;
}
function Dt(e) {
  for (let t = e.deps; t; t = t.nextDep)
    t.version = -1, t.prevActiveLink = t.dep.activeLink, t.dep.activeLink = t;
}
function kt(e) {
  let t, n = e.depsTail, i = n;
  for (; i; ) {
    const r = i.prevDep;
    i.version === -1 ? (i === n && (n = r), vt(i), xn(i)) : t = i, i.dep.activeLink = i.prevActiveLink, i.prevActiveLink = void 0, i = r;
  }
  e.deps = t, e.depsTail = n;
}
function st(e) {
  for (let t = e.deps; t; t = t.nextDep)
    if (t.dep.version !== t.version || t.dep.computed && (_n(t.dep.computed) || t.dep.version !== t.version))
      return !0;
  return !!e._dirty;
}
function _n(e) {
  if (e.flags & 4 && !(e.flags & 16) || (e.flags &= -17, e.globalVersion === qe) || (e.globalVersion = qe, !e.isSSR && e.flags & 128 && (!e.deps && !e._dirty || !st(e))))
    return;
  e.flags |= 2;
  const t = e.dep, n = T, i = W;
  T = e, W = !0;
  try {
    Dt(e);
    const r = e.fn(e._value);
    (t.version === 0 || Z(r, e._value)) && (e.flags |= 128, e._value = r, t.version++);
  } catch (r) {
    throw t.version++, r;
  } finally {
    T = n, W = i, kt(e), e.flags &= -3;
  }
}
function vt(e, t = !1) {
  const { dep: n, prevSub: i, nextSub: r } = e;
  if (i && (i.nextSub = r, e.prevSub = void 0), r && (r.prevSub = i, e.nextSub = void 0), n.subs === e && (n.subs = i, !i && n.computed)) {
    n.computed.flags &= -5;
    for (let o = n.computed.deps; o; o = o.nextDep)
      vt(o, !0);
  }
  !t && !--n.sc && n.map && n.map.delete(n.key);
}
function xn(e) {
  const { prevDep: t, nextDep: n } = e;
  t && (t.nextDep = n, e.prevDep = void 0), n && (n.prevDep = t, e.nextDep = void 0);
}
let W = !0;
const jt = [];
function yt() {
  jt.push(W), W = !1;
}
function bt() {
  const e = jt.pop();
  W = e === void 0 ? !0 : e;
}
function Rt(e) {
  const { cleanup: t } = e;
  if (e.cleanup = void 0, t) {
    const n = T;
    T = void 0;
    try {
      t();
    } finally {
      T = n;
    }
  }
}
let qe = 0;
class Sn {
  constructor(t, n) {
    this.sub = t, this.dep = n, this.version = n.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class Ft {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t) {
    this.computed = t, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(t) {
    if (!T || !W || T === this.computed)
      return;
    let n = this.activeLink;
    if (n === void 0 || n.sub !== T)
      n = this.activeLink = new Sn(T, this), T.deps ? (n.prevDep = T.depsTail, T.depsTail.nextDep = n, T.depsTail = n) : T.deps = T.depsTail = n, Nt(n);
    else if (n.version === -1 && (n.version = this.version, n.nextDep)) {
      const i = n.nextDep;
      i.prevDep = n.prevDep, n.prevDep && (n.prevDep.nextDep = i), n.prevDep = T.depsTail, n.nextDep = void 0, T.depsTail.nextDep = n, T.depsTail = n, T.deps === n && (T.deps = i);
    }
    return n;
  }
  trigger(t) {
    this.version++, qe++, this.notify(t);
  }
  notify(t) {
    gt();
    try {
      for (let n = this.subs; n; n = n.prevSub)
        n.sub.notify() && n.sub.dep.notify();
    } finally {
      mt();
    }
  }
}
function Nt(e) {
  if (e.dep.sc++, e.sub.flags & 4) {
    const t = e.dep.computed;
    if (t && !e.dep.subs) {
      t.flags |= 20;
      for (let i = t.deps; i; i = i.nextDep)
        Nt(i);
    }
    const n = e.dep.subs;
    n !== e && (e.prevSub = n, n && (n.nextSub = e)), e.dep.subs = e;
  }
}
const ot = /* @__PURE__ */ new WeakMap(), se = Symbol(
  ""
), at = Symbol(
  ""
), Ae = Symbol(
  ""
);
function k(e, t, n) {
  if (W && T) {
    let i = ot.get(e);
    i || ot.set(e, i = /* @__PURE__ */ new Map());
    let r = i.get(n);
    r || (i.set(n, r = new Ft()), r.map = i, r.key = n), r.track();
  }
}
function Q(e, t, n, i, r, o) {
  const a = ot.get(e);
  if (!a) {
    qe++;
    return;
  }
  const s = (c) => {
    c && c.trigger();
  };
  if (gt(), t === "clear")
    a.forEach(s);
  else {
    const c = H(e), f = c && pt(n);
    if (c && n === "length") {
      const h = Number(i);
      a.forEach((d, m) => {
        (m === "length" || m === Ae || !Te(m) && m >= h) && s(d);
      });
    } else
      switch ((n !== void 0 || a.has(void 0)) && s(a.get(n)), f && s(a.get(Ae)), t) {
        case "add":
          c ? f && s(a.get("length")) : (s(a.get(se)), xe(e) && s(a.get(at)));
          break;
        case "delete":
          c || (s(a.get(se)), xe(e) && s(a.get(at)));
          break;
        case "set":
          xe(e) && s(a.get(se));
          break;
      }
  }
  mt();
}
function fe(e) {
  const t = M(e);
  return t === e ? t : (k(t, "iterate", Ae), U(e) ? t : t.map(C));
}
function wt(e) {
  return k(e = M(e), "iterate", Ae), e;
}
const En = {
  __proto__: null,
  [Symbol.iterator]() {
    return tt(this, Symbol.iterator, C);
  },
  concat(...e) {
    return fe(this).concat(
      ...e.map((t) => H(t) ? fe(t) : t)
    );
  },
  entries() {
    return tt(this, "entries", (e) => (e[1] = C(e[1]), e));
  },
  every(e, t) {
    return G(this, "every", e, t, void 0, arguments);
  },
  filter(e, t) {
    return G(this, "filter", e, t, (n) => n.map(C), arguments);
  },
  find(e, t) {
    return G(this, "find", e, t, C, arguments);
  },
  findIndex(e, t) {
    return G(this, "findIndex", e, t, void 0, arguments);
  },
  findLast(e, t) {
    return G(this, "findLast", e, t, C, arguments);
  },
  findLastIndex(e, t) {
    return G(this, "findLastIndex", e, t, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(e, t) {
    return G(this, "forEach", e, t, void 0, arguments);
  },
  includes(...e) {
    return nt(this, "includes", e);
  },
  indexOf(...e) {
    return nt(this, "indexOf", e);
  },
  join(e) {
    return fe(this).join(e);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...e) {
    return nt(this, "lastIndexOf", e);
  },
  map(e, t) {
    return G(this, "map", e, t, void 0, arguments);
  },
  pop() {
    return _e(this, "pop");
  },
  push(...e) {
    return _e(this, "push", e);
  },
  reduce(e, ...t) {
    return It(this, "reduce", e, t);
  },
  reduceRight(e, ...t) {
    return It(this, "reduceRight", e, t);
  },
  shift() {
    return _e(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(e, t) {
    return G(this, "some", e, t, void 0, arguments);
  },
  splice(...e) {
    return _e(this, "splice", e);
  },
  toReversed() {
    return fe(this).toReversed();
  },
  toSorted(e) {
    return fe(this).toSorted(e);
  },
  toSpliced(...e) {
    return fe(this).toSpliced(...e);
  },
  unshift(...e) {
    return _e(this, "unshift", e);
  },
  values() {
    return tt(this, "values", C);
  }
};
function tt(e, t, n) {
  const i = wt(e), r = i[t]();
  return i !== e && !U(e) && (r._next = r.next, r.next = () => {
    const o = r._next();
    return o.done || (o.value = n(o.value)), o;
  }), r;
}
const An = Array.prototype;
function G(e, t, n, i, r, o) {
  const a = wt(e), s = a !== e && !U(e), c = a[t];
  if (c !== An[t]) {
    const d = c.apply(e, o);
    return s ? C(d) : d;
  }
  let f = n;
  a !== e && (s ? f = function(d, m) {
    return n.call(this, C(d), m, e);
  } : n.length > 2 && (f = function(d, m) {
    return n.call(this, d, m, e);
  }));
  const h = c.call(a, f, i);
  return s && r ? r(h) : h;
}
function It(e, t, n, i) {
  const r = wt(e);
  let o = n;
  return r !== e && (U(e) ? n.length > 3 && (o = function(a, s, c) {
    return n.call(this, a, s, c, e);
  }) : o = function(a, s, c) {
    return n.call(this, a, C(s), c, e);
  }), r[t](o, ...i);
}
function nt(e, t, n) {
  const i = M(e);
  k(i, "iterate", Ae);
  const r = i[t](...n);
  return (r === -1 || r === !1) && Hn(n[0]) ? (n[0] = M(n[0]), i[t](...n)) : r;
}
function _e(e, t, n = []) {
  yt(), gt();
  const i = M(e)[t].apply(e, n);
  return mt(), bt(), i;
}
const Mn = /* @__PURE__ */ fn("__proto__,__v_isRef,__isVue"), qt = new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((e) => e !== "arguments" && e !== "caller").map((e) => Symbol[e]).filter(Te)
);
function Tn(e) {
  Te(e) || (e = String(e));
  const t = M(this);
  return k(t, "has", e), t.hasOwnProperty(e);
}
class Ht {
  constructor(t = !1, n = !1) {
    this._isReadonly = t, this._isShallow = n;
  }
  get(t, n, i) {
    if (n === "__v_skip") return t.__v_skip;
    const r = this._isReadonly, o = this._isShallow;
    if (n === "__v_isReactive")
      return !r;
    if (n === "__v_isReadonly")
      return r;
    if (n === "__v_isShallow")
      return o;
    if (n === "__v_raw")
      return i === (r ? o ? Fn : Kt : o ? jn : Ut).get(t) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(t) === Object.getPrototypeOf(i) ? t : void 0;
    const a = H(t);
    if (!r) {
      let c;
      if (a && (c = En[n]))
        return c;
      if (n === "hasOwnProperty")
        return Tn;
    }
    const s = Reflect.get(
      t,
      n,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      J(t) ? t : i
    );
    if ((Te(n) ? qt.has(n) : Mn(n)) || (r || k(t, "get", n), o))
      return s;
    if (J(s)) {
      const c = a && pt(n) ? s : s.value;
      return r && oe(c) ? lt(c) : c;
    }
    return oe(s) ? r ? lt(s) : zt(s) : s;
  }
}
class Rn extends Ht {
  constructor(t = !1) {
    super(!1, t);
  }
  set(t, n, i, r) {
    let o = t[n];
    if (!this._isShallow) {
      const c = ae(o);
      if (!U(i) && !ae(i) && (o = M(o), i = M(i)), !H(t) && J(o) && !J(i))
        return c || (o.value = i), !0;
    }
    const a = H(t) && pt(n) ? Number(n) < t.length : it(t, n), s = Reflect.set(
      t,
      n,
      i,
      J(t) ? t : r
    );
    return t === M(r) && (a ? Z(i, o) && Q(t, "set", n, i) : Q(t, "add", n, i)), s;
  }
  deleteProperty(t, n) {
    const i = it(t, n);
    t[n];
    const r = Reflect.deleteProperty(t, n);
    return r && i && Q(t, "delete", n, void 0), r;
  }
  has(t, n) {
    const i = Reflect.has(t, n);
    return (!Te(n) || !qt.has(n)) && k(t, "has", n), i;
  }
  ownKeys(t) {
    return k(
      t,
      "iterate",
      H(t) ? "length" : se
    ), Reflect.ownKeys(t);
  }
}
class In extends Ht {
  constructor(t = !1) {
    super(!0, t);
  }
  set(t, n) {
    return !0;
  }
  deleteProperty(t, n) {
    return !0;
  }
}
const On = /* @__PURE__ */ new Rn(), Ln = /* @__PURE__ */ new In(), ct = (e) => e, De = (e) => Reflect.getPrototypeOf(e);
function Pn(e, t, n) {
  return function(...i) {
    const r = this.__v_raw, o = M(r), a = xe(o), s = e === "entries" || e === Symbol.iterator && a, c = e === "keys" && a, f = r[e](...i), h = n ? ct : t ? ut : C;
    return !t && k(
      o,
      "iterate",
      c ? at : se
    ), {
      // iterator protocol
      next() {
        const { value: d, done: m } = f.next();
        return m ? { value: d, done: m } : {
          value: s ? [h(d[0]), h(d[1])] : h(d),
          done: m
        };
      },
      // iterable protocol
      [Symbol.iterator]() {
        return this;
      }
    };
  };
}
function ke(e) {
  return function(...t) {
    return e === "delete" ? !1 : e === "clear" ? void 0 : this;
  };
}
function Cn(e, t) {
  const n = {
    get(r) {
      const o = this.__v_raw, a = M(o), s = M(r);
      e || (Z(r, s) && k(a, "get", r), k(a, "get", s));
      const { has: c } = De(a), f = t ? ct : e ? ut : C;
      if (c.call(a, r))
        return f(o.get(r));
      if (c.call(a, s))
        return f(o.get(s));
      o !== a && o.get(r);
    },
    get size() {
      const r = this.__v_raw;
      return !e && k(M(r), "iterate", se), r.size;
    },
    has(r) {
      const o = this.__v_raw, a = M(o), s = M(r);
      return e || (Z(r, s) && k(a, "has", r), k(a, "has", s)), r === s ? o.has(r) : o.has(r) || o.has(s);
    },
    forEach(r, o) {
      const a = this, s = a.__v_raw, c = M(s), f = t ? ct : e ? ut : C;
      return !e && k(c, "iterate", se), s.forEach((h, d) => r.call(o, f(h), f(d), a));
    }
  };
  return Pt(
    n,
    e ? {
      add: ke("add"),
      set: ke("set"),
      delete: ke("delete"),
      clear: ke("clear")
    } : {
      add(r) {
        !t && !U(r) && !ae(r) && (r = M(r));
        const o = M(this);
        return De(o).has.call(o, r) || (o.add(r), Q(o, "add", r, r)), this;
      },
      set(r, o) {
        !t && !U(o) && !ae(o) && (o = M(o));
        const a = M(this), { has: s, get: c } = De(a);
        let f = s.call(a, r);
        f || (r = M(r), f = s.call(a, r));
        const h = c.call(a, r);
        return a.set(r, o), f ? Z(o, h) && Q(a, "set", r, o) : Q(a, "add", r, o), this;
      },
      delete(r) {
        const o = M(this), { has: a, get: s } = De(o);
        let c = a.call(o, r);
        c || (r = M(r), c = a.call(o, r)), s && s.call(o, r);
        const f = o.delete(r);
        return c && Q(o, "delete", r, void 0), f;
      },
      clear() {
        const r = M(this), o = r.size !== 0, a = r.clear();
        return o && Q(
          r,
          "clear",
          void 0,
          void 0
        ), a;
      }
    }
  ), [
    "keys",
    "values",
    "entries",
    Symbol.iterator
  ].forEach((r) => {
    n[r] = Pn(r, e, t);
  }), n;
}
function Wt(e, t) {
  const n = Cn(e, t);
  return (i, r, o) => r === "__v_isReactive" ? !e : r === "__v_isReadonly" ? e : r === "__v_raw" ? i : Reflect.get(
    it(n, r) && r in i ? n : i,
    r,
    o
  );
}
const Dn = {
  get: /* @__PURE__ */ Wt(!1, !1)
}, kn = {
  get: /* @__PURE__ */ Wt(!0, !1)
}, Ut = /* @__PURE__ */ new WeakMap(), jn = /* @__PURE__ */ new WeakMap(), Kt = /* @__PURE__ */ new WeakMap(), Fn = /* @__PURE__ */ new WeakMap();
function Nn(e) {
  switch (e) {
    case "Object":
    case "Array":
      return 1;
    case "Map":
    case "Set":
    case "WeakMap":
    case "WeakSet":
      return 2;
    default:
      return 0;
  }
}
function qn(e) {
  return e.__v_skip || !Object.isExtensible(e) ? 0 : Nn(vn(e));
}
function zt(e) {
  return ae(e) ? e : Bt(
    e,
    !1,
    On,
    Dn,
    Ut
  );
}
function lt(e) {
  return Bt(
    e,
    !0,
    Ln,
    kn,
    Kt
  );
}
function Bt(e, t, n, i, r) {
  if (!oe(e) || e.__v_raw && !(t && e.__v_isReactive))
    return e;
  const o = qn(e);
  if (o === 0)
    return e;
  const a = r.get(e);
  if (a)
    return a;
  const s = new Proxy(
    e,
    o === 2 ? i : n
  );
  return r.set(e, s), s;
}
function Ne(e) {
  return ae(e) ? Ne(e.__v_raw) : !!(e && e.__v_isReactive);
}
function ae(e) {
  return !!(e && e.__v_isReadonly);
}
function U(e) {
  return !!(e && e.__v_isShallow);
}
function Hn(e) {
  return e ? !!e.__v_raw : !1;
}
function M(e) {
  const t = e && e.__v_raw;
  return t ? M(t) : e;
}
const C = (e) => oe(e) ? zt(e) : e, ut = (e) => oe(e) ? lt(e) : e;
function J(e) {
  return e ? e.__v_isRef === !0 : !1;
}
function Ot(e) {
  return Gt(e, !1);
}
function Wn(e) {
  return Gt(e, !0);
}
function Gt(e, t) {
  return J(e) ? e : new Un(e, t);
}
class Un {
  constructor(t, n) {
    this.dep = new Ft(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = n ? t : M(t), this._value = n ? t : C(t), this.__v_isShallow = n;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(t) {
    const n = this._rawValue, i = this.__v_isShallow || U(t) || ae(t);
    t = i ? t : M(t), Z(t, n) && (this._rawValue = t, this._value = i ? t : C(t), this.dep.trigger());
  }
}
const je = {}, He = /* @__PURE__ */ new WeakMap();
let re;
function Kn(e, t = !1, n = re) {
  if (n) {
    let i = He.get(n);
    i || He.set(n, i = []), i.push(e);
  }
}
function zn(e, t, n = dt) {
  const { immediate: i, deep: r, once: o, scheduler: a, augmentJob: s, call: c } = n, f = (_) => r ? _ : U(_) || r === !1 || r === 0 ? X(_, 1) : X(_);
  let h, d, m, p, l = !1, v = !1;
  if (J(e) ? (d = () => e.value, l = U(e)) : Ne(e) ? (d = () => f(e), l = !0) : H(e) ? (v = !0, l = e.some((_) => Ne(_) || U(_)), d = () => e.map((_) => {
    if (J(_))
      return _.value;
    if (Ne(_))
      return f(_);
    if (ie(_))
      return c ? c(_, 2) : _();
  })) : ie(e) ? t ? d = c ? () => c(e, 2) : e : d = () => {
    if (m) {
      yt();
      try {
        m();
      } finally {
        bt();
      }
    }
    const _ = re;
    re = h;
    try {
      return c ? c(e, 3, [p]) : e(p);
    } finally {
      re = _;
    }
  } : d = Fe, t && r) {
    const _ = d, L = r === !0 ? 1 / 0 : r;
    d = () => X(_(), L);
  }
  const E = () => {
    h.stop();
  };
  if (o && t) {
    const _ = t;
    t = (...L) => {
      _(...L), E();
    };
  }
  let O = v ? new Array(e.length).fill(je) : je;
  const b = (_) => {
    if (!(!(h.flags & 1) || !h.dirty && !_))
      if (t) {
        const L = h.run();
        if (r || l || (v ? L.some((j, K) => Z(j, O[K])) : Z(L, O))) {
          m && m();
          const j = re;
          re = h;
          try {
            const K = [
              L,
              // pass undefined as the old value when it's changed for the first time
              O === je ? void 0 : v && O[0] === je ? [] : O,
              p
            ];
            O = L, c ? c(t, 3, K) : (
              // @ts-expect-error
              t(...K)
            );
          } finally {
            re = j;
          }
        }
      } else
        h.run();
  };
  return s && s(b), h = new bn(d), h.scheduler = a ? () => a(b, !1) : b, p = (_) => Kn(_, !1, h), m = h.onStop = () => {
    const _ = He.get(h);
    if (_) {
      if (c)
        c(_, 4);
      else
        for (const L of _) L();
      He.delete(h);
    }
  }, t ? i ? b(!0) : O = h.run() : a ? a(b.bind(null, !0), !0) : h.run(), E.pause = h.pause.bind(h), E.resume = h.resume.bind(h), E.stop = E, E;
}
function X(e, t = 1 / 0, n) {
  if (t <= 0 || !oe(e) || e.__v_skip || (n = n || /* @__PURE__ */ new Map(), (n.get(e) || 0) >= t))
    return e;
  if (n.set(e, t), t--, J(e))
    X(e.value, t, n);
  else if (H(e))
    for (let i = 0; i < e.length; i++)
      X(e[i], t, n);
  else if (pn(e) || xe(e))
    e.forEach((i) => {
      X(i, t, n);
    });
  else if (yn(e)) {
    for (const i in e)
      X(e[i], t, n);
    for (const i of Object.getOwnPropertySymbols(e))
      Object.prototype.propertyIsEnumerable.call(e, i) && X(e[i], t, n);
  }
  return e;
}
/**
* @vue/runtime-core v3.5.22
* (c) 2018-present Yuxi (Evan) You and Vue contributors
* @license MIT
**/
function _t(e, t, n, i) {
  try {
    return i ? e(...i) : e();
  } catch (r) {
    Jt(r, t, n);
  }
}
function Vt(e, t, n, i) {
  if (ie(e)) {
    const r = _t(e, t, n, i);
    return r && gn(r) && r.catch((o) => {
      Jt(o, t, n);
    }), r;
  }
  if (H(e)) {
    const r = [];
    for (let o = 0; o < e.length; o++)
      r.push(Vt(e[o], t, n, i));
    return r;
  }
}
function Jt(e, t, n, i = !0) {
  const r = t ? t.vnode : null, { errorHandler: o, throwUnhandledErrorInProduction: a } = t && t.appContext.config || dt;
  if (t) {
    let s = t.parent;
    const c = t.proxy, f = `https://vuejs.org/error-reference/#runtime-${n}`;
    for (; s; ) {
      const h = s.ec;
      if (h) {
        for (let d = 0; d < h.length; d++)
          if (h[d](e, c, f) === !1)
            return;
      }
      s = s.parent;
    }
    if (o) {
      yt(), _t(o, null, 10, [
        e,
        c,
        f
      ]), bt();
      return;
    }
  }
  Bn(e, n, r, i, a);
}
function Bn(e, t, n, i = !0, r = !1) {
  if (r)
    throw e;
  console.error(e);
}
const q = [];
let V = -1;
const pe = [];
let $ = null, de = 0;
const Yt = /* @__PURE__ */ Promise.resolve();
let We = null;
function Gn(e) {
  const t = We || Yt;
  return e ? t.then(this ? e.bind(this) : e) : t;
}
function Vn(e) {
  let t = V + 1, n = q.length;
  for (; t < n; ) {
    const i = t + n >>> 1, r = q[i], o = Me(r);
    o < e || o === e && r.flags & 2 ? t = i + 1 : n = i;
  }
  return t;
}
function Jn(e) {
  if (!(e.flags & 1)) {
    const t = Me(e), n = q[q.length - 1];
    !n || // fast path when the job id is larger than the tail
    !(e.flags & 2) && t >= Me(n) ? q.push(e) : q.splice(Vn(t), 0, e), e.flags |= 1, $t();
  }
}
function $t() {
  We || (We = Yt.then(Qt));
}
function Yn(e) {
  H(e) ? pe.push(...e) : $ && e.id === -1 ? $.splice(de + 1, 0, e) : e.flags & 1 || (pe.push(e), e.flags |= 1), $t();
}
function $n(e) {
  if (pe.length) {
    const t = [...new Set(pe)].sort(
      (n, i) => Me(n) - Me(i)
    );
    if (pe.length = 0, $) {
      $.push(...t);
      return;
    }
    for ($ = t, de = 0; de < $.length; de++) {
      const n = $[de];
      n.flags & 4 && (n.flags &= -2), n.flags & 8 || n(), n.flags &= -2;
    }
    $ = null, de = 0;
  }
}
const Me = (e) => e.id == null ? e.flags & 2 ? -1 : 1 / 0 : e.id;
function Qt(e) {
  try {
    for (V = 0; V < q.length; V++) {
      const t = q[V];
      t && !(t.flags & 8) && (t.flags & 4 && (t.flags &= -2), _t(
        t,
        t.i,
        t.i ? 15 : 14
      ), t.flags & 4 || (t.flags &= -2));
    }
  } finally {
    for (; V < q.length; V++) {
      const t = q[V];
      t && (t.flags &= -2);
    }
    V = -1, q.length = 0, $n(), We = null, (q.length || pe.length) && Qt();
  }
}
let Qn = null;
ht().requestIdleCallback;
ht().cancelIdleCallback;
let Xn = null;
function Zn(e, t, n = !1) {
  const i = sr();
  if (i || Xn) {
    let r = i ? i.parent == null || i.ce ? i.vnode.appContext && i.vnode.appContext.provides : i.parent.provides : void 0;
    if (r && e in r)
      return r[e];
    if (arguments.length > 1)
      return n && ie(t) ? t.call(i && i.proxy) : t;
  }
}
const er = ir, tr = Symbol.for("v-scx"), nr = () => Zn(tr);
function Lt(e, t, n) {
  return rr(e, t, n);
}
function rr(e, t, n = dt) {
  const { immediate: i, deep: r, flush: o, once: a } = n, s = Pt({}, n), c = t && i || !t && o !== "post";
  let f;
  if (ft) {
    if (o === "sync") {
      const p = nr();
      f = p.__watcherHandles || (p.__watcherHandles = []);
    } else if (!c) {
      const p = () => {
      };
      return p.stop = Fe, p.resume = Fe, p.pause = Fe, p;
    }
  }
  const h = xt;
  s.call = (p, l, v) => Vt(p, h, l, v);
  let d = !1;
  o === "post" ? s.scheduler = (p) => {
    er(p, h && h.suspense);
  } : o !== "sync" && (d = !0, s.scheduler = (p, l) => {
    l ? p() : Jn(p);
  }), s.augmentJob = (p) => {
    t && (p.flags |= 4), d && (p.flags |= 2, h && (p.id = h.uid, p.i = h));
  };
  const m = zn(e, t, s);
  return ft && (f ? f.push(m) : c && m()), m;
}
function ir(e, t) {
  t && t.pendingBranch ? H(e) ? t.effects.push(...e) : t.effects.push(e) : Yn(e);
}
let xt = null;
const sr = () => xt || Qn;
{
  const e = ht(), t = (n, i) => {
    let r;
    return (r = e[n]) || (r = e[n] = []), r.push(i), (o) => {
      r.length > 1 ? r.forEach((a) => a(o)) : r[0](o);
    };
  };
  t(
    "__VUE_INSTANCE_SETTERS__",
    (n) => xt = n
  ), t(
    "__VUE_SSR_SETTERS__",
    (n) => ft = n
  );
}
let ft = !1;
const or = "application/x-ndjson; early-audio=1; opening-packets=1";
function ar(e) {
  let t, n = "", i = "", r = "", o = 0, a = "none";
  return {
    text(s, c) {
      if (s !== e || t !== void 0 || typeof c != "string")
        throw new Error("本轮文字流无效。");
      n = c;
    },
    turn(s) {
      t = s;
    },
    reset(s) {
      if (s !== e || a !== "playing" && !i)
        throw new Error("本轮音轨重置无效。");
      i = "", a = "replaced", o = 0;
    },
    packet(s) {
      if (s.turnId !== e || s.approved !== !0 || o !== 0 || a !== "none" || t !== void 0 && t !== "completed" || s.index !== 0 || s.mime !== "audio/mpeg" || typeof s.text != "string" || !s.text || !n.startsWith(s.text) || i && s.text !== i || !s.audio)
        throw new Error("首段语音分片与当前回答不匹配。");
      return i = s.text, i;
    },
    audio(s) {
      const c = t === void 0 && o === 1 && a === "playing" && s.turnId === e && s.approved === !0 && s.kind === "bridge" && typeof s.text == "string" && !!s.text && !!r && n.startsWith(r + s.text), f = t === void 0 && !!n.trim() && a === "none" && s.turnId === e && s.kind === "opening" && s.approved === !0;
      if (s.type !== "audio" || o === 0 && i && i !== s.text || !f && !c && t !== "completed" || s.turnId !== void 0 && s.turnId !== e || o >= 3 || s.index !== o || !/^audio\/(mpeg|wav|ogg|mp4)$/.test(s.mime) || typeof s.audio != "string" || !s.audio)
        throw new Error("收到的分段音频无效或顺序不正确。");
      return f && (a = "playing", r = typeof s.text == "string" ? s.text : ""), o++, typeof s.text == "string" && s.text.length <= 8e3 ? s.text : void 0;
    }
  };
}
class cr extends Error {
}
async function lr(e, t, n, i, r) {
  if (!e.body) throw new Error("服务端未返回问答流。");
  const o = e.body.getReader(), a = new TextDecoder(), s = () => void o.cancel().catch(() => {
  });
  r?.addEventListener("abort", s, { once: !0 });
  const c = [], f = ar(t);
  let h = 0, d;
  function m(p) {
    if (r?.throwIfAborted(), !p.trim()) return;
    const l = JSON.parse(p);
    if (d) throw new Error("问答结束后收到多余数据。");
    if (l.type === "error")
      throw new cr(
        typeof l.message == "string" ? l.message.slice(0, 500) : "问答中断。"
      );
    if (l.type === "openlipsync") {
      l.turnId === t && Number.isInteger(l.segment) && l.segment >= 0 && l.segment < 3 && l.packet && typeof l.packet == "object" && p.length <= 2e6 && i.lips?.(l.segment, l.packet);
      return;
    }
    if (l.type === "motion-plan") {
      if (l.turnId !== t || !Array.isArray(l.cues) || l.cues.length > 400 || !l.cues.every(
        (b) => b && Number.isSafeInteger(b.start) && Number(b.start) >= 0 && [
          "idle",
          "speaking",
          "greeting",
          "pointing",
          "pointingLeft",
          "pointingRight",
          "emphasis",
          "farewell"
        ].includes(String(b.group))
      ))
        throw new Error("动作计划无效。");
      i.motionPlan?.(l.cues);
      return;
    }
    if (l.type === "text") {
      f.text(l.turnId, l.text), i.text(l.text, typeof l.question == "string" ? l.question : void 0);
      return;
    }
    if (l.type === "audio-reset") {
      f.reset(l.turnId), i.resetAudio();
      return;
    }
    if ((l.type === "turn" || l.type === "done") && l.turn?.turnId === t) {
      f.turn(l.turn.status), l.type === "done" ? d = l.turn : i.turn(l.turn);
      return;
    }
    const v = l.type === "opening-packet", E = v ? f.packet(l) : f.audio(l), O = Uint8Array.from(atob(l.audio), (b) => b.charCodeAt(0));
    if (!O.byteLength) throw new Error("分段音频为空。");
    i.audio(l.index, l.mime, O.buffer, E, v);
  }
  try {
    for (; ; ) {
      const p = await o.read(), l = a.decode(p.value, { stream: !p.done }).split(`
`);
      for (const [v, E] of l.entries()) {
        if (h += E.length, h > 24 * 1024 * 1024) throw new Error("问答数据超过限制。");
        E && c.push(E), (v < l.length - 1 || p.done) && (m(c.join("")), c.length = 0, h = 0);
      }
      if (p.done) break;
    }
    if (r?.throwIfAborted(), !d) throw new Error("问答连接提前结束，可重新读取本轮。");
    return d;
  } finally {
    r?.removeEventListener("abort", s), await o.cancel().catch(() => {
    }), o.releaseLock();
  }
}
function Xt(e) {
  return { ...e, speechError: e.trace?.analytics?.speechError ?? e.speechError };
}
function ur(e) {
  return {
    lips: e.onLipSync,
    motionPlan: e.onMotionPlan,
    text: (t, n) => e.onText?.(t, n),
    turn: (t) => e.onTurn(Xt(t)),
    audio: (t, n, i, r, o) => e.onAudio(new Blob([i], { type: n }), r, o),
    resetAudio: () => e.onAudioReset()
  };
}
async function fr(e, t, n, i) {
  return i?.throwIfAborted(), Xt(
    await lr(e, t, void 0, ur(n), i)
  );
}
const dr = new RegExp("\\p{Script=Han}\\p{M}*|(?:\\p{Script=Latin}\\p{M}*)+(?:['’-](?:\\p{Script=Latin}\\p{M}*)+)*|\\p{Nd}+(?:[.,]\\p{Nd}+)*|[\\p{L}\\p{N}]\\p{M}*", "gu");
function pr(e, t) {
  const n = [];
  let i = 0, r = 0;
  for (const o of e.matchAll(dr)) {
    const a = o[0], s = e.slice(r, o.index);
    i += /[。.!?！？;\n；]/u.test(s) ? 0.85 : /[，,、：:]/u.test(s) ? 0.4 : 0;
    const c = i;
    new RegExp("^\\p{Nd}", "u").test(a) ? i += a.length : new RegExp("^\\p{Script=Latin}", "u").test(a) ? i += Math.max(1, (a.toLowerCase().match(/[aeiouy]+/g) || []).length) * 1.25 : i++, r = o.index + a.length, n.push({ start: t + o.index, end: t + r, from: c, to: i });
  }
  return n;
}
function hr(e, t) {
  const n = Math.max(1, Math.round(t * 0.02)), i = new Float32Array(Math.ceil(e.length / n));
  let r = 0;
  for (let d = 0; d < e.length; d += n) {
    let m = 0;
    const p = Math.min(e.length, d + n);
    for (let v = d; v < p; v++) m += e[v] * e[v];
    const l = Math.sqrt(m / (p - d));
    i[Math.floor(d / n)] = l, r = Math.max(r, l);
  }
  const o = e.length / t, a = [], s = Math.max(1e-4, r * 0.045);
  let c = 0, f = -1, h = -1;
  for (let d = 0; d <= i.length; d++)
    if (d < i.length && i[d] > s)
      f < 0 && (f = d), h = d;
    else if (f >= 0 && (d === i.length || d - h >= 7)) {
      const m = f * n / t, p = Math.min(o, (h + 1) * n / t);
      a.push({ start: m, end: p, preceding: c }), c += p - m, f = -1;
    }
  return { spans: a, duration: o, voiced: c };
}
function gr(e, t, n, i) {
  if (!e.length || !Number.isFinite(t) || !Number.isFinite(n) || n <= 0 || t < 0 || t >= n)
    return;
  let r = t / n;
  if (i && Math.abs(i.duration - n) <= Math.max(0.15, n * 0.03)) {
    const f = i.spans.find((h) => h.start <= t && t < h.end);
    if (!f) return;
    r = (f.preceding + t - f.start) / i.voiced;
  }
  const o = r * e[e.length - 1].to;
  let a = 0, s = e.length;
  for (; a < s; ) {
    const f = a + s >>> 1;
    e[f].to <= o ? a = f + 1 : s = f;
  }
  const c = e[a];
  if (c && o >= c.from)
    return {
      start: c.start,
      end: c.end,
      progress: (o - c.from) / (c.to - c.from)
    };
}
function mr(e, t, n, i, r) {
  const o = Ot(""), a = Ot(), s = [], c = Wn(), f = [];
  let h, d = 0, m, p = -1 / 0;
  const l = /* @__PURE__ */ new Map();
  let v = -1, E = !1, O, b = !1, _ = !1, L = "", j, K = 0, x = !1;
  function D() {
    cancelAnimationFrame(K), Re = void 0, j && j.close().catch(() => {
    }), j = void 0;
  }
  function he(u) {
    if (!r || j) return;
    const g = u;
    if (g.captureStream)
      try {
        const w = g.captureStream();
        if (!w.getAudioTracks().length) return;
        const y = new AudioContext();
        j = y;
        const A = y.createAnalyser();
        A.fftSize = 512, y.createMediaStreamSource(w).connect(A);
        const R = new Float32Array(A.fftSize), S = () => {
          if (y !== j) return;
          A.getFloatTimeDomainData(R);
          let I = 0;
          for (const z of R) I += z * z;
          Re = Math.sqrt(I / R.length), F && !x && !u.paused && Re >= 5e-3 && (x = !0, t({ voiceOnset: e() })), K = requestAnimationFrame(S);
        };
        y.resume().then(S).catch(D);
      } catch {
        D();
      }
  }
  let Re, F = !1, Ke = !0, ze = !1, ce, ee = !1, Be = !1, Ge = 0, Ie, ge = !1, N = 0, P, me = "", Y, Ve = 0, Oe = !1;
  const Je = [], Ye = [];
  let te = 0, B, le = -1;
  const ve = /* @__PURE__ */ new Set();
  function ye(u, g) {
    if (!F || !ee || u === le) return;
    const w = {};
    le >= 0 && (w[`playSegment${le + 1}EndMs`] = g), le = u, u >= 0 && !ve.has(u) && (ve.add(u), w[`playSegment${u + 1}StartMs`] = g), Object.keys(w).length && t(w);
  }
  let $e = 0;
  const be = [0, 0];
  function Zt(u) {
    if (!F || B || !P) return;
    B = new AbortController();
    const g = { signal: B.signal };
    let w = 0, y = -1;
    u.addEventListener(
      "waiting",
      () => {
        if (!ee || w) return;
        let A = 0;
        for (let R = 0; R < Math.min(s.length, 2); R++) {
          const S = l.get(R);
          if (!S) break;
          if (A += S, Math.abs(u.currentTime - A) < 0.12) {
            le === R && ye(-1, e()), w = performance.now(), y = R;
            break;
          }
        }
      },
      g
    ), u.addEventListener(
      "playing",
      () => {
        y >= 0 && (be[y] += performance.now() - w), w = 0, y = -1;
      },
      g
    );
    for (const A of ["seeking", "pause", "ratechange"])
      u.addEventListener(A, () => B?.abort(), g);
  }
  async function Le() {
    const u = Y, g = P;
    if (!u || !g || Oe || g.readyState !== "open") return;
    const w = Je[Ve];
    if (!w) {
      b && g.endOfStream();
      return;
    }
    Oe = !0;
    try {
      const y = await w.arrayBuffer();
      u === Y && u.appendBuffer(y);
    } catch {
      u === Y && ue();
    }
  }
  function en() {
    const u = new MediaSource();
    P = u, u.addEventListener(
      "sourceopen",
      () => {
        if (!(u !== P || Y))
          try {
            const g = u.addSourceBuffer("audio/mpeg");
            Y = g, g.mode = "sequence", g.addEventListener("error", () => {
              g === Y && ue();
            }), g.addEventListener("updateend", () => {
              if (g !== Y) return;
              const w = Ye[Ve++];
              if (g.buffered.length) {
                const y = g.buffered.end(g.buffered.length - 1);
                let A = 0;
                for (let R = 0; R < w; R++) A += l.get(R) || 0;
                l.set(w, y - A);
              }
              Oe = !1, Xe(), Le();
            }), Le();
          } catch {
            ue();
          }
      },
      { once: !0 }
    ), me = URL.createObjectURL(u);
  }
  function Pe() {
    r?.hide(), m !== void 0 && cancelAnimationFrame(m), m = void 0, p = -1 / 0, c.value = void 0;
  }
  async function tn(u, g, w) {
    if (ge || !r?.prime) return;
    const y = N;
    ge = !0, u.pause(), r.hide();
    try {
      if (await r.prime(g, w), y !== N || ne() !== u) return;
      ge = !1, await u.play();
    } catch (A) {
      if (y !== N) return;
      we(), b = !0, n("idle"), i(A instanceof Error ? A.message : "口型缓冲失败");
    }
  }
  function Ce(u) {
    m = void 0;
    const g = ne();
    if (!g || g.paused || g.ended) return Pe();
    if (!r && u - p < 32) {
      m = requestAnimationFrame(Ce);
      return;
    }
    p = u;
    let w = Math.max(0, v), y = f[v], A = g.currentTime, R = g.duration;
    if (P && v >= 0)
      for (let S = 0; S < l.size; S++) {
        const I = l.get(S);
        if (A < I || S === l.size - 1) {
          F && B && !B.signal.aborted && S > $e && S <= 2 && ($e = S, t(
            S === 1 ? { openingGapMs: Math.round(be[0]) } : { bridgeGapMs: Math.round(be[1]) }
          )), !g.seeking && !B?.signal.aborted && (le >= 0 || !ve.has(S)) && ye(S, e()), w = S, y = f[S], R = I;
          break;
        }
        A -= I;
      }
    if (v < 0 && h && (y = h, l.size === f.length)) {
      let S = 0;
      for (let I = 0; I < f.length; I++) {
        const z = l.get(I);
        if (A < S + z) {
          w = I, y = f[I], A -= S, R = z;
          break;
        }
        S += z;
      }
    }
    if (r) {
      let S = A;
      if (r.continuous?.() && (S = g.currentTime, !P && v > 0))
        for (let I = 0; I < v; I++) S += l.get(I) ?? 0;
      if (r.prime && r.ready && !r.ready(w, S) && !g.seeking) {
        tn(g, w, S);
        return;
      }
      r.sample(w, S, Re);
    }
    if (!y?.text) {
      c.value = void 0, (r || P) && (m = requestAnimationFrame(Ce));
      return;
    }
    if (!g.seeking && g.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && Number.isFinite(R) && R > 0) {
      y.words ??= pr(y.text, y.offset);
      const S = y.blob;
      if (y.blob = void 0, S && S.size < 8 * 1024 * 1024 && R < 180 && typeof OfflineAudioContext < "u") {
        const ln = y, At = N;
        S.arrayBuffer().then(async (un) => {
          if (At !== N) return;
          const Mt = await new OfflineAudioContext(1, 1, 8e3).decodeAudioData(un);
          At === N && (ln.voice = hr(Mt.getChannelData(0), Mt.sampleRate));
        }).catch(() => {
        });
      }
      const I = gr(y.words, A, R, y.voice), z = c.value;
      (I?.start !== z?.start || I?.end !== z?.end || I?.progress !== z?.progress) && (c.value = I);
    } else c.value = void 0;
    m = requestAnimationFrame(Ce);
  }
  function Qe() {
    Ie !== void 0 && (Ge += performance.now() - Ie, Ie = void 0, F && t({ playbackMs: Math.round(Ge) }));
  }
  function St() {
    D(), x = !1, r?.reset(), ye(-1, e()), ve.clear(), N++, ge = !1, Pe(), f.length = 0, d = 0, h = void 0, Qe(), a.value?.pause(), B?.abort(), B = void 0, $e = be[0] = be[1] = 0, P = Y = void 0, me && URL.revokeObjectURL(me), me = "", Ve = 0, Oe = !1, Je.length = 0, Ye.length = 0, te = 0, o.value = "";
    for (const u of s.splice(0)) URL.revokeObjectURL(u);
    l.clear(), v = -1, O = void 0, E = b = Be = !1, _ = !1, Ke = !0, ze = !1, L = "";
  }
  function we() {
    St(), ce = void 0, F = ee = !1, Ge = 0;
  }
  function nn(u) {
    we(), F = u;
  }
  function ne() {
    const u = a.value;
    return o.value && u?.currentSrc === o.value ? u : void 0;
  }
  async function Et(u) {
    Pe();
    const g = N;
    E = !1, v = u;
    const w = o.value = me || s[u];
    if (await Gn(), !(g !== N || o.value !== w))
      try {
        if (a.value && Zt(a.value), r?.prime) {
          try {
            await r.prime(u);
          } catch (y) {
            if (g !== N) return;
            we(), b = !0, n("idle"), i(y instanceof Error ? y.message : "口型未就绪");
            return;
          }
          if (g !== N || o.value !== w) return;
        }
        await a.value?.play();
      } catch (y) {
        if (g !== N || o.value !== w) return;
        y instanceof DOMException && y.name === "NotAllowedError" ? (Ke = !1, n("idle")) : y instanceof DOMException && y.name === "AbortError" || ue();
      }
  }
  function rn(u, g, w = !1) {
    if (b) return;
    const y = u.type === "audio/mpeg" && typeof MediaSource < "u" && MediaSource.isTypeSupported("audio/mpeg");
    if (w && !y) return;
    F && !ee && ce === void 0 && (ce = e());
    const A = s.length;
    if (!A && !P && y && en(), !w && te > u.size) return ue();
    te || f.push({ text: d === void 0 ? "" : g || "", offset: d ?? 0 });
    let R = u;
    if (w)
      r?.opening(u, A), te += u.size;
    else {
      te && (R = u.slice(te)), te = 0, g && d !== void 0 && !f[A].text && (f[A].text = g), f[A].blob = u, r?.append(u, A);
      const S = f[A].text;
      d = d === void 0 || !S ? void 0 : d + S.length, s.push(URL.createObjectURL(u));
    }
    P && R.size && (Je.push(R), Ye.push(A), Le()), (v < 0 || E) && Et(v + 1);
  }
  function Xe() {
    const u = ne();
    v < 0 || !u || u.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || (!P && Number.isFinite(u.duration) && u.duration > 0 && l.set(v, u.duration), F && (!b || !_ || (Be || (Be = !0, t({ readyMs: e() })), !ze && l.size === s.length && (ze = !0, t({ durationMs: Math.round([...l.values()].reduce((g, w) => g + w, 0) * 1e3) })))));
  }
  function sn() {
    if (!ne() || (a.value && he(a.value), m === void 0 && (m = requestAnimationFrame(Ce)), n("playing"), !F)) return;
    const u = e();
    !ee && Ke && (t({
      firstSoundMs: u,
      firstAudioPacket: ce,
      packetToFirstSound: ce === void 0 ? void 0 : u - ce
    }), ee = !0), (!P || !ve.size) && ye(v, u), Ie ??= performance.now();
  }
  function Ze() {
    if (D(), F && ee && _ && O !== void 0 && t({ playbackEndMs: O }), E = !1, F = !1, n("idle"), s.length > 1 && L) {
      d !== void 0 && (h = { text: f.map((u) => u.text).join(""), offset: 0 });
      for (const u of s.splice(0)) URL.revokeObjectURL(u);
      o.value = L, v = -1;
    } else s.length > 1 && (v = 0, o.value = s[0]);
  }
  function on(u = !1) {
    if (ne()) {
      if (ge && !u) {
        Qe();
        return;
      }
      if (u && ye(-1, e()), Pe(), Qe(), !u) {
        n("idle");
        return;
      }
      O = e(), P ? Ze() : v >= 0 && v + 1 < s.length ? Et(v + 1) : b ? Ze() : (E = !0, n("speech"));
    }
  }
  function an(u, g = !!u) {
    b = !0, _ = g, L = u, P && Le(), _ && Xe(), (E || !s.length) && Ze();
  }
  function ue() {
    ne() && (we(), b = !0, n("idle"), i("浏览器无法播放这段语音，可以从本轮记录重新播放。"));
  }
  function cn() {
    const u = ne();
    if (!u || u.paused || u.ended) return;
    let g = u.currentTime;
    if (!P)
      for (let w = 0; w < v; w++) {
        const y = l.get(w);
        if (y === void 0) return;
        g += y;
      }
    return g;
  }
  return {
    recordingClock: cn,
    spoken: c,
    audioUrl: o,
    player: a,
    begin: nn,
    append: rn,
    discardClips: St,
    finish: an,
    release: we,
    readyAudio: Xe,
    playing: sn,
    pauseAudio: on,
    playbackError: ue
  };
}
function vr(e, t) {
  let n, i = 0;
  function r() {
    n?.abort(), n = void 0;
  }
  async function o(a, s, c = performance.timeOrigin + performance.now()) {
    const f = s.turn?.turnId;
    if (!a.ok || !f || !s.guide) throw Error("请提供本轮问答响应、数字人和轮次标识");
    r();
    const h = n = new AbortController(), { signal: d } = h, m = new Audio();
    m.preload = "auto";
    const p = () => Math.max(0, Math.round(performance.timeOrigin + performance.now() - c));
    let l = { ...s.turn }, v = "asking";
    const E = () => e.update({ ...s, turn: l, phase: v });
    E();
    const O = (x) => e.mouth({ turnId: f, run: i, startedAt: c, ...x }), b = mr(
      p,
      (x) => t.metrics?.({ type: "playback", turnId: f, ...x }),
      (x) => {
        v = x, E();
      },
      (x) => t.error(Error(x)),
      {
        reset() {
          i++, O({ kind: "reset" });
        },
        opening() {
        },
        append() {
        },
        sample(x, D) {
          O({
            kind: "sample",
            clock: b.recordingClock(),
            value: { segment: x, timeMs: D * 1e3 }
          });
        },
        hide() {
          O({ kind: "sample" });
        }
      }
    );
    b.player.value = m;
    const _ = Lt(
      b.audioUrl,
      (x) => {
        x ? m.src = x : m.removeAttribute("src");
      },
      { flush: "sync" }
    ), L = Lt(
      b.spoken,
      (x) => e.readAlong({ turnId: f, clock: b.recordingClock(), range: x && { ...x } })
    );
    d.addEventListener(
      "abort",
      () => {
        _(), L(), b.release(), v = "idle", E(), m.removeAttribute("src"), m.load();
      },
      { once: !0 }
    );
    const j = {
      canplay: b.readyAudio,
      playing: b.playing,
      waiting: () => b.pauseAudio(),
      pause: () => b.pauseAudio(),
      ended: () => {
        e.saveReplay(f), b.pauseAudio(!0);
      },
      error: b.playbackError
    };
    for (const [x, D] of Object.entries(j)) m.addEventListener(x, D, { signal: d });
    b.begin(!0);
    function K(x) {
      l = {
        ...l,
        question: x.question,
        reply: x.answer || x.userMessage || "",
        sources: x.trace?.evidence,
        keyPoints: x.trace?.keyPoints,
        motionPlan: x.trace?.motionPlan ?? l.motionPlan
      }, E();
    }
    try {
      const x = await fr(
        a,
        f,
        {
          onTurn: K,
          onText(D, he) {
            l = { ...l, reply: D, question: he ?? l.question }, E();
          },
          onMotionPlan(D) {
            l = { ...l, motionPlan: D }, E();
          },
          onLipSync(D, he) {
            O({ kind: "track", segment: D, packet: he });
          },
          onAudio: b.append,
          onAudioReset: b.discardClips
        },
        d
      );
      return d.aborted ? void 0 : (K(x), b.finish("", x.status === "completed" && x.audioReady && !x.speechError), b.audioUrl.value || (v = "idle", E()), x);
    } catch (x) {
      if (d.aborted) return;
      throw r(), x;
    }
  }
  return { play: o, stop: r };
}
const rt = "1.0.4", yr = 1, wr = or + "; openlipsync=1";
function _r(e, t) {
  if (location.origin === "null" || new URL(import.meta.url).origin !== location.origin)
    throw Error("数字人页面需要同源托管");
  const n = document.createElement("iframe");
  n.title = "数字人交互", n.style.cssText = "display:block;width:100%;height:100%;border:none";
  const i = new AbortController(), { signal: r } = i;
  let o, a = !1;
  const s = (p, l) => {
    a && !r.aborted && n.contentWindow.postMessage({ ...l, type: p }, location.origin);
  }, c = {
    update: (p) => s("museum-guide-preview", p),
    mouth: (p) => s("museum-guide-mouth-v1", p),
    readAlong: (p) => s("museum-guide-readalong", p),
    volume: (p) => s("museum-guide-volume", { level: p }),
    saveReplay: (p) => s("museum-replay-save", { turnId: p })
  }, f = vr(c, t);
  c.play = (p, l, v) => (r.throwIfAborted(), f.play(p, l, v)), c.stop = f.stop;
  function h() {
    r.aborted || (i.abort(), f.stop(), clearTimeout(m), n.remove(), o?.());
  }
  function d(p) {
    h(), t.error(p);
  }
  const m = setTimeout(() => d(Error("数字人页面启动超时")), 15e3);
  return window.addEventListener(
    "message",
    async (p) => {
      if (p.source !== n.contentWindow || p.origin !== location.origin) return;
      const l = p.data;
      if (l?.type === "museum-guide-preview-ready") {
        if (l.protocol !== yr || l.version !== rt)
          return d(Error("数字人页面版本不一致"));
        clearTimeout(m);
        try {
          f.stop(), o?.(), a = !0, o = t.connect(c, r);
        } catch (E) {
          d(E);
        }
        return;
      }
      if (!a) return;
      if (["museum-openlipsync-status", "museum-openlipsync-meter", "museum-mouth-painted"].includes(
        l?.type
      )) {
        t.metrics?.(l);
        return;
      }
      if (l?.type !== "museum-guide-preview-action") return;
      const { requestId: v } = l;
      try {
        await t.action(l, r), v && s("museum-guide-action-result", { requestId: v, ok: !0 });
      } catch (E) {
        if (r.aborted) return;
        v ? s("museum-guide-action-result", {
          requestId: v,
          ok: !1,
          message: "操作未完成，请重试"
        }) : t.error(E);
      }
    },
    { signal: r }
  ), n.src = new URL("./index.html?device=1&version=" + rt, import.meta.url).href, e.append(n), { destroy: h, version: rt };
}
export {
  wr as guideAccept,
  yr as guidePageProtocol,
  rt as guidePageVersion,
  _r as mountGuidePage
};
