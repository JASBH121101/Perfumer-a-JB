var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@neondatabase/serverless/index.mjs
var serverless_exports = {};
__export(serverless_exports, {
  Client: () => ut,
  DatabaseError: () => export_DatabaseError,
  NeonDbError: () => N,
  NeonQueryPromise: () => xe,
  Pool: () => On,
  SqlTemplate: () => He,
  UnsafeRawSql: () => $e,
  _bundleExt: () => Ap,
  defaults: () => export_defaults,
  errorFields: () => fi,
  escapeIdentifier: () => export_escapeIdentifier,
  escapeLiteral: () => export_escapeLiteral,
  neon: () => ps,
  neonConfig: () => pe,
  parseIntoClientConfig: () => $l,
  types: () => export_types,
  warnIfBrowser: () => gt
});
function Ma(r) {
  return 0;
}
function Xe(r) {
  let e = 1779033703, t = 3144134277, n = 1013904242, i = 2773480762, s = 1359893119, o = 2600822924, u = 528734635, c = 1541459225, l = 0, f2 = 0, y = [
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ], g = a((I, C) => I >>> C | I << 32 - C, "rrot"), w = new Uint32Array(64), S = new Uint8Array(64), k = a(() => {
    for (let R = 0, $ = 0; R < 16; R++, $ += 4) w[R] = S[$] << 24 | S[$ + 1] << 16 | S[$ + 2] << 8 | S[$ + 3];
    for (let R = 16; R < 64; R++) {
      let $ = g(w[R - 15], 7) ^ g(w[R - 15], 18) ^ w[R - 15] >>> 3, Ee = g(
        w[R - 2],
        17
      ) ^ g(w[R - 2], 19) ^ w[R - 2] >>> 10;
      w[R] = w[R - 16] + $ + w[R - 7] + Ee | 0;
    }
    let I = e, C = t, re = n, ne = i, H = s, oe = o, ae = u, me = c;
    for (let R = 0; R < 64; R++) {
      let $ = g(H, 6) ^ g(H, 11) ^ g(H, 25), Ee = H & oe ^ ~H & ae, ue = me + $ + Ee + y[R] + w[R] | 0, Te = g(I, 2) ^ g(
        I,
        13
      ) ^ g(I, 22), ce = I & C ^ I & re ^ C & re, G = Te + ce | 0;
      me = ae, ae = oe, oe = H, H = ne + ue | 0, ne = re, re = C, C = I, I = ue + G | 0;
    }
    e = e + I | 0, t = t + C | 0, n = n + re | 0, i = i + ne | 0, s = s + H | 0, o = o + oe | 0, u = u + ae | 0, c = c + me | 0, f2 = 0;
  }, "process"), D = a(
    (I) => {
      typeof I == "string" && (I = new TextEncoder().encode(I));
      for (let C = 0; C < I.length; C++) S[f2++] = I[C], f2 === 64 && k();
      l += I.length;
    },
    "add"
  ), he = a(() => {
    if (S[f2++] = 128, f2 == 64 && k(), f2 + 8 > 64) {
      for (; f2 < 64; ) S[f2++] = 0;
      k();
    }
    for (; f2 < 58; ) S[f2++] = 0;
    let I = l * 8;
    S[f2++] = I / 1099511627776 & 255, S[f2++] = I / 4294967296 & 255, S[f2++] = I >>> 24, S[f2++] = I >>> 16 & 255, S[f2++] = I >>> 8 & 255, S[f2++] = I & 255, k();
    let C = new Uint8Array(32);
    return C[0] = e >>> 24, C[1] = e >>> 16 & 255, C[2] = e >>> 8 & 255, C[3] = e & 255, C[4] = t >>> 24, C[5] = t >>> 16 & 255, C[6] = t >>> 8 & 255, C[7] = t & 255, C[8] = n >>> 24, C[9] = n >>> 16 & 255, C[10] = n >>> 8 & 255, C[11] = n & 255, C[12] = i >>> 24, C[13] = i >>> 16 & 255, C[14] = i >>> 8 & 255, C[15] = i & 255, C[16] = s >>> 24, C[17] = s >>> 16 & 255, C[18] = s >>> 8 & 255, C[19] = s & 255, C[20] = o >>> 24, C[21] = o >>> 16 & 255, C[22] = o >>> 8 & 255, C[23] = o & 255, C[24] = u >>> 24, C[25] = u >>> 16 & 255, C[26] = u >>> 8 & 255, C[27] = u & 255, C[28] = c >>> 24, C[29] = c >>> 16 & 255, C[30] = c >>> 8 & 255, C[31] = c & 255, C;
  }, "digest");
  return r === void 0 ? { add: D, digest: he } : (D(r), he());
}
function Iu(r) {
  return crypto.getRandomValues(p.alloc(r));
}
function Pu(r) {
  if (r === "sha256") return { update: a(function(e) {
    return { digest: a(
      function() {
        return p.from(Xe(e));
      },
      "digest"
    ) };
  }, "update") };
  if (r === "md5") return { update: a(function(e) {
    return {
      digest: a(function() {
        return typeof e == "string" ? et.hashStr(e) : et.hashByteArray(e);
      }, "digest")
    };
  }, "update") };
  throw new Error(`Hash type '${r}' not supported`);
}
function Ru(r, e) {
  if (r !== "sha256") throw new Error(`Only sha256 is supported (requested: '${r}')`);
  return { update: a(function(t) {
    return { digest: a(
      function() {
        typeof e == "string" && (e = new TextEncoder().encode(e)), typeof t == "string" && (t = new TextEncoder().encode(
          t
        ));
        let n = e.length;
        if (n > 64) e = Xe(e);
        else if (n < 64) {
          let c = new Uint8Array(64);
          c.set(e), e = c;
        }
        let i = new Uint8Array(
          64
        ), s = new Uint8Array(64);
        for (let c = 0; c < 64; c++) i[c] = 54 ^ e[c], s[c] = 92 ^ e[c];
        let o = new Uint8Array(t.length + 64);
        o.set(i, 0), o.set(t, 64);
        let u = new Uint8Array(96);
        return u.set(s, 0), u.set(Xe(o), 64), p.from(Xe(u));
      },
      "digest"
    ) };
  }, "update") };
}
function Ju(...r) {
  return r.join("/");
}
function Xu(r, e) {
  e(new Error("No filesystem"));
}
function bc(r, e = false) {
  let { protocol: t } = new URL(r), n = "http:" + r.substring(
    t.length
  ), { username: i, password: s, host: o, hostname: u, port: c, pathname: l, search: f2, searchParams: y, hash: g } = new URL(
    n
  );
  s = decodeURIComponent(s), i = decodeURIComponent(i), l = decodeURIComponent(l);
  let w = i + ":" + s, S = e ? Object.fromEntries(y.entries()) : f2;
  return {
    href: r,
    protocol: t,
    auth: w,
    username: i,
    password: s,
    host: o,
    hostname: u,
    port: c,
    pathname: l,
    search: f2,
    query: S,
    hash: g
  };
}
function dl({ socket: r, servername: e }) {
  return r.startTls(e), r;
}
function Ea(r, { alphabet: e, scratchArr: t } = {}) {
  if (!je) if (je = new Uint16Array(256), yt = new Uint16Array(256), ui) for (let S = 0; S < 256; S++) je[S] = dt[S & 15] << 8 | dt[S >>> 4], yt[S] = pt[S & 15] << 8 | pt[S >>> 4];
  else for (let S = 0; S < 256; S++) je[S] = dt[S & 15] | dt[S >>> 4] << 8, yt[S] = pt[S & 15] | pt[S >>> 4] << 8;
  r.byteOffset % 4 !== 0 && (r = new Uint8Array(r));
  let n = r.length, i = n >>> 1, s = n >>> 2, o = t || new Uint16Array(n), u = new Uint32Array(
    r.buffer,
    r.byteOffset,
    s
  ), c = new Uint32Array(o.buffer, o.byteOffset, i), l = e === "upper" ? yt : je, f2 = 0, y = 0, g;
  if (ui)
    for (; f2 < s; ) g = u[f2++], c[y++] = l[g >>> 8 & 255] << 16 | l[g & 255], c[y++] = l[g >>> 24] << 16 | l[g >>> 16 & 255];
  else for (; f2 < s; )
    g = u[f2++], c[y++] = l[g >>> 24] << 16 | l[g >>> 16 & 255], c[y++] = l[g >>> 8 & 255] << 16 | l[g & 255];
  for (f2 <<= 2; f2 < n; ) o[f2] = l[r[f2++]];
  return va.decode(o.subarray(0, n));
}
function Aa(r, e = {}) {
  let t = "", n = r.length, i = xa >>> 1, s = Math.ceil(n / i), o = new Uint16Array(s > 1 ? i : n), u = ba(wa({}, e), { scratchArr: o });
  for (let c = 0; c < s; c++) {
    let l = c * i, f2 = l + i;
    t += Ea(r.subarray(l, f2), u);
  }
  return t;
}
function li(r, e = {}) {
  return e.alphabet !== "upper" && typeof r.toHex == "function" ? r.toHex() : Aa(r, e);
}
function gt() {
  typeof window < "u" && typeof document < "u" && typeof console < "u" && typeof console.warn == "function" && console.warn(`          
        ************************************************************
        *                                                          *
        *  WARNING: Running SQL directly from the browser can have *
        *  security implications. Even if your database is         *
        *  protected by Row-Level Security (RLS), use it at your   *
        *  own risk. This approach is great for fast prototyping,  *
        *  but ensure proper safeguards are in place to prevent    *
        *  misuse or execution of expensive SQL queries by your    *
        *  end users.                                              *
        *                                                          *
        *  If you've assessed the risks, suppress this message     *
        *  using the disableWarningInBrowsers configuration        *
        *  parameter.                                              *
        *                                                          *
        ************************************************************`);
}
function hi(r, e) {
  let t, n;
  try {
    t = new URL(r).protocol, n = new URL("http:" + r.slice(t.length));
  } catch {
    throw new N(
      `Database connection string provided to neon() is not a valid URL (connection string: ${r})`
    );
  }
  let {
    username: i,
    hostname: s,
    pathname: o
  } = n;
  if (t !== "postgres:" && t !== "postgresql:" || e && (!i || !s || s === "-" || !o || o === "/")) throw new N(
    "Wrong URL scheme or missing user, host or database in connection parameters"
  );
  return n;
}
function Ca(r) {
  return "postgresql:" + r.href.slice(r.protocol.length);
}
function di(...r) {
  let e = {};
  for (let t of r) e = t.connectionString !== void 0 ? t : { ...e, ...t };
  return e;
}
async function pi(r = "postgresql://-", e = {}, t = {}) {
  if (e.connectionString !== void 0 && (r = e.connectionString), typeof r == "function" && (r = await r()), typeof r != "string") throw new N("Connection string must be a string or a function resolving to one");
  if (e.user !== void 0 && e.username !== void 0) throw new N("Please specify one only of user and username");
  if (e.host !== void 0 && e.hostname !== void 0) throw new N("Please specify one only of host and hostname");
  let n = hi(r, false);
  await Promise.all(_a.map(async (u) => {
    if (u === "connectionString") return;
    let c = e[u];
    if (typeof c == "function" && (c = await c()), c === void 0) return;
    if (typeof c != "string" && !(u === "port" && typeof c == "number")) {
      let f2 = u === "port" ? " or a number" : "";
      throw new N(`Connection parameter "${u}" must be a string${f2} or a function resolving to one`);
    }
    let l = Ta[u] ?? u;
    n[l] = c;
  }));
  let { searchParams: i } = n;
  for (let u in t) i.has(u) || i.append(u, t[u]);
  let s = Ca(n), o = hi(s, true);
  return { resolvedConnectionString: s, resolvedURL: o };
}
function Nu(r) {
  return r instanceof p ? "\\x" + li(r) : r;
}
function ls(r) {
  let { query: e, params: t } = r instanceof He ? r.toParameterizedQuery() : r;
  return { query: e, params: t.map((n) => Nu((0, ds.prepareValue)(n))) };
}
function ps(r, e = {}) {
  typeof r != "string" && (e = r ?? {}, r = void 0);
  let {
    arrayMode: t,
    fullResults: n,
    fetchOptions: i,
    isolationLevel: s,
    readOnly: o,
    deferrable: u,
    authToken: c,
    disableWarningInBrowsers: l
  } = e;
  function f2(g, ...w) {
    if (!(Array.isArray(g) && Array.isArray(g.raw) && Array.isArray(w))) throw new Error('This function can now be called only as a tagged-template function: sql`SELECT ${value}`, not sql("SELECT $1", [value], options). For a conventional function call with value placeholders ($1, $2, etc.), use sql.query("SELECT $1", [value], options).');
    return new xe(y, new He(g, w));
  }
  __name(f2, "f");
  a(f2, "templateFn"), f2.query = (g, w, S) => new xe(
    y,
    { query: g, params: w ?? [] },
    S
  ), f2.unsafe = (g) => new $e(g), f2.transaction = async (g, w) => {
    if (typeof g == "function" && (g = g(f2)), !Array.isArray(g)) throw new Error(cs);
    g.forEach((D) => {
      if (!(D instanceof xe)) throw new Error(cs);
    });
    let S = g.map((D) => D.queryData), k = g.map((D) => D.opts ?? {});
    return y(S, k, w);
  };
  async function y(g, w, S) {
    let {
      fetchEndpoint: k,
      fetchFunction: D
    } = pe, he = Array.isArray(g) ? { queries: g.map((G) => ls(G)) } : ls(g), I = i ?? {}, C = t ?? false, re = n ?? false, ne = s, H = o, oe = u;
    S !== void 0 && (S.fetchOptions !== void 0 && (I = { ...I, ...S.fetchOptions }), S.arrayMode !== void 0 && (C = S.arrayMode), S.fullResults !== void 0 && (re = S.fullResults), S.isolationLevel !== void 0 && (ne = S.isolationLevel), S.readOnly !== void 0 && (H = S.readOnly), S.deferrable !== void 0 && (oe = S.deferrable)), w !== void 0 && !Array.isArray(
      w
    ) && w.fetchOptions !== void 0 && (I = { ...I, ...w.fetchOptions });
    let ae = c;
    !Array.isArray(w) && w?.authToken !== void 0 && (ae = w.authToken);
    let me = di(e, S ?? {}, Array.isArray(w) || !w ? {} : w), { resolvedConnectionString: R, resolvedURL: $ } = await pi(
      r,
      me,
      { application_name: vt }
    ), Ee = typeof k == "function" ? k($.hostname, $.port, { jwtAuth: ae !== void 0 }) : k, ue = {
      "Neon-Connection-String": R,
      "Neon-Raw-Text-Output": "true",
      "Neon-Array-Mode": "true"
    }, Te = await Wu(ae);
    Te && (ue.Authorization = `Bearer ${Te}`), Array.isArray(g) && (ne !== void 0 && (ue["Neon-Batch-Isolation-Level"] = ne), H !== void 0 && (ue["Neon-Batch-Read-Only"] = String(H)), oe !== void 0 && (ue["Neon-Batch-Deferrable"] = String(
      oe
    ))), l || pe.disableWarningInBrowsers || gt();
    let ce;
    try {
      ce = await (D ?? fetch)(Ee, { method: "POST", body: JSON.stringify(he), headers: ue, ...I });
    } catch (G) {
      let q = new N(`Error connecting to database: ${G}`);
      throw q.sourceError = G, q;
    }
    if (ce.ok) {
      let G = await ce.json();
      if (Array.isArray(g)) {
        let q = G.results;
        if (!Array.isArray(q)) throw new N(
          "Neon internal error: unexpected result format"
        );
        return q.map((ge, J) => {
          let ie = w[J] ?? {}, Dt = ie.arrayMode ?? C, Io = ie.fullResults ?? re;
          return fs(ge, { arrayMode: Dt, fullResults: Io, types: ie.types });
        });
      } else {
        let q = w ?? {}, ge = q.arrayMode ?? C, J = q.fullResults ?? re;
        return fs(G, { arrayMode: ge, fullResults: J, types: q.types });
      }
    } else {
      let { status: G } = ce;
      if (G === 400) {
        let q = await ce.json(), ge = new N(q.message);
        for (let J of fi) ge[J] = q[J] ?? void 0;
        throw ge;
      } else {
        let q = await ce.text();
        throw new N(`Server error (HTTP status ${G}): ${q}`);
      }
    }
  }
  __name(y, "y");
  return a(
    y,
    "execute"
  ), f2;
}
function fs(r, { arrayMode: e, fullResults: t, types: n }) {
  let i = new hs.default(
    n
  ), s = r.fields.map((c) => c.name), o = r.fields.map((c) => i.getTypeParser(c.dataTypeID)), u = e === true ? r.rows.map((c) => c.map((l, f2) => l === null ? null : o[f2](l))) : r.rows.map((c) => Object.fromEntries(c.map((l, f2) => [s[f2], l === null ? null : o[f2](l)])));
  return t ? (r.viaNeonFetch = true, r.rowAsArray = e, r.rows = u, r._parsers = o, r._types = i, r) : u;
}
async function Wu(r) {
  if (typeof r == "string") return r;
  if (typeof r == "function") try {
    return await Promise.resolve(r());
  } catch (e) {
    let t = new N("Error getting auth token.");
    throw e instanceof Error && (t = new N(`Error getting auth token: ${e.message}`)), t;
  }
}
function Wl(r, e) {
  if (e) return { callback: e, result: void 0 };
  let t, n, i = a(function(o, u) {
    o ? t(o) : n(u);
  }, "cb"), s = new r(function(o, u) {
    n = o, t = u;
  });
  return { callback: i, result: s };
}
function jl(r) {
  return Object.entries(r).reduce((t, [n, i]) => (i != null && (t[n] = i), t), /* @__PURE__ */ Object.create(null));
}
function Hl(r) {
  return Object.entries(r).reduce((t, [n, i]) => {
    if (n === "ssl") {
      let s = i;
      typeof s == "boolean" && (t[n] = s), typeof s == "object" && (t[n] = jl(s));
    } else if (i != null) if (n === "port") {
      if (i !== "") {
        let s = parseInt(i, 10);
        if (isNaN(s)) throw new Error(`Invalid ${n}: ${i}`);
        t[n] = s;
      }
    } else t[n] = i;
    return t;
  }, /* @__PURE__ */ Object.create(null));
}
function $l(r) {
  return Hl((0, To.parse)(r));
}
var Po, Ie, Ro, Lo, Bo, Fo, Mo, a, V, T, se, Qn, we, O, E, Nn, Wn, si, b, x, v, p, m, h, ve, Ti, _i, Ci, A, pe, Ge, tr, rr, Bi, Mi, Ui, qi, Vi, Ki, es, rs, Je, _t, ss, M, et, os, lr, fr, tt, rt, nt, ju, it, bs, yr, mr, gr, wr, br, ec, xr, xs, Sr, vr, vs, Cs, Is, Rs, Ls, wc, Bs, Fs, Ms, Ir, Lt, Ns, $s, ln, Gs, zs, Ks, Xs, vn, eo, to, An, ao, fo, ho, Il, po, yo, wo, So, Fn, ot, da, pa, ya, oi, ma, ga, ai, wa, ba, xa, ui, va, Yt, dt, pt, Sa, ci, je, yt, Zt, xe, mt, He, Jt, $e, wt, N, fi, _a, Ta, vt, hs, ds, cs, Co, Ao, kn, ut, _o, Un, On, ct, To, Ap, export_DatabaseError, export_defaults, export_escapeIdentifier, export_escapeLiteral, export_types;
var init_serverless = __esm({
  "node_modules/@neondatabase/serverless/index.mjs"() {
    Po = Object.create;
    Ie = Object.defineProperty;
    Ro = Object.getOwnPropertyDescriptor;
    Lo = Object.getOwnPropertyNames;
    Bo = Object.getPrototypeOf;
    Fo = Object.prototype.hasOwnProperty;
    Mo = /* @__PURE__ */ __name((r, e, t) => e in r ? Ie(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t, "Mo");
    a = /* @__PURE__ */ __name((r, e) => Ie(r, "name", { value: e, configurable: true }), "a");
    V = /* @__PURE__ */ __name((r, e, t) => () => {
      if (t) throw t[0];
      try {
        return r && (e = r(r = 0)), e;
      } catch (n) {
        throw t = [n], n;
      }
    }, "V");
    T = /* @__PURE__ */ __name((r, e) => () => {
      try {
        return e || r((e = { exports: {} }).exports, e), e.exports;
      } catch (t) {
        throw e = 0, t;
      }
    }, "T");
    se = /* @__PURE__ */ __name((r, e) => {
      for (var t in e) Ie(r, t, { get: e[t], enumerable: true });
    }, "se");
    Qn = /* @__PURE__ */ __name((r, e, t, n) => {
      if (e && typeof e == "object" || typeof e == "function") for (let i of Lo(e)) !Fo.call(r, i) && i !== t && Ie(r, i, { get: /* @__PURE__ */ __name(() => e[i], "get"), enumerable: !(n = Ro(e, i)) || n.enumerable });
      return r;
    }, "Qn");
    we = /* @__PURE__ */ __name((r, e, t) => (t = r != null ? Po(Bo(r)) : {}, Qn(e || !r || !r.__esModule ? Ie(t, "default", { value: r, enumerable: true }) : t, r)), "we");
    O = /* @__PURE__ */ __name((r) => Qn(Ie({}, "__esModule", { value: true }), r), "O");
    E = /* @__PURE__ */ __name((r, e, t) => Mo(r, typeof e != "symbol" ? e + "" : e, t), "E");
    Nn = T((lt) => {
      "use strict";
      h();
      lt.byteLength = Oo;
      lt.toByteArray = Qo;
      lt.fromByteArray = No;
      var le = [], X = [], ko = typeof Uint8Array < "u" ? Uint8Array : Array, qt = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      for (Ae = 0, Dn = qt.length; Ae < Dn; ++Ae) le[Ae] = qt[Ae], X[qt.charCodeAt(Ae)] = Ae;
      var Ae, Dn;
      X[45] = 62;
      X[95] = 63;
      function qn(r) {
        var e = r.length;
        if (e % 4 > 0) throw new Error("Invalid string. Length must be a multiple of 4");
        var t = r.indexOf("=");
        t === -1 && (t = e);
        var n = t === e ? 0 : 4 - t % 4;
        return [t, n];
      }
      __name(qn, "qn");
      a(qn, "getLens");
      function Oo(r) {
        var e = qn(r), t = e[0], n = e[1];
        return (t + n) * 3 / 4 - n;
      }
      __name(Oo, "Oo");
      a(Oo, "byteLength");
      function Uo(r, e, t) {
        return (e + t) * 3 / 4 - t;
      }
      __name(Uo, "Uo");
      a(Uo, "_byteLength");
      function Qo(r) {
        var e, t = qn(r), n = t[0], i = t[1], s = new ko(Uo(r, n, i)), o = 0, u = i > 0 ? n - 4 : n, c;
        for (c = 0; c < u; c += 4) e = X[r.charCodeAt(c)] << 18 | X[r.charCodeAt(c + 1)] << 12 | X[r.charCodeAt(c + 2)] << 6 | X[r.charCodeAt(
          c + 3
        )], s[o++] = e >> 16 & 255, s[o++] = e >> 8 & 255, s[o++] = e & 255;
        return i === 2 && (e = X[r.charCodeAt(c)] << 2 | X[r.charCodeAt(
          c + 1
        )] >> 4, s[o++] = e & 255), i === 1 && (e = X[r.charCodeAt(c)] << 10 | X[r.charCodeAt(c + 1)] << 4 | X[r.charCodeAt(c + 2)] >> 2, s[o++] = e >> 8 & 255, s[o++] = e & 255), s;
      }
      __name(Qo, "Qo");
      a(Qo, "toByteArray");
      function Do(r) {
        return le[r >> 18 & 63] + le[r >> 12 & 63] + le[r >> 6 & 63] + le[r & 63];
      }
      __name(Do, "Do");
      a(Do, "tripletToBase64");
      function qo(r, e, t) {
        for (var n, i = [], s = e; s < t; s += 3) n = (r[s] << 16 & 16711680) + (r[s + 1] << 8 & 65280) + (r[s + 2] & 255), i.push(Do(n));
        return i.join("");
      }
      __name(qo, "qo");
      a(qo, "encodeChunk");
      function No(r) {
        for (var e, t = r.length, n = t % 3, i = [], s = 16383, o = 0, u = t - n; o < u; o += s) i.push(qo(r, o, o + s > u ? u : o + s));
        return n === 1 ? (e = r[t - 1], i.push(le[e >> 2] + le[e << 4 & 63] + "==")) : n === 2 && (e = (r[t - 2] << 8) + r[t - 1], i.push(le[e >> 10] + le[e >> 4 & 63] + le[e << 2 & 63] + "=")), i.join("");
      }
      __name(No, "No");
      a(No, "fromByteArray");
    });
    Wn = T((Nt) => {
      h();
      Nt.read = function(r, e, t, n, i) {
        var s, o, u = i * 8 - n - 1, c = (1 << u) - 1, l = c >> 1, f2 = -7, y = t ? i - 1 : 0, g = t ? -1 : 1, w = r[e + y];
        for (y += g, s = w & (1 << -f2) - 1, w >>= -f2, f2 += u; f2 > 0; s = s * 256 + r[e + y], y += g, f2 -= 8) ;
        for (o = s & (1 << -f2) - 1, s >>= -f2, f2 += n; f2 > 0; o = o * 256 + r[e + y], y += g, f2 -= 8) ;
        if (s === 0) s = 1 - l;
        else {
          if (s === c) return o ? NaN : (w ? -1 : 1) * (1 / 0);
          o = o + Math.pow(2, n), s = s - l;
        }
        return (w ? -1 : 1) * o * Math.pow(2, s - n);
      };
      Nt.write = function(r, e, t, n, i, s) {
        var o, u, c, l = s * 8 - i - 1, f2 = (1 << l) - 1, y = f2 >> 1, g = i === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0, w = n ? 0 : s - 1, S = n ? 1 : -1, k = e < 0 || e === 0 && 1 / e < 0 ? 1 : 0;
        for (e = Math.abs(e), isNaN(e) || e === 1 / 0 ? (u = isNaN(e) ? 1 : 0, o = f2) : (o = Math.floor(Math.log(e) / Math.LN2), e * (c = Math.pow(2, -o)) < 1 && (o--, c *= 2), o + y >= 1 ? e += g / c : e += g * Math.pow(2, 1 - y), e * c >= 2 && (o++, c /= 2), o + y >= f2 ? (u = 0, o = f2) : o + y >= 1 ? (u = (e * c - 1) * Math.pow(2, i), o = o + y) : (u = e * Math.pow(2, y - 1) * Math.pow(2, i), o = 0)); i >= 8; r[t + w] = u & 255, w += S, u /= 256, i -= 8) ;
        for (o = o << i | u, l += i; l > 0; r[t + w] = o & 255, w += S, o /= 256, l -= 8) ;
        r[t + w - S] |= k * 128;
      };
    });
    si = T((Be) => {
      "use strict";
      h();
      var Wt = Nn(), Re = Wn(), jn = typeof Symbol == "function" && typeof Symbol.for == "function" ? /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom") : null;
      Be.Buffer = d;
      Be.SlowBuffer = Vo;
      Be.INSPECT_MAX_BYTES = 50;
      var ft = 2147483647;
      Be.kMaxLength = ft;
      d.TYPED_ARRAY_SUPPORT = Wo();
      !d.TYPED_ARRAY_SUPPORT && typeof console < "u" && typeof console.error == "function" && console.error("This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support.");
      function Wo() {
        try {
          let r = new Uint8Array(1), e = { foo: a(function() {
            return 42;
          }, "foo") };
          return Object.setPrototypeOf(e, Uint8Array.prototype), Object.setPrototypeOf(r, e), r.foo() === 42;
        } catch {
          return false;
        }
      }
      __name(Wo, "Wo");
      a(Wo, "typedArraySupport");
      Object.defineProperty(d.prototype, "parent", { enumerable: true, get: a(function() {
        if (d.isBuffer(this)) return this.buffer;
      }, "get") });
      Object.defineProperty(d.prototype, "offset", { enumerable: true, get: a(function() {
        if (d.isBuffer(
          this
        )) return this.byteOffset;
      }, "get") });
      function de(r) {
        if (r > ft) throw new RangeError('The value "' + r + '" is invalid for option "size"');
        let e = new Uint8Array(r);
        return Object.setPrototypeOf(e, d.prototype), e;
      }
      __name(de, "de");
      a(de, "createBuffer");
      function d(r, e, t) {
        if (typeof r == "number") {
          if (typeof e == "string") throw new TypeError(
            'The "string" argument must be of type string. Received type number'
          );
          return Gt(r);
        }
        return Vn(r, e, t);
      }
      __name(d, "d");
      a(d, "Buffer");
      d.poolSize = 8192;
      function Vn(r, e, t) {
        if (typeof r == "string") return Ho(r, e);
        if (ArrayBuffer.isView(r)) return $o(r);
        if (r == null) throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
        if (fe(r, ArrayBuffer) || r && fe(r.buffer, ArrayBuffer) || typeof SharedArrayBuffer < "u" && (fe(r, SharedArrayBuffer) || r && fe(
          r.buffer,
          SharedArrayBuffer
        ))) return Ht(r, e, t);
        if (typeof r == "number") throw new TypeError('The "value" argument must not be of type number. Received type number');
        let n = r.valueOf && r.valueOf();
        if (n != null && n !== r) return d.from(n, e, t);
        let i = Go(r);
        if (i) return i;
        if (typeof Symbol < "u" && Symbol.toPrimitive != null && typeof r[Symbol.toPrimitive] == "function") return d.from(r[Symbol.toPrimitive]("string"), e, t);
        throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof r);
      }
      __name(Vn, "Vn");
      a(Vn, "from");
      d.from = function(r, e, t) {
        return Vn(r, e, t);
      };
      Object.setPrototypeOf(
        d.prototype,
        Uint8Array.prototype
      );
      Object.setPrototypeOf(d, Uint8Array);
      function zn(r) {
        if (typeof r != "number") throw new TypeError(
          '"size" argument must be of type number'
        );
        if (r < 0) throw new RangeError('The value "' + r + '" is invalid for option "size"');
      }
      __name(zn, "zn");
      a(zn, "assertSize");
      function jo(r, e, t) {
        return zn(r), r <= 0 ? de(r) : e !== void 0 ? typeof t == "string" ? de(r).fill(e, t) : de(r).fill(e) : de(r);
      }
      __name(jo, "jo");
      a(jo, "alloc");
      d.alloc = function(r, e, t) {
        return jo(r, e, t);
      };
      function Gt(r) {
        return zn(r), de(r < 0 ? 0 : Vt(r) | 0);
      }
      __name(Gt, "Gt");
      a(Gt, "allocUnsafe");
      d.allocUnsafe = function(r) {
        return Gt(
          r
        );
      };
      d.allocUnsafeSlow = function(r) {
        return Gt(r);
      };
      function Ho(r, e) {
        if ((typeof e != "string" || e === "") && (e = "utf8"), !d.isEncoding(e)) throw new TypeError("Unknown encoding: " + e);
        let t = Kn(r, e) | 0, n = de(t), i = n.write(
          r,
          e
        );
        return i !== t && (n = n.slice(0, i)), n;
      }
      __name(Ho, "Ho");
      a(Ho, "fromString");
      function jt(r) {
        let e = r.length < 0 ? 0 : Vt(r.length) | 0, t = de(e);
        for (let n = 0; n < e; n += 1) t[n] = r[n] & 255;
        return t;
      }
      __name(jt, "jt");
      a(jt, "fromArrayLike");
      function $o(r) {
        if (fe(r, Uint8Array)) {
          let e = new Uint8Array(r);
          return Ht(e.buffer, e.byteOffset, e.byteLength);
        }
        return jt(r);
      }
      __name($o, "$o");
      a($o, "fromArrayView");
      function Ht(r, e, t) {
        if (e < 0 || r.byteLength < e) throw new RangeError('"offset" is outside of buffer bounds');
        if (r.byteLength < e + (t || 0)) throw new RangeError('"length" is outside of buffer bounds');
        let n;
        return e === void 0 && t === void 0 ? n = new Uint8Array(r) : t === void 0 ? n = new Uint8Array(r, e) : n = new Uint8Array(
          r,
          e,
          t
        ), Object.setPrototypeOf(n, d.prototype), n;
      }
      __name(Ht, "Ht");
      a(Ht, "fromArrayBuffer");
      function Go(r) {
        if (d.isBuffer(r)) {
          let e = Vt(r.length) | 0, t = de(e);
          return t.length === 0 || r.copy(t, 0, 0, e), t;
        }
        if (r.length !== void 0) return typeof r.length != "number" || Kt(r.length) ? de(0) : jt(r);
        if (r.type === "Buffer" && Array.isArray(r.data)) return jt(r.data);
      }
      __name(Go, "Go");
      a(Go, "fromObject");
      function Vt(r) {
        if (r >= ft) throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + ft.toString(16) + " bytes");
        return r | 0;
      }
      __name(Vt, "Vt");
      a(Vt, "checked");
      function Vo(r) {
        return +r != r && (r = 0), d.alloc(+r);
      }
      __name(Vo, "Vo");
      a(Vo, "SlowBuffer");
      d.isBuffer = a(function(e) {
        return e != null && e._isBuffer === true && e !== d.prototype;
      }, "isBuffer");
      d.compare = a(function(e, t) {
        if (fe(e, Uint8Array) && (e = d.from(e, e.offset, e.byteLength)), fe(t, Uint8Array) && (t = d.from(t, t.offset, t.byteLength)), !d.isBuffer(e) || !d.isBuffer(t)) throw new TypeError(
          'The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array'
        );
        if (e === t) return 0;
        let n = e.length, i = t.length;
        for (let s = 0, o = Math.min(n, i); s < o; ++s) if (e[s] !== t[s]) {
          n = e[s], i = t[s];
          break;
        }
        return n < i ? -1 : i < n ? 1 : 0;
      }, "compare");
      d.isEncoding = a(function(e) {
        switch (String(e).toLowerCase()) {
          case "hex":
          case "utf8":
          case "utf-8":
          case "ascii":
          case "latin1":
          case "binary":
          case "base64":
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return true;
          default:
            return false;
        }
      }, "isEncoding");
      d.concat = a(function(e, t) {
        if (!Array.isArray(e)) throw new TypeError(
          '"list" argument must be an Array of Buffers'
        );
        if (e.length === 0) return d.alloc(0);
        let n;
        if (t === void 0)
          for (t = 0, n = 0; n < e.length; ++n) t += e[n].length;
        let i = d.allocUnsafe(t), s = 0;
        for (n = 0; n < e.length; ++n) {
          let o = e[n];
          if (fe(o, Uint8Array)) s + o.length > i.length ? (d.isBuffer(o) || (o = d.from(o)), o.copy(i, s)) : Uint8Array.prototype.set.call(i, o, s);
          else if (d.isBuffer(o)) o.copy(i, s);
          else throw new TypeError('"list" argument must be an Array of Buffers');
          s += o.length;
        }
        return i;
      }, "concat");
      function Kn(r, e) {
        if (d.isBuffer(r)) return r.length;
        if (ArrayBuffer.isView(r) || fe(r, ArrayBuffer)) return r.byteLength;
        if (typeof r != "string") throw new TypeError(
          'The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof r
        );
        let t = r.length, n = arguments.length > 2 && arguments[2] === true;
        if (!n && t === 0) return 0;
        let i = false;
        for (; ; ) switch (e) {
          case "ascii":
          case "latin1":
          case "binary":
            return t;
          case "utf8":
          case "utf-8":
            return $t(r).length;
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return t * 2;
          case "hex":
            return t >>> 1;
          case "base64":
            return ii(r).length;
          default:
            if (i) return n ? -1 : $t(r).length;
            e = ("" + e).toLowerCase(), i = true;
        }
      }
      __name(Kn, "Kn");
      a(Kn, "byteLength");
      d.byteLength = Kn;
      function zo(r, e, t) {
        let n = false;
        if ((e === void 0 || e < 0) && (e = 0), e > this.length || ((t === void 0 || t > this.length) && (t = this.length), t <= 0) || (t >>>= 0, e >>>= 0, t <= e)) return "";
        for (r || (r = "utf8"); ; ) switch (r) {
          case "hex":
            return ia(this, e, t);
          case "utf8":
          case "utf-8":
            return Zn(this, e, t);
          case "ascii":
            return ra(this, e, t);
          case "latin1":
          case "binary":
            return na(
              this,
              e,
              t
            );
          case "base64":
            return ea(this, e, t);
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return sa(
              this,
              e,
              t
            );
          default:
            if (n) throw new TypeError("Unknown encoding: " + r);
            r = (r + "").toLowerCase(), n = true;
        }
      }
      __name(zo, "zo");
      a(
        zo,
        "slowToString"
      );
      d.prototype._isBuffer = true;
      function Ce(r, e, t) {
        let n = r[e];
        r[e] = r[t], r[t] = n;
      }
      __name(Ce, "Ce");
      a(Ce, "swap");
      d.prototype.swap16 = a(function() {
        let e = this.length;
        if (e % 2 !== 0) throw new RangeError("Buffer size must be a multiple of 16-bits");
        for (let t = 0; t < e; t += 2) Ce(this, t, t + 1);
        return this;
      }, "swap16");
      d.prototype.swap32 = a(function() {
        let e = this.length;
        if (e % 4 !== 0) throw new RangeError("Buffer size must be a multiple of 32-bits");
        for (let t = 0; t < e; t += 4) Ce(this, t, t + 3), Ce(this, t + 1, t + 2);
        return this;
      }, "swap32");
      d.prototype.swap64 = a(
        function() {
          let e = this.length;
          if (e % 8 !== 0) throw new RangeError("Buffer size must be a multiple of 64-bits");
          for (let t = 0; t < e; t += 8) Ce(this, t, t + 7), Ce(this, t + 1, t + 6), Ce(this, t + 2, t + 5), Ce(this, t + 3, t + 4);
          return this;
        },
        "swap64"
      );
      d.prototype.toString = a(function() {
        let e = this.length;
        return e === 0 ? "" : arguments.length === 0 ? Zn(
          this,
          0,
          e
        ) : zo.apply(this, arguments);
      }, "toString");
      d.prototype.toLocaleString = d.prototype.toString;
      d.prototype.equals = a(function(e) {
        if (!d.isBuffer(e)) throw new TypeError("Argument must be a Buffer");
        return this === e ? true : d.compare(this, e) === 0;
      }, "equals");
      d.prototype.inspect = a(function() {
        let e = "", t = Be.INSPECT_MAX_BYTES;
        return e = this.toString("hex", 0, t).replace(/(.{2})/g, "$1 ").trim(), this.length > t && (e += " ... "), "<Buffer " + e + ">";
      }, "inspect");
      jn && (d.prototype[jn] = d.prototype.inspect);
      d.prototype.compare = a(function(e, t, n, i, s) {
        if (fe(e, Uint8Array) && (e = d.from(e, e.offset, e.byteLength)), !d.isBuffer(e)) throw new TypeError('The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof e);
        if (t === void 0 && (t = 0), n === void 0 && (n = e ? e.length : 0), i === void 0 && (i = 0), s === void 0 && (s = this.length), t < 0 || n > e.length || i < 0 || s > this.length) throw new RangeError("out of range index");
        if (i >= s && t >= n) return 0;
        if (i >= s) return -1;
        if (t >= n) return 1;
        if (t >>>= 0, n >>>= 0, i >>>= 0, s >>>= 0, this === e) return 0;
        let o = s - i, u = n - t, c = Math.min(o, u), l = this.slice(
          i,
          s
        ), f2 = e.slice(t, n);
        for (let y = 0; y < c; ++y) if (l[y] !== f2[y]) {
          o = l[y], u = f2[y];
          break;
        }
        return o < u ? -1 : u < o ? 1 : 0;
      }, "compare");
      function Yn(r, e, t, n, i) {
        if (r.length === 0) return -1;
        if (typeof t == "string" ? (n = t, t = 0) : t > 2147483647 ? t = 2147483647 : t < -2147483648 && (t = -2147483648), t = +t, Kt(t) && (t = i ? 0 : r.length - 1), t < 0 && (t = r.length + t), t >= r.length) {
          if (i) return -1;
          t = r.length - 1;
        } else if (t < 0) if (i) t = 0;
        else return -1;
        if (typeof e == "string" && (e = d.from(
          e,
          n
        )), d.isBuffer(e)) return e.length === 0 ? -1 : Hn(r, e, t, n, i);
        if (typeof e == "number") return e = e & 255, typeof Uint8Array.prototype.indexOf == "function" ? i ? Uint8Array.prototype.indexOf.call(r, e, t) : Uint8Array.prototype.lastIndexOf.call(r, e, t) : Hn(r, [e], t, n, i);
        throw new TypeError("val must be string, number or Buffer");
      }
      __name(Yn, "Yn");
      a(Yn, "bidirectionalIndexOf");
      function Hn(r, e, t, n, i) {
        let s = 1, o = r.length, u = e.length;
        if (n !== void 0 && (n = String(n).toLowerCase(), n === "ucs2" || n === "ucs-2" || n === "utf16le" || n === "utf-16le")) {
          if (r.length < 2 || e.length < 2) return -1;
          s = 2, o /= 2, u /= 2, t /= 2;
        }
        function c(f2, y) {
          return s === 1 ? f2[y] : f2.readUInt16BE(y * s);
        }
        __name(c, "c");
        a(c, "read");
        let l;
        if (i) {
          let f2 = -1;
          for (l = t; l < o; l++) if (c(r, l) === c(e, f2 === -1 ? 0 : l - f2)) {
            if (f2 === -1 && (f2 = l), l - f2 + 1 === u) return f2 * s;
          } else f2 !== -1 && (l -= l - f2), f2 = -1;
        } else for (t + u > o && (t = o - u), l = t; l >= 0; l--) {
          let f2 = true;
          for (let y = 0; y < u; y++) if (c(r, l + y) !== c(e, y)) {
            f2 = false;
            break;
          }
          if (f2) return l;
        }
        return -1;
      }
      __name(Hn, "Hn");
      a(Hn, "arrayIndexOf");
      d.prototype.includes = a(function(e, t, n) {
        return this.indexOf(
          e,
          t,
          n
        ) !== -1;
      }, "includes");
      d.prototype.indexOf = a(function(e, t, n) {
        return Yn(this, e, t, n, true);
      }, "indexOf");
      d.prototype.lastIndexOf = a(function(e, t, n) {
        return Yn(this, e, t, n, false);
      }, "lastIndexOf");
      function Ko(r, e, t, n) {
        t = Number(t) || 0;
        let i = r.length - t;
        n ? (n = Number(n), n > i && (n = i)) : n = i;
        let s = e.length;
        n > s / 2 && (n = s / 2);
        let o;
        for (o = 0; o < n; ++o) {
          let u = parseInt(e.substr(o * 2, 2), 16);
          if (Kt(u)) return o;
          r[t + o] = u;
        }
        return o;
      }
      __name(Ko, "Ko");
      a(Ko, "hexWrite");
      function Yo(r, e, t, n) {
        return ht($t(e, r.length - t), r, t, n);
      }
      __name(Yo, "Yo");
      a(Yo, "utf8Write");
      function Zo(r, e, t, n) {
        return ht(ca(e), r, t, n);
      }
      __name(Zo, "Zo");
      a(
        Zo,
        "asciiWrite"
      );
      function Jo(r, e, t, n) {
        return ht(ii(e), r, t, n);
      }
      __name(Jo, "Jo");
      a(Jo, "base64Write");
      function Xo(r, e, t, n) {
        return ht(
          la(e, r.length - t),
          r,
          t,
          n
        );
      }
      __name(Xo, "Xo");
      a(Xo, "ucs2Write");
      d.prototype.write = a(function(e, t, n, i) {
        if (t === void 0) i = "utf8", n = this.length, t = 0;
        else if (n === void 0 && typeof t == "string") i = t, n = this.length, t = 0;
        else if (isFinite(t))
          t = t >>> 0, isFinite(n) ? (n = n >>> 0, i === void 0 && (i = "utf8")) : (i = n, n = void 0);
        else throw new Error("Buffer.write(string, encoding, offset[, length]) is no longer supported");
        let s = this.length - t;
        if ((n === void 0 || n > s) && (n = s), e.length > 0 && (n < 0 || t < 0) || t > this.length) throw new RangeError("Attempt to write outside buffer bounds");
        i || (i = "utf8");
        let o = false;
        for (; ; ) switch (i) {
          case "hex":
            return Ko(this, e, t, n);
          case "utf8":
          case "utf-8":
            return Yo(this, e, t, n);
          case "ascii":
          case "latin1":
          case "binary":
            return Zo(this, e, t, n);
          case "base64":
            return Jo(this, e, t, n);
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return Xo(this, e, t, n);
          default:
            if (o) throw new TypeError("Unknown encoding: " + i);
            i = ("" + i).toLowerCase(), o = true;
        }
      }, "write");
      d.prototype.toJSON = a(function() {
        return { type: "Buffer", data: Array.prototype.slice.call(this._arr || this, 0) };
      }, "toJSON");
      function ea(r, e, t) {
        return e === 0 && t === r.length ? Wt.fromByteArray(r) : Wt.fromByteArray(r.slice(e, t));
      }
      __name(ea, "ea");
      a(ea, "base64Slice");
      function Zn(r, e, t) {
        t = Math.min(r.length, t);
        let n = [], i = e;
        for (; i < t; ) {
          let s = r[i], o = null, u = s > 239 ? 4 : s > 223 ? 3 : s > 191 ? 2 : 1;
          if (i + u <= t) {
            let c, l, f2, y;
            switch (u) {
              case 1:
                s < 128 && (o = s);
                break;
              case 2:
                c = r[i + 1], (c & 192) === 128 && (y = (s & 31) << 6 | c & 63, y > 127 && (o = y));
                break;
              case 3:
                c = r[i + 1], l = r[i + 2], (c & 192) === 128 && (l & 192) === 128 && (y = (s & 15) << 12 | (c & 63) << 6 | l & 63, y > 2047 && (y < 55296 || y > 57343) && (o = y));
                break;
              case 4:
                c = r[i + 1], l = r[i + 2], f2 = r[i + 3], (c & 192) === 128 && (l & 192) === 128 && (f2 & 192) === 128 && (y = (s & 15) << 18 | (c & 63) << 12 | (l & 63) << 6 | f2 & 63, y > 65535 && y < 1114112 && (o = y));
            }
          }
          o === null ? (o = 65533, u = 1) : o > 65535 && (o -= 65536, n.push(o >>> 10 & 1023 | 55296), o = 56320 | o & 1023), n.push(o), i += u;
        }
        return ta(n);
      }
      __name(Zn, "Zn");
      a(Zn, "utf8Slice");
      var $n = 4096;
      function ta(r) {
        let e = r.length;
        if (e <= $n) return String.fromCharCode.apply(String, r);
        let t = "", n = 0;
        for (; n < e; ) t += String.fromCharCode.apply(String, r.slice(n, n += $n));
        return t;
      }
      __name(ta, "ta");
      a(ta, "decodeCodePointsArray");
      function ra(r, e, t) {
        let n = "";
        t = Math.min(r.length, t);
        for (let i = e; i < t; ++i) n += String.fromCharCode(r[i] & 127);
        return n;
      }
      __name(ra, "ra");
      a(ra, "asciiSlice");
      function na(r, e, t) {
        let n = "";
        t = Math.min(r.length, t);
        for (let i = e; i < t; ++i) n += String.fromCharCode(r[i]);
        return n;
      }
      __name(na, "na");
      a(na, "latin1Slice");
      function ia(r, e, t) {
        let n = r.length;
        (!e || e < 0) && (e = 0), (!t || t < 0 || t > n) && (t = n);
        let i = "";
        for (let s = e; s < t; ++s) i += fa[r[s]];
        return i;
      }
      __name(ia, "ia");
      a(ia, "hexSlice");
      function sa(r, e, t) {
        let n = r.slice(e, t), i = "";
        for (let s = 0; s < n.length - 1; s += 2) i += String.fromCharCode(n[s] + n[s + 1] * 256);
        return i;
      }
      __name(sa, "sa");
      a(sa, "utf16leSlice");
      d.prototype.slice = a(function(e, t) {
        let n = this.length;
        e = ~~e, t = t === void 0 ? n : ~~t, e < 0 ? (e += n, e < 0 && (e = 0)) : e > n && (e = n), t < 0 ? (t += n, t < 0 && (t = 0)) : t > n && (t = n), t < e && (t = e);
        let i = this.subarray(e, t);
        return Object.setPrototypeOf(i, d.prototype), i;
      }, "slice");
      function U(r, e, t) {
        if (r % 1 !== 0 || r < 0) throw new RangeError("offset is not uint");
        if (r + e > t) throw new RangeError("Trying to access beyond buffer length");
      }
      __name(U, "U");
      a(U, "checkOffset");
      d.prototype.readUintLE = d.prototype.readUIntLE = a(
        function(e, t, n) {
          e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
          let i = this[e], s = 1, o = 0;
          for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
          return i;
        },
        "readUIntLE"
      );
      d.prototype.readUintBE = d.prototype.readUIntBE = a(function(e, t, n) {
        e = e >>> 0, t = t >>> 0, n || U(
          e,
          t,
          this.length
        );
        let i = this[e + --t], s = 1;
        for (; t > 0 && (s *= 256); ) i += this[e + --t] * s;
        return i;
      }, "readUIntBE");
      d.prototype.readUint8 = d.prototype.readUInt8 = a(
        function(e, t) {
          return e = e >>> 0, t || U(e, 1, this.length), this[e];
        },
        "readUInt8"
      );
      d.prototype.readUint16LE = d.prototype.readUInt16LE = a(function(e, t) {
        return e = e >>> 0, t || U(
          e,
          2,
          this.length
        ), this[e] | this[e + 1] << 8;
      }, "readUInt16LE");
      d.prototype.readUint16BE = d.prototype.readUInt16BE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 2, this.length), this[e] << 8 | this[e + 1];
      }, "readUInt16BE");
      d.prototype.readUint32LE = d.prototype.readUInt32LE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), (this[e] | this[e + 1] << 8 | this[e + 2] << 16) + this[e + 3] * 16777216;
      }, "readUInt32LE");
      d.prototype.readUint32BE = d.prototype.readUInt32BE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), this[e] * 16777216 + (this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3]);
      }, "readUInt32BE");
      d.prototype.readBigUInt64LE = be(a(function(e) {
        e = e >>> 0, Le(e, "offset");
        let t = this[e], n = this[e + 7];
        (t === void 0 || n === void 0) && We(e, this.length - 8);
        let i = t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24, s = this[++e] + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + n * 2 ** 24;
        return BigInt(i) + (BigInt(s) << BigInt(32));
      }, "readBigUInt64LE"));
      d.prototype.readBigUInt64BE = be(a(function(e) {
        e = e >>> 0, Le(e, "offset");
        let t = this[e], n = this[e + 7];
        (t === void 0 || n === void 0) && We(e, this.length - 8);
        let i = t * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e], s = this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n;
        return (BigInt(i) << BigInt(
          32
        )) + BigInt(s);
      }, "readBigUInt64BE"));
      d.prototype.readIntLE = a(function(e, t, n) {
        e = e >>> 0, t = t >>> 0, n || U(
          e,
          t,
          this.length
        );
        let i = this[e], s = 1, o = 0;
        for (; ++o < t && (s *= 256); ) i += this[e + o] * s;
        return s *= 128, i >= s && (i -= Math.pow(2, 8 * t)), i;
      }, "readIntLE");
      d.prototype.readIntBE = a(function(e, t, n) {
        e = e >>> 0, t = t >>> 0, n || U(e, t, this.length);
        let i = t, s = 1, o = this[e + --i];
        for (; i > 0 && (s *= 256); ) o += this[e + --i] * s;
        return s *= 128, o >= s && (o -= Math.pow(2, 8 * t)), o;
      }, "readIntBE");
      d.prototype.readInt8 = a(function(e, t) {
        return e = e >>> 0, t || U(e, 1, this.length), this[e] & 128 ? (255 - this[e] + 1) * -1 : this[e];
      }, "readInt8");
      d.prototype.readInt16LE = a(function(e, t) {
        e = e >>> 0, t || U(
          e,
          2,
          this.length
        );
        let n = this[e] | this[e + 1] << 8;
        return n & 32768 ? n | 4294901760 : n;
      }, "readInt16LE");
      d.prototype.readInt16BE = a(function(e, t) {
        e = e >>> 0, t || U(e, 2, this.length);
        let n = this[e + 1] | this[e] << 8;
        return n & 32768 ? n | 4294901760 : n;
      }, "readInt16BE");
      d.prototype.readInt32LE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), this[e] | this[e + 1] << 8 | this[e + 2] << 16 | this[e + 3] << 24;
      }, "readInt32LE");
      d.prototype.readInt32BE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), this[e] << 24 | this[e + 1] << 16 | this[e + 2] << 8 | this[e + 3];
      }, "readInt32BE");
      d.prototype.readBigInt64LE = be(a(function(e) {
        e = e >>> 0, Le(e, "offset");
        let t = this[e], n = this[e + 7];
        (t === void 0 || n === void 0) && We(e, this.length - 8);
        let i = this[e + 4] + this[e + 5] * 2 ** 8 + this[e + 6] * 2 ** 16 + (n << 24);
        return (BigInt(i) << BigInt(
          32
        )) + BigInt(t + this[++e] * 2 ** 8 + this[++e] * 2 ** 16 + this[++e] * 2 ** 24);
      }, "readBigInt64LE"));
      d.prototype.readBigInt64BE = be(a(function(e) {
        e = e >>> 0, Le(e, "offset");
        let t = this[e], n = this[e + 7];
        (t === void 0 || n === void 0) && We(e, this.length - 8);
        let i = (t << 24) + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + this[++e];
        return (BigInt(i) << BigInt(32)) + BigInt(
          this[++e] * 2 ** 24 + this[++e] * 2 ** 16 + this[++e] * 2 ** 8 + n
        );
      }, "readBigInt64BE"));
      d.prototype.readFloatLE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, true, 23, 4);
      }, "readFloatLE");
      d.prototype.readFloatBE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 4, this.length), Re.read(this, e, false, 23, 4);
      }, "readFloatBE");
      d.prototype.readDoubleLE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 8, this.length), Re.read(this, e, true, 52, 8);
      }, "readDoubleLE");
      d.prototype.readDoubleBE = a(function(e, t) {
        return e = e >>> 0, t || U(e, 8, this.length), Re.read(
          this,
          e,
          false,
          52,
          8
        );
      }, "readDoubleBE");
      function z(r, e, t, n, i, s) {
        if (!d.isBuffer(r)) throw new TypeError('"buffer" argument must be a Buffer instance');
        if (e > i || e < s) throw new RangeError('"value" argument is out of bounds');
        if (t + n > r.length) throw new RangeError("Index out of range");
      }
      __name(z, "z");
      a(z, "checkInt");
      d.prototype.writeUintLE = d.prototype.writeUIntLE = a(function(e, t, n, i) {
        if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
          let u = Math.pow(2, 8 * n) - 1;
          z(
            this,
            e,
            t,
            n,
            u,
            0
          );
        }
        let s = 1, o = 0;
        for (this[t] = e & 255; ++o < n && (s *= 256); ) this[t + o] = e / s & 255;
        return t + n;
      }, "writeUIntLE");
      d.prototype.writeUintBE = d.prototype.writeUIntBE = a(function(e, t, n, i) {
        if (e = +e, t = t >>> 0, n = n >>> 0, !i) {
          let u = Math.pow(2, 8 * n) - 1;
          z(this, e, t, n, u, 0);
        }
        let s = n - 1, o = 1;
        for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) this[t + s] = e / o & 255;
        return t + n;
      }, "writeUIntBE");
      d.prototype.writeUint8 = d.prototype.writeUInt8 = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 1, 255, 0), this[t] = e & 255, t + 1;
      }, "writeUInt8");
      d.prototype.writeUint16LE = d.prototype.writeUInt16LE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 2, 65535, 0), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
      }, "writeUInt16LE");
      d.prototype.writeUint16BE = d.prototype.writeUInt16BE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 2, 65535, 0), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
      }, "writeUInt16BE");
      d.prototype.writeUint32LE = d.prototype.writeUInt32LE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(
          this,
          e,
          t,
          4,
          4294967295,
          0
        ), this[t + 3] = e >>> 24, this[t + 2] = e >>> 16, this[t + 1] = e >>> 8, this[t] = e & 255, t + 4;
      }, "writeUInt32LE");
      d.prototype.writeUint32BE = d.prototype.writeUInt32BE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(
          this,
          e,
          t,
          4,
          4294967295,
          0
        ), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
      }, "writeUInt32BE");
      function Jn(r, e, t, n, i) {
        ni(e, n, i, r, t, 7);
        let s = Number(e & BigInt(4294967295));
        r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s, s = s >> 8, r[t++] = s;
        let o = Number(e >> BigInt(32) & BigInt(4294967295));
        return r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, o = o >> 8, r[t++] = o, t;
      }
      __name(Jn, "Jn");
      a(Jn, "wrtBigUInt64LE");
      function Xn(r, e, t, n, i) {
        ni(e, n, i, r, t, 7);
        let s = Number(e & BigInt(4294967295));
        r[t + 7] = s, s = s >> 8, r[t + 6] = s, s = s >> 8, r[t + 5] = s, s = s >> 8, r[t + 4] = s;
        let o = Number(e >> BigInt(32) & BigInt(4294967295));
        return r[t + 3] = o, o = o >> 8, r[t + 2] = o, o = o >> 8, r[t + 1] = o, o = o >> 8, r[t] = o, t + 8;
      }
      __name(Xn, "Xn");
      a(Xn, "wrtBigUInt64BE");
      d.prototype.writeBigUInt64LE = be(a(function(e, t = 0) {
        return Jn(this, e, t, BigInt(0), BigInt("0xffffffffffffffff"));
      }, "writeBigUInt64LE"));
      d.prototype.writeBigUInt64BE = be(a(function(e, t = 0) {
        return Xn(this, e, t, BigInt(0), BigInt(
          "0xffffffffffffffff"
        ));
      }, "writeBigUInt64BE"));
      d.prototype.writeIntLE = a(function(e, t, n, i) {
        if (e = +e, t = t >>> 0, !i) {
          let c = Math.pow(2, 8 * n - 1);
          z(this, e, t, n, c - 1, -c);
        }
        let s = 0, o = 1, u = 0;
        for (this[t] = e & 255; ++s < n && (o *= 256); )
          e < 0 && u === 0 && this[t + s - 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
        return t + n;
      }, "writeIntLE");
      d.prototype.writeIntBE = a(function(e, t, n, i) {
        if (e = +e, t = t >>> 0, !i) {
          let c = Math.pow(2, 8 * n - 1);
          z(this, e, t, n, c - 1, -c);
        }
        let s = n - 1, o = 1, u = 0;
        for (this[t + s] = e & 255; --s >= 0 && (o *= 256); ) e < 0 && u === 0 && this[t + s + 1] !== 0 && (u = 1), this[t + s] = (e / o >> 0) - u & 255;
        return t + n;
      }, "writeIntBE");
      d.prototype.writeInt8 = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 1, 127, -128), e < 0 && (e = 255 + e + 1), this[t] = e & 255, t + 1;
      }, "writeInt8");
      d.prototype.writeInt16LE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 2, 32767, -32768), this[t] = e & 255, this[t + 1] = e >>> 8, t + 2;
      }, "writeInt16LE");
      d.prototype.writeInt16BE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(this, e, t, 2, 32767, -32768), this[t] = e >>> 8, this[t + 1] = e & 255, t + 2;
      }, "writeInt16BE");
      d.prototype.writeInt32LE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(
          this,
          e,
          t,
          4,
          2147483647,
          -2147483648
        ), this[t] = e & 255, this[t + 1] = e >>> 8, this[t + 2] = e >>> 16, this[t + 3] = e >>> 24, t + 4;
      }, "writeInt32LE");
      d.prototype.writeInt32BE = a(function(e, t, n) {
        return e = +e, t = t >>> 0, n || z(
          this,
          e,
          t,
          4,
          2147483647,
          -2147483648
        ), e < 0 && (e = 4294967295 + e + 1), this[t] = e >>> 24, this[t + 1] = e >>> 16, this[t + 2] = e >>> 8, this[t + 3] = e & 255, t + 4;
      }, "writeInt32BE");
      d.prototype.writeBigInt64LE = be(a(function(e, t = 0) {
        return Jn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
      }, "writeBigInt64LE"));
      d.prototype.writeBigInt64BE = be(
        a(function(e, t = 0) {
          return Xn(this, e, t, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
        }, "writeBigInt64BE")
      );
      function ei(r, e, t, n, i, s) {
        if (t + n > r.length) throw new RangeError("Index out of range");
        if (t < 0) throw new RangeError("Index out of range");
      }
      __name(ei, "ei");
      a(ei, "checkIEEE754");
      function ti(r, e, t, n, i) {
        return e = +e, t = t >>> 0, i || ei(r, e, t, 4, 34028234663852886e22, -34028234663852886e22), Re.write(r, e, t, n, 23, 4), t + 4;
      }
      __name(ti, "ti");
      a(
        ti,
        "writeFloat"
      );
      d.prototype.writeFloatLE = a(function(e, t, n) {
        return ti(this, e, t, true, n);
      }, "writeFloatLE");
      d.prototype.writeFloatBE = a(function(e, t, n) {
        return ti(this, e, t, false, n);
      }, "writeFloatBE");
      function ri(r, e, t, n, i) {
        return e = +e, t = t >>> 0, i || ei(r, e, t, 8, 17976931348623157e292, -17976931348623157e292), Re.write(
          r,
          e,
          t,
          n,
          52,
          8
        ), t + 8;
      }
      __name(ri, "ri");
      a(ri, "writeDouble");
      d.prototype.writeDoubleLE = a(function(e, t, n) {
        return ri(this, e, t, true, n);
      }, "writeDoubleLE");
      d.prototype.writeDoubleBE = a(function(e, t, n) {
        return ri(this, e, t, false, n);
      }, "writeDoubleBE");
      d.prototype.copy = a(function(e, t, n, i) {
        if (!d.isBuffer(e)) throw new TypeError("argument should be a Buffer");
        if (n || (n = 0), !i && i !== 0 && (i = this.length), t >= e.length && (t = e.length), t || (t = 0), i > 0 && i < n && (i = n), i === n || e.length === 0 || this.length === 0) return 0;
        if (t < 0) throw new RangeError("targetStart out of bounds");
        if (n < 0 || n >= this.length) throw new RangeError("Index out of range");
        if (i < 0) throw new RangeError("sourceEnd out of bounds");
        i > this.length && (i = this.length), e.length - t < i - n && (i = e.length - t + n);
        let s = i - n;
        return this === e && typeof Uint8Array.prototype.copyWithin == "function" ? this.copyWithin(t, n, i) : Uint8Array.prototype.set.call(e, this.subarray(n, i), t), s;
      }, "copy");
      d.prototype.fill = a(function(e, t, n, i) {
        if (typeof e == "string") {
          if (typeof t == "string" ? (i = t, t = 0, n = this.length) : typeof n == "string" && (i = n, n = this.length), i !== void 0 && typeof i != "string") throw new TypeError("encoding must be a string");
          if (typeof i == "string" && !d.isEncoding(i)) throw new TypeError(
            "Unknown encoding: " + i
          );
          if (e.length === 1) {
            let o = e.charCodeAt(0);
            (i === "utf8" && o < 128 || i === "latin1") && (e = o);
          }
        } else typeof e == "number" ? e = e & 255 : typeof e == "boolean" && (e = Number(e));
        if (t < 0 || this.length < t || this.length < n) throw new RangeError("Out of range index");
        if (n <= t) return this;
        t = t >>> 0, n = n === void 0 ? this.length : n >>> 0, e || (e = 0);
        let s;
        if (typeof e == "number") for (s = t; s < n; ++s) this[s] = e;
        else {
          let o = d.isBuffer(e) ? e : d.from(
            e,
            i
          ), u = o.length;
          if (u === 0) throw new TypeError('The value "' + e + '" is invalid for argument "value"');
          for (s = 0; s < n - t; ++s) this[s + t] = o[s % u];
        }
        return this;
      }, "fill");
      var Pe = {};
      function zt(r, e, t) {
        var n;
        Pe[r] = (n = class extends t {
          static {
            __name(this, "n");
          }
          constructor() {
            super(), Object.defineProperty(this, "message", { value: e.apply(this, arguments), writable: true, configurable: true }), this.name = `${this.name} [${r}]`, this.stack, delete this.name;
          }
          get code() {
            return r;
          }
          set code(s) {
            Object.defineProperty(
              this,
              "code",
              { configurable: true, enumerable: true, value: s, writable: true }
            );
          }
          toString() {
            return `${this.name} [${r}]: ${this.message}`;
          }
        }, a(n, "NodeError"), n);
      }
      __name(zt, "zt");
      a(zt, "E");
      zt("ERR_BUFFER_OUT_OF_BOUNDS", function(r) {
        return r ? `${r} is outside of buffer bounds` : "Attempt to access memory outside buffer bounds";
      }, RangeError);
      zt(
        "ERR_INVALID_ARG_TYPE",
        function(r, e) {
          return `The "${r}" argument must be of type number. Received type ${typeof e}`;
        },
        TypeError
      );
      zt("ERR_OUT_OF_RANGE", function(r, e, t) {
        let n = `The value of "${r}" is out of range.`, i = t;
        return Number.isInteger(t) && Math.abs(t) > 2 ** 32 ? i = Gn(String(t)) : typeof t == "bigint" && (i = String(
          t
        ), (t > BigInt(2) ** BigInt(32) || t < -(BigInt(2) ** BigInt(32))) && (i = Gn(i)), i += "n"), n += ` It must be ${e}. Received ${i}`, n;
      }, RangeError);
      function Gn(r) {
        let e = "", t = r.length, n = r[0] === "-" ? 1 : 0;
        for (; t >= n + 4; t -= 3) e = `_${r.slice(t - 3, t)}${e}`;
        return `${r.slice(0, t)}${e}`;
      }
      __name(Gn, "Gn");
      a(Gn, "addNumericalSeparator");
      function oa(r, e, t) {
        Le(e, "offset"), (r[e] === void 0 || r[e + t] === void 0) && We(e, r.length - (t + 1));
      }
      __name(oa, "oa");
      a(oa, "checkBounds");
      function ni(r, e, t, n, i, s) {
        if (r > t || r < e) {
          let o = typeof e == "bigint" ? "n" : "", u;
          throw s > 3 ? e === 0 || e === BigInt(0) ? u = `>= 0${o} and < 2${o} ** ${(s + 1) * 8}${o}` : u = `>= -(2${o} ** ${(s + 1) * 8 - 1}${o}) and < 2 ** ${(s + 1) * 8 - 1}${o}` : u = `>= ${e}${o} and <= ${t}${o}`, new Pe.ERR_OUT_OF_RANGE("value", u, r);
        }
        oa(n, i, s);
      }
      __name(ni, "ni");
      a(ni, "checkIntBI");
      function Le(r, e) {
        if (typeof r != "number") throw new Pe.ERR_INVALID_ARG_TYPE(e, "number", r);
      }
      __name(Le, "Le");
      a(Le, "validateNumber");
      function We(r, e, t) {
        throw Math.floor(r) !== r ? (Le(r, t), new Pe.ERR_OUT_OF_RANGE(t || "offset", "an integer", r)) : e < 0 ? new Pe.ERR_BUFFER_OUT_OF_BOUNDS() : new Pe.ERR_OUT_OF_RANGE(t || "offset", `>= ${t ? 1 : 0} and <= ${e}`, r);
      }
      __name(We, "We");
      a(We, "boundsError");
      var aa = /[^+/0-9A-Za-z-_]/g;
      function ua(r) {
        if (r = r.split("=")[0], r = r.trim().replace(aa, ""), r.length < 2) return "";
        for (; r.length % 4 !== 0; ) r = r + "=";
        return r;
      }
      __name(ua, "ua");
      a(ua, "base64clean");
      function $t(r, e) {
        e = e || 1 / 0;
        let t, n = r.length, i = null, s = [];
        for (let o = 0; o < n; ++o) {
          if (t = r.charCodeAt(o), t > 55295 && t < 57344) {
            if (!i) {
              if (t > 56319) {
                (e -= 3) > -1 && s.push(239, 191, 189);
                continue;
              } else if (o + 1 === n) {
                (e -= 3) > -1 && s.push(239, 191, 189);
                continue;
              }
              i = t;
              continue;
            }
            if (t < 56320) {
              (e -= 3) > -1 && s.push(239, 191, 189), i = t;
              continue;
            }
            t = (i - 55296 << 10 | t - 56320) + 65536;
          } else i && (e -= 3) > -1 && s.push(239, 191, 189);
          if (i = null, t < 128) {
            if ((e -= 1) < 0) break;
            s.push(t);
          } else if (t < 2048) {
            if ((e -= 2) < 0) break;
            s.push(t >> 6 | 192, t & 63 | 128);
          } else if (t < 65536) {
            if ((e -= 3) < 0) break;
            s.push(t >> 12 | 224, t >> 6 & 63 | 128, t & 63 | 128);
          } else if (t < 1114112) {
            if ((e -= 4) < 0) break;
            s.push(t >> 18 | 240, t >> 12 & 63 | 128, t >> 6 & 63 | 128, t & 63 | 128);
          } else throw new Error("Invalid code point");
        }
        return s;
      }
      __name($t, "$t");
      a($t, "utf8ToBytes");
      function ca(r) {
        let e = [];
        for (let t = 0; t < r.length; ++t) e.push(r.charCodeAt(t) & 255);
        return e;
      }
      __name(ca, "ca");
      a(
        ca,
        "asciiToBytes"
      );
      function la(r, e) {
        let t, n, i, s = [];
        for (let o = 0; o < r.length && !((e -= 2) < 0); ++o) t = r.charCodeAt(
          o
        ), n = t >> 8, i = t % 256, s.push(i), s.push(n);
        return s;
      }
      __name(la, "la");
      a(la, "utf16leToBytes");
      function ii(r) {
        return Wt.toByteArray(
          ua(r)
        );
      }
      __name(ii, "ii");
      a(ii, "base64ToBytes");
      function ht(r, e, t, n) {
        let i;
        for (i = 0; i < n && !(i + t >= e.length || i >= r.length); ++i)
          e[i + t] = r[i];
        return i;
      }
      __name(ht, "ht");
      a(ht, "blitBuffer");
      function fe(r, e) {
        return r instanceof e || r != null && r.constructor != null && r.constructor.name != null && r.constructor.name === e.name;
      }
      __name(fe, "fe");
      a(fe, "isInstance");
      function Kt(r) {
        return r !== r;
      }
      __name(Kt, "Kt");
      a(Kt, "numberIsNaN");
      var fa = (function() {
        let r = "0123456789abcdef", e = new Array(256);
        for (let t = 0; t < 16; ++t) {
          let n = t * 16;
          for (let i = 0; i < 16; ++i) e[n + i] = r[t] + r[i];
        }
        return e;
      })();
      function be(r) {
        return typeof BigInt > "u" ? ha : r;
      }
      __name(be, "be");
      a(be, "defineBigIntMethod");
      function ha() {
        throw new Error("BigInt not supported");
      }
      __name(ha, "ha");
      a(ha, "BufferBigIntNotDefined");
    });
    h = V(() => {
      "use strict";
      b = globalThis, x = globalThis.setImmediate ?? ((r) => setTimeout(r, 0)), v = globalThis.clearImmediate ?? ((r) => clearTimeout(r)), p = typeof globalThis.Buffer == "function" && typeof globalThis.Buffer.allocUnsafe == "function" ? globalThis.Buffer : si().Buffer, m = globalThis.process ?? {};
      m.env ?? (m.env = {});
      try {
        m.nextTick(() => {
        });
      } catch {
        let e = Promise.resolve();
        m.nextTick = e.then.bind(e);
      }
    });
    ve = T((Ef, Xt) => {
      "use strict";
      h();
      var Fe = typeof Reflect == "object" ? Reflect : null, yi = Fe && typeof Fe.apply == "function" ? Fe.apply : a(function(e, t, n) {
        return Function.prototype.apply.call(e, t, n);
      }, "ReflectApply"), bt;
      Fe && typeof Fe.ownKeys == "function" ? bt = Fe.ownKeys : Object.getOwnPropertySymbols ? bt = a(function(e) {
        return Object.getOwnPropertyNames(e).concat(Object.getOwnPropertySymbols(e));
      }, "ReflectOwnKeys") : bt = a(function(e) {
        return Object.getOwnPropertyNames(e);
      }, "ReflectOwnKeys");
      function Ia(r) {
        console && console.warn && console.warn(r);
      }
      __name(Ia, "Ia");
      a(
        Ia,
        "ProcessEmitWarning"
      );
      var gi = Number.isNaN || a(function(e) {
        return e !== e;
      }, "NumberIsNaN");
      function P() {
        P.init.call(this);
      }
      __name(P, "P");
      a(P, "EventEmitter");
      Xt.exports = P;
      Xt.exports.once = Ba;
      P.EventEmitter = P;
      P.prototype._events = void 0;
      P.prototype._eventsCount = 0;
      P.prototype._maxListeners = void 0;
      var mi = 10;
      function xt(r) {
        if (typeof r != "function") throw new TypeError('The "listener" argument must be of type Function. Received type ' + typeof r);
      }
      __name(xt, "xt");
      a(xt, "checkListener");
      Object.defineProperty(P, "defaultMaxListeners", { enumerable: true, get: a(function() {
        return mi;
      }, "get"), set: a(
        function(r) {
          if (typeof r != "number" || r < 0 || gi(r)) throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received ' + r + ".");
          mi = r;
        },
        "set"
      ) });
      P.init = function() {
        (this._events === void 0 || this._events === Object.getPrototypeOf(this)._events) && (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0), this._maxListeners = this._maxListeners || void 0;
      };
      P.prototype.setMaxListeners = a(function(e) {
        if (typeof e != "number" || e < 0 || gi(e)) throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received ' + e + ".");
        return this._maxListeners = e, this;
      }, "setMaxListeners");
      function wi(r) {
        return r._maxListeners === void 0 ? P.defaultMaxListeners : r._maxListeners;
      }
      __name(wi, "wi");
      a(wi, "_getMaxListeners");
      P.prototype.getMaxListeners = a(function() {
        return wi(this);
      }, "getMaxListeners");
      P.prototype.emit = a(function(e) {
        for (var t = [], n = 1; n < arguments.length; n++) t.push(arguments[n]);
        var i = e === "error", s = this._events;
        if (s !== void 0) i = i && s.error === void 0;
        else if (!i) return false;
        if (i) {
          var o;
          if (t.length > 0 && (o = t[0]), o instanceof Error) throw o;
          var u = new Error("Unhandled error." + (o ? " (" + o.message + ")" : ""));
          throw u.context = o, u;
        }
        var c = s[e];
        if (c === void 0) return false;
        if (typeof c == "function") yi(c, this, t);
        else for (var l = c.length, f2 = Ei(c, l), n = 0; n < l; ++n) yi(f2[n], this, t);
        return true;
      }, "emit");
      function bi(r, e, t, n) {
        var i, s, o;
        if (xt(
          t
        ), s = r._events, s === void 0 ? (s = r._events = /* @__PURE__ */ Object.create(null), r._eventsCount = 0) : (s.newListener !== void 0 && (r.emit("newListener", e, t.listener ? t.listener : t), s = r._events), o = s[e]), o === void 0) o = s[e] = t, ++r._eventsCount;
        else if (typeof o == "function" ? o = s[e] = n ? [t, o] : [o, t] : n ? o.unshift(t) : o.push(t), i = wi(r), i > 0 && o.length > i && !o.warned) {
          o.warned = true;
          var u = new Error("Possible EventEmitter memory leak detected. " + o.length + " " + String(e) + " listeners added. Use emitter.setMaxListeners() to increase limit");
          u.name = "MaxListenersExceededWarning", u.emitter = r, u.type = e, u.count = o.length, Ia(u);
        }
        return r;
      }
      __name(bi, "bi");
      a(bi, "_addListener");
      P.prototype.addListener = a(function(e, t) {
        return bi(this, e, t, false);
      }, "addListener");
      P.prototype.on = P.prototype.addListener;
      P.prototype.prependListener = a(function(e, t) {
        return bi(this, e, t, true);
      }, "prependListener");
      function Pa() {
        if (!this.fired) return this.target.removeListener(this.type, this.wrapFn), this.fired = true, arguments.length === 0 ? this.listener.call(this.target) : this.listener.apply(this.target, arguments);
      }
      __name(Pa, "Pa");
      a(Pa, "onceWrapper");
      function xi(r, e, t) {
        var n = {
          fired: false,
          wrapFn: void 0,
          target: r,
          type: e,
          listener: t
        }, i = Pa.bind(n);
        return i.listener = t, n.wrapFn = i, i;
      }
      __name(xi, "xi");
      a(xi, "_onceWrap");
      P.prototype.once = a(function(e, t) {
        return xt(t), this.on(e, xi(this, e, t)), this;
      }, "once");
      P.prototype.prependOnceListener = a(function(e, t) {
        return xt(t), this.prependListener(e, xi(this, e, t)), this;
      }, "prependOnceListener");
      P.prototype.removeListener = a(function(e, t) {
        var n, i, s, o, u;
        if (xt(t), i = this._events, i === void 0) return this;
        if (n = i[e], n === void 0) return this;
        if (n === t || n.listener === t) --this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : (delete i[e], i.removeListener && this.emit("removeListener", e, n.listener || t));
        else if (typeof n != "function") {
          for (s = -1, o = n.length - 1; o >= 0; o--) if (n[o] === t || n[o].listener === t) {
            u = n[o].listener, s = o;
            break;
          }
          if (s < 0) return this;
          s === 0 ? n.shift() : Ra(n, s), n.length === 1 && (i[e] = n[0]), i.removeListener !== void 0 && this.emit("removeListener", e, u || t);
        }
        return this;
      }, "removeListener");
      P.prototype.off = P.prototype.removeListener;
      P.prototype.removeAllListeners = a(function(e) {
        var t, n, i;
        if (n = this._events, n === void 0) return this;
        if (n.removeListener === void 0) return arguments.length === 0 ? (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0) : n[e] !== void 0 && (--this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : delete n[e]), this;
        if (arguments.length === 0) {
          var s = Object.keys(n), o;
          for (i = 0; i < s.length; ++i) o = s[i], o !== "removeListener" && this.removeAllListeners(
            o
          );
          return this.removeAllListeners("removeListener"), this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0, this;
        }
        if (t = n[e], typeof t == "function") this.removeListener(e, t);
        else if (t !== void 0) for (i = t.length - 1; i >= 0; i--) this.removeListener(e, t[i]);
        return this;
      }, "removeAllListeners");
      function vi(r, e, t) {
        var n = r._events;
        if (n === void 0) return [];
        var i = n[e];
        return i === void 0 ? [] : typeof i == "function" ? t ? [i.listener || i] : [i] : t ? La(i) : Ei(i, i.length);
      }
      __name(vi, "vi");
      a(vi, "_listeners");
      P.prototype.listeners = a(function(e) {
        return vi(this, e, true);
      }, "listeners");
      P.prototype.rawListeners = a(function(e) {
        return vi(this, e, false);
      }, "rawListeners");
      P.listenerCount = function(r, e) {
        return typeof r.listenerCount == "function" ? r.listenerCount(e) : Si.call(r, e);
      };
      P.prototype.listenerCount = Si;
      function Si(r) {
        var e = this._events;
        if (e !== void 0) {
          var t = e[r];
          if (typeof t == "function")
            return 1;
          if (t !== void 0) return t.length;
        }
        return 0;
      }
      __name(Si, "Si");
      a(Si, "listenerCount");
      P.prototype.eventNames = a(function() {
        return this._eventsCount > 0 ? bt(this._events) : [];
      }, "eventNames");
      function Ei(r, e) {
        for (var t = new Array(e), n = 0; n < e; ++n) t[n] = r[n];
        return t;
      }
      __name(Ei, "Ei");
      a(Ei, "arrayClone");
      function Ra(r, e) {
        for (; e + 1 < r.length; e++) r[e] = r[e + 1];
        r.pop();
      }
      __name(Ra, "Ra");
      a(Ra, "spliceOne");
      function La(r) {
        for (var e = new Array(r.length), t = 0; t < e.length; ++t) e[t] = r[t].listener || r[t];
        return e;
      }
      __name(La, "La");
      a(La, "unwrapListeners");
      function Ba(r, e) {
        return new Promise(function(t, n) {
          function i(o) {
            r.removeListener(e, s), n(o);
          }
          __name(i, "i");
          a(i, "errorListener");
          function s() {
            typeof r.removeListener == "function" && r.removeListener("error", i), t([].slice.call(arguments));
          }
          __name(s, "s");
          a(s, "resolver"), Ai(r, e, s, { once: true }), e !== "error" && Fa(r, i, { once: true });
        });
      }
      __name(Ba, "Ba");
      a(Ba, "once");
      function Fa(r, e, t) {
        typeof r.on == "function" && Ai(r, "error", e, t);
      }
      __name(Fa, "Fa");
      a(
        Fa,
        "addErrorHandlerIfEventEmitter"
      );
      function Ai(r, e, t, n) {
        if (typeof r.on == "function") n.once ? r.once(e, t) : r.on(e, t);
        else if (typeof r.addEventListener == "function") r.addEventListener(e, a(/* @__PURE__ */ __name(function i(s) {
          n.once && r.removeEventListener(e, i), t(s);
        }, "i"), "wrapListener"));
        else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type ' + typeof r);
      }
      __name(Ai, "Ai");
      a(Ai, "eventTargetAgnosticAddListener");
    });
    Ti = {};
    se(Ti, { Socket: /* @__PURE__ */ __name(() => pe, "Socket"), isIP: /* @__PURE__ */ __name(() => Ma, "isIP") });
    __name(Ma, "Ma");
    Ge = V(() => {
      "use strict";
      h();
      _i = we(ve(), 1);
      a(Ma, "isIP");
      Ci = /^[^.]+\./, A = class A2 extends _i.EventEmitter {
        static {
          __name(this, "A");
        }
        constructor() {
          super(...arguments);
          E(this, "opts", {});
          E(this, "connecting", false);
          E(this, "pending", true);
          E(
            this,
            "writable",
            true
          );
          E(this, "encrypted", false);
          E(this, "authorized", false);
          E(this, "destroyed", false);
          E(this, "ws", null);
          E(this, "writeBuffer");
          E(this, "tlsState", 0);
          E(this, "tlsRead");
          E(this, "tlsWrite");
        }
        static get poolQueryViaFetch() {
          return A2.opts.poolQueryViaFetch ?? A2.defaults.poolQueryViaFetch;
        }
        static set poolQueryViaFetch(t) {
          A2.opts.poolQueryViaFetch = t;
        }
        static get fetchEndpoint() {
          return A2.opts.fetchEndpoint ?? A2.defaults.fetchEndpoint;
        }
        static set fetchEndpoint(t) {
          A2.opts.fetchEndpoint = t;
        }
        static get fetchConnectionCache() {
          return true;
        }
        static set fetchConnectionCache(t) {
          console.warn("The `fetchConnectionCache` option is deprecated (now always `true`)");
        }
        static get fetchFunction() {
          return A2.opts.fetchFunction ?? A2.defaults.fetchFunction;
        }
        static set fetchFunction(t) {
          A2.opts.fetchFunction = t;
        }
        static get webSocketConstructor() {
          return A2.opts.webSocketConstructor ?? A2.defaults.webSocketConstructor;
        }
        static set webSocketConstructor(t) {
          A2.opts.webSocketConstructor = t;
        }
        get webSocketConstructor() {
          return this.opts.webSocketConstructor ?? A2.webSocketConstructor;
        }
        set webSocketConstructor(t) {
          this.opts.webSocketConstructor = t;
        }
        static get wsProxy() {
          return A2.opts.wsProxy ?? A2.defaults.wsProxy;
        }
        static set wsProxy(t) {
          A2.opts.wsProxy = t;
        }
        get wsProxy() {
          return this.opts.wsProxy ?? A2.wsProxy;
        }
        set wsProxy(t) {
          this.opts.wsProxy = t;
        }
        static get coalesceWrites() {
          return A2.opts.coalesceWrites ?? A2.defaults.coalesceWrites;
        }
        static set coalesceWrites(t) {
          A2.opts.coalesceWrites = t;
        }
        get coalesceWrites() {
          return this.opts.coalesceWrites ?? A2.coalesceWrites;
        }
        set coalesceWrites(t) {
          this.opts.coalesceWrites = t;
        }
        static get useSecureWebSocket() {
          return A2.opts.useSecureWebSocket ?? A2.defaults.useSecureWebSocket;
        }
        static set useSecureWebSocket(t) {
          A2.opts.useSecureWebSocket = t;
        }
        get useSecureWebSocket() {
          return this.opts.useSecureWebSocket ?? A2.useSecureWebSocket;
        }
        set useSecureWebSocket(t) {
          this.opts.useSecureWebSocket = t;
        }
        static get forceDisablePgSSL() {
          return A2.opts.forceDisablePgSSL ?? A2.defaults.forceDisablePgSSL;
        }
        static set forceDisablePgSSL(t) {
          A2.opts.forceDisablePgSSL = t;
        }
        get forceDisablePgSSL() {
          return this.opts.forceDisablePgSSL ?? A2.forceDisablePgSSL;
        }
        set forceDisablePgSSL(t) {
          this.opts.forceDisablePgSSL = t;
        }
        static get disableSNI() {
          return A2.opts.disableSNI ?? A2.defaults.disableSNI;
        }
        static set disableSNI(t) {
          A2.opts.disableSNI = t;
        }
        get disableSNI() {
          return this.opts.disableSNI ?? A2.disableSNI;
        }
        set disableSNI(t) {
          this.opts.disableSNI = t;
        }
        static get disableWarningInBrowsers() {
          return A2.opts.disableWarningInBrowsers ?? A2.defaults.disableWarningInBrowsers;
        }
        static set disableWarningInBrowsers(t) {
          A2.opts.disableWarningInBrowsers = t;
        }
        get disableWarningInBrowsers() {
          return this.opts.disableWarningInBrowsers ?? A2.disableWarningInBrowsers;
        }
        set disableWarningInBrowsers(t) {
          this.opts.disableWarningInBrowsers = t;
        }
        static get pipelineConnect() {
          return A2.opts.pipelineConnect ?? A2.defaults.pipelineConnect;
        }
        static set pipelineConnect(t) {
          A2.opts.pipelineConnect = t;
        }
        get pipelineConnect() {
          return this.opts.pipelineConnect ?? A2.pipelineConnect;
        }
        set pipelineConnect(t) {
          this.opts.pipelineConnect = t;
        }
        static get subtls() {
          return A2.opts.subtls ?? A2.defaults.subtls;
        }
        static set subtls(t) {
          A2.opts.subtls = t;
        }
        get subtls() {
          return this.opts.subtls ?? A2.subtls;
        }
        set subtls(t) {
          this.opts.subtls = t;
        }
        static get pipelineTLS() {
          return A2.opts.pipelineTLS ?? A2.defaults.pipelineTLS;
        }
        static set pipelineTLS(t) {
          A2.opts.pipelineTLS = t;
        }
        get pipelineTLS() {
          return this.opts.pipelineTLS ?? A2.pipelineTLS;
        }
        set pipelineTLS(t) {
          this.opts.pipelineTLS = t;
        }
        static get rootCerts() {
          return A2.opts.rootCerts ?? A2.defaults.rootCerts;
        }
        static set rootCerts(t) {
          A2.opts.rootCerts = t;
        }
        get rootCerts() {
          return this.opts.rootCerts ?? A2.rootCerts;
        }
        set rootCerts(t) {
          this.opts.rootCerts = t;
        }
        wsProxyAddrForHost(t, n) {
          let i = this.wsProxy;
          if (i === void 0) throw new Error("No WebSocket proxy is configured. Please see https://github.com/neondatabase/serverless/blob/main/CONFIG.md#wsproxy-string--host-string-port-number--string--string");
          return typeof i == "function" ? i(t, n) : `${i}?address=${t}:${n}`;
        }
        setNoDelay() {
          return this;
        }
        setKeepAlive() {
          return this;
        }
        ref() {
          return this;
        }
        unref() {
          return this;
        }
        connect(t, n, i) {
          this.connecting = true, i && this.once("connect", i);
          let s = a(() => {
            this.connecting = false, this.pending = false, this.emit("connect"), this.emit("ready");
          }, "handleWebSocketOpen"), o = a((c, l = false) => {
            c.binaryType = "arraybuffer", c.addEventListener("error", (f2) => {
              this.emit("error", f2), this.emit("close");
            }), c.addEventListener("message", (f2) => {
              if (this.tlsState === 0) {
                let y = p.from(f2.data);
                this.emit("data", y);
              }
            }), c.addEventListener("close", () => {
              this.destroyed = true, this.emit("close");
            }), l ? s() : c.addEventListener("open", s);
          }, "configureWebSocket"), u;
          try {
            u = this.wsProxyAddrForHost(n, typeof t == "string" ? parseInt(t, 10) : t);
          } catch (c) {
            this.emit("error", c), this.emit("close");
            return;
          }
          try {
            let l = (this.useSecureWebSocket ? "wss:" : "ws:") + "//" + u;
            if (this.webSocketConstructor !== void 0) this.ws = new this.webSocketConstructor(l), o(this.ws);
            else try {
              this.ws = new WebSocket(l), o(this.ws);
            } catch {
              this.ws = new __unstable_WebSocket(l), o(
                this.ws
              );
            }
          } catch (c) {
            let f2 = (this.useSecureWebSocket ? "https:" : "http:") + "//" + u;
            fetch(f2, { headers: { Upgrade: "websocket" } }).then((y) => {
              if (this.ws = y.webSocket, this.ws == null) throw c;
              this.ws.accept(), o(this.ws, true);
            }).catch((y) => {
              this.emit("error", new Error(`All attempts to open a WebSocket to connect to the database failed. Please refer to https://github.com/neondatabase/serverless/blob/main/CONFIG.md#websocketconstructor-typeof-websocket--undefined. Details: ${y}`)), this.emit("close");
            });
          }
        }
        async startTls(t) {
          if (this.subtls === void 0) throw new Error("For Postgres SSL connections, you must set `neonConfig.subtls` to the subtls library. See https://github.com/neondatabase/serverless/blob/main/CONFIG.md for more information.");
          this.tlsState = 1;
          let n = await this.subtls.TrustedCert.databaseFromPEM(this.rootCerts), i = new this.subtls.WebSocketReadQueue(this.ws), s = i.read.bind(i), o = this.rawWrite.bind(this), { read: u, write: c } = await this.subtls.startTls(t, n, s, o, { useSNI: !this.disableSNI, expectPreData: this.pipelineTLS ? new Uint8Array([83]) : void 0 });
          this.tlsRead = u, this.tlsWrite = c, this.tlsState = 2, this.encrypted = true, this.authorized = true, this.emit(
            "secureConnection",
            this
          ), this.tlsReadLoop().catch((l) => {
            this.destroyed || (this.destroyed = true, this.emit("error", l), this.ws?.close());
          });
        }
        async tlsReadLoop() {
          for (; ; ) {
            let t = await this.tlsRead();
            if (t === void 0) break;
            {
              let n = p.from(t);
              this.emit("data", n);
            }
          }
        }
        rawWrite(t) {
          if (!this.coalesceWrites) {
            this.ws && this.ws.send(t);
            return;
          }
          if (this.writeBuffer === void 0) this.writeBuffer = t, setTimeout(() => {
            this.ws && this.ws.send(this.writeBuffer), this.writeBuffer = void 0;
          }, 0);
          else {
            let n = new Uint8Array(this.writeBuffer.length + t.length);
            n.set(this.writeBuffer), n.set(t, this.writeBuffer.length), this.writeBuffer = n;
          }
        }
        write(t, n = "utf8", i = (s) => {
        }) {
          return t.length === 0 ? (i(), true) : (typeof t == "string" && (t = p.from(t, n)), this.tlsState === 0 ? (this.rawWrite(t), i()) : this.tlsState === 1 ? this.once("secureConnection", () => {
            this.write(t, n, i);
          }) : (this.tlsWrite(t), i()), true);
        }
        end(t = p.alloc(0), n = "utf8", i = () => {
        }) {
          return this.write(t, n, () => {
            this.ws?.close(), i();
          }), this;
        }
        destroy() {
          return this.destroyed = true, this.end();
        }
      };
      a(A, "Socket"), E(A, "defaults", {
        poolQueryViaFetch: false,
        fetchEndpoint: a((t, n, i) => {
          let s;
          return i?.jwtAuth ? s = t.replace(Ci, "apiauth.") : s = t.replace(Ci, "api."), "https://" + s + "/sql";
        }, "fetchEndpoint"),
        fetchConnectionCache: true,
        fetchFunction: void 0,
        webSocketConstructor: void 0,
        wsProxy: a((t) => t + "/v2", "wsProxy"),
        useSecureWebSocket: true,
        forceDisablePgSSL: true,
        coalesceWrites: true,
        pipelineConnect: "password",
        subtls: void 0,
        rootCerts: "",
        pipelineTLS: false,
        disableSNI: false,
        disableWarningInBrowsers: false
      }), E(A, "opts", {});
      pe = A;
    });
    tr = T((Ii) => {
      "use strict";
      h();
      Ii.parse = function(r, e) {
        return new er(r, e).parse();
      };
      var St = class St2 {
        static {
          __name(this, "St");
        }
        constructor(e, t) {
          this.source = e, this.transform = t || ka, this.position = 0, this.entries = [], this.recorded = [], this.dimension = 0;
        }
        isEof() {
          return this.position >= this.source.length;
        }
        nextCharacter() {
          var e = this.source[this.position++];
          return e === "\\" ? { value: this.source[this.position++], escaped: true } : { value: e, escaped: false };
        }
        record(e) {
          this.recorded.push(
            e
          );
        }
        newEntry(e) {
          var t;
          (this.recorded.length > 0 || e) && (t = this.recorded.join(""), t === "NULL" && !e && (t = null), t !== null && (t = this.transform(t)), this.entries.push(t), this.recorded = []);
        }
        consumeDimensions() {
          if (this.source[0] === "[") for (; !this.isEof(); ) {
            var e = this.nextCharacter();
            if (e.value === "=") break;
          }
        }
        parse(e) {
          var t, n, i;
          for (this.consumeDimensions(); !this.isEof(); ) if (t = this.nextCharacter(), t.value === "{" && !i) this.dimension++, this.dimension > 1 && (n = new St2(this.source.substr(this.position - 1), this.transform), this.entries.push(n.parse(
            true
          )), this.position += n.position - 2);
          else if (t.value === "}" && !i) {
            if (this.dimension--, !this.dimension && (this.newEntry(), e)) return this.entries;
          } else t.value === '"' && !t.escaped ? (i && this.newEntry(true), i = !i) : t.value === "," && !i ? this.newEntry() : this.record(t.value);
          if (this.dimension !== 0) throw new Error("array dimension not balanced");
          return this.entries;
        }
      };
      a(St, "ArrayParser");
      var er = St;
      function ka(r) {
        return r;
      }
      __name(ka, "ka");
      a(ka, "identity");
    });
    rr = T((Ff, Pi) => {
      h();
      var Oa = tr();
      Pi.exports = { create: a(function(r, e) {
        return { parse: a(function() {
          return Oa.parse(r, e);
        }, "parse") };
      }, "create") };
    });
    Bi = T((Of, Li) => {
      "use strict";
      h();
      var Ua = /(\d{1,})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})(\.\d{1,})?.*?( BC)?$/, Qa = /^(\d{1,})-(\d{2})-(\d{2})( BC)?$/, Da = /([Z+-])(\d{2})?:?(\d{2})?:?(\d{2})?/, qa = /^-?infinity$/;
      Li.exports = a(function(e) {
        if (qa.test(e)) return Number(e.replace("i", "I"));
        var t = Ua.exec(e);
        if (!t) return Na(
          e
        ) || null;
        var n = !!t[8], i = parseInt(t[1], 10);
        n && (i = Ri(i));
        var s = parseInt(t[2], 10) - 1, o = t[3], u = parseInt(
          t[4],
          10
        ), c = parseInt(t[5], 10), l = parseInt(t[6], 10), f2 = t[7];
        f2 = f2 ? 1e3 * parseFloat(f2) : 0;
        var y, g = Wa(e);
        return g != null ? (y = new Date(Date.UTC(i, s, o, u, c, l, f2)), nr(i) && y.setUTCFullYear(i), g !== 0 && y.setTime(y.getTime() - g)) : (y = new Date(i, s, o, u, c, l, f2), nr(i) && y.setFullYear(i)), y;
      }, "parseDate");
      function Na(r) {
        var e = Qa.exec(r);
        if (e) {
          var t = parseInt(e[1], 10), n = !!e[4];
          n && (t = Ri(t));
          var i = parseInt(e[2], 10) - 1, s = e[3], o = new Date(t, i, s);
          return nr(
            t
          ) && o.setFullYear(t), o;
        }
      }
      __name(Na, "Na");
      a(Na, "getDate");
      function Wa(r) {
        if (r.endsWith("+00")) return 0;
        var e = Da.exec(r.split(" ")[1]);
        if (e) {
          var t = e[1];
          if (t === "Z") return 0;
          var n = t === "-" ? -1 : 1, i = parseInt(e[2], 10) * 3600 + parseInt(
            e[3] || 0,
            10
          ) * 60 + parseInt(e[4] || 0, 10);
          return i * n * 1e3;
        }
      }
      __name(Wa, "Wa");
      a(Wa, "timeZoneOffset");
      function Ri(r) {
        return -(r - 1);
      }
      __name(Ri, "Ri");
      a(Ri, "bcYearToNegativeYear");
      function nr(r) {
        return r >= 0 && r < 100;
      }
      __name(nr, "nr");
      a(nr, "is0To99");
    });
    Mi = T((Df, Fi) => {
      h();
      Fi.exports = Ha;
      var ja = Object.prototype.hasOwnProperty;
      function Ha(r) {
        for (var e = 1; e < arguments.length; e++) {
          var t = arguments[e];
          for (var n in t) ja.call(t, n) && (r[n] = t[n]);
        }
        return r;
      }
      __name(Ha, "Ha");
      a(Ha, "extend");
    });
    Ui = T((Wf, Oi) => {
      "use strict";
      h();
      var $a = Mi();
      Oi.exports = Me;
      function Me(r) {
        if (!(this instanceof Me))
          return new Me(r);
        $a(this, nu(r));
      }
      __name(Me, "Me");
      a(Me, "PostgresInterval");
      var Ga = [
        "seconds",
        "minutes",
        "hours",
        "days",
        "months",
        "years"
      ];
      Me.prototype.toPostgres = function() {
        var r = Ga.filter(this.hasOwnProperty, this);
        return this.milliseconds && r.indexOf("seconds") < 0 && r.push("seconds"), r.length === 0 ? "0" : r.map(function(e) {
          var t = this[e] || 0;
          return e === "seconds" && this.milliseconds && (t = (t + this.milliseconds / 1e3).toFixed(6).replace(
            /\.?0+$/,
            ""
          )), t + " " + e;
        }, this).join(" ");
      };
      var Va = { years: "Y", months: "M", days: "D", hours: "H", minutes: "M", seconds: "S" }, za = ["years", "months", "days"], Ka = ["hours", "minutes", "seconds"];
      Me.prototype.toISOString = Me.prototype.toISO = function() {
        var r = za.map(t, this).join(""), e = Ka.map(t, this).join("");
        return "P" + r + "T" + e;
        function t(n) {
          var i = this[n] || 0;
          return n === "seconds" && this.milliseconds && (i = (i + this.milliseconds / 1e3).toFixed(6).replace(
            /0+$/,
            ""
          )), i + Va[n];
        }
        __name(t, "t");
      };
      var ir = "([+-]?\\d+)", Ya = ir + "\\s+years?", Za = ir + "\\s+mons?", Ja = ir + "\\s+days?", Xa = "([+-])?([\\d]*):(\\d\\d):(\\d\\d)\\.?(\\d{1,6})?", eu = new RegExp([Ya, Za, Ja, Xa].map(function(r) {
        return "(" + r + ")?";
      }).join("\\s*")), ki = { years: 2, months: 4, days: 6, hours: 9, minutes: 10, seconds: 11, milliseconds: 12 }, tu = ["hours", "minutes", "seconds", "milliseconds"];
      function ru(r) {
        var e = r + "000000".slice(r.length);
        return parseInt(
          e,
          10
        ) / 1e3;
      }
      __name(ru, "ru");
      a(ru, "parseMilliseconds");
      function nu(r) {
        if (!r) return {};
        var e = eu.exec(r), t = e[8] === "-";
        return Object.keys(ki).reduce(function(n, i) {
          var s = ki[i], o = e[s];
          return !o || (o = i === "milliseconds" ? ru(o) : parseInt(o, 10), !o) || (t && ~tu.indexOf(i) && (o *= -1), n[i] = o), n;
        }, {});
      }
      __name(nu, "nu");
      a(nu, "parse");
    });
    qi = T(($f, Di) => {
      "use strict";
      h();
      var Qi = p.from || p;
      Di.exports = a(function(e) {
        if (/^\\x/.test(e)) return Qi(
          e.substr(2),
          "hex"
        );
        for (var t = "", n = 0; n < e.length; ) if (e[n] !== "\\") t += e[n], ++n;
        else if (/[0-7]{3}/.test(e.substr(n + 1, 3))) t += String.fromCharCode(parseInt(e.substr(n + 1, 3), 8)), n += 4;
        else {
          for (var i = 1; n + i < e.length && e[n + i] === "\\"; ) i++;
          for (var s = 0; s < Math.floor(i / 2); ++s) t += "\\";
          n += Math.floor(i / 2) * 2;
        }
        return Qi(t, "binary");
      }, "parseBytea");
    });
    Vi = T((zf, Gi) => {
      h();
      var Ve = tr(), ze = rr(), Et = Bi(), Wi = Ui(), ji = qi();
      function At(r) {
        return a(function(t) {
          return t === null ? t : r(t);
        }, "nullAllowed");
      }
      __name(At, "At");
      a(At, "allowNull");
      function Hi(r) {
        return r === null ? r : r === "TRUE" || r === "t" || r === "true" || r === "y" || r === "yes" || r === "on" || r === "1";
      }
      __name(Hi, "Hi");
      a(Hi, "parseBool");
      function iu(r) {
        return r ? Ve.parse(r, Hi) : null;
      }
      __name(iu, "iu");
      a(iu, "parseBoolArray");
      function su(r) {
        return parseInt(r, 10);
      }
      __name(su, "su");
      a(su, "parseBaseTenInt");
      function sr(r) {
        return r ? Ve.parse(r, At(su)) : null;
      }
      __name(sr, "sr");
      a(sr, "parseIntegerArray");
      function ou(r) {
        return r ? Ve.parse(r, At(function(e) {
          return $i(e).trim();
        })) : null;
      }
      __name(ou, "ou");
      a(ou, "parseBigIntegerArray");
      var au = a(function(r) {
        if (!r) return null;
        var e = ze.create(r, function(t) {
          return t !== null && (t = cr(t)), t;
        });
        return e.parse();
      }, "parsePointArray"), or = a(function(r) {
        if (!r) return null;
        var e = ze.create(r, function(t) {
          return t !== null && (t = parseFloat(t)), t;
        });
        return e.parse();
      }, "parseFloatArray"), ee = a(function(r) {
        if (!r) return null;
        var e = ze.create(r);
        return e.parse();
      }, "parseStringArray"), ar = a(function(r) {
        if (!r) return null;
        var e = ze.create(
          r,
          function(t) {
            return t !== null && (t = Et(t)), t;
          }
        );
        return e.parse();
      }, "parseDateArray"), uu = a(function(r) {
        if (!r)
          return null;
        var e = ze.create(r, function(t) {
          return t !== null && (t = Wi(t)), t;
        });
        return e.parse();
      }, "parseIntervalArray"), cu = a(function(r) {
        return r ? Ve.parse(r, At(ji)) : null;
      }, "parseByteAArray"), ur = a(function(r) {
        return parseInt(r, 10);
      }, "parseInteger"), $i = a(function(r) {
        var e = String(r);
        return /^\d+$/.test(e) ? e : r;
      }, "parseBigInteger"), Ni = a(function(r) {
        return r ? Ve.parse(r, At(JSON.parse)) : null;
      }, "parseJsonArray"), cr = a(
        function(r) {
          return r[0] !== "(" ? null : (r = r.substring(1, r.length - 1).split(","), { x: parseFloat(r[0]), y: parseFloat(
            r[1]
          ) });
        },
        "parsePoint"
      ), lu = a(function(r) {
        if (r[0] !== "<" && r[1] !== "(") return null;
        for (var e = "(", t = "", n = false, i = 2; i < r.length - 1; i++) {
          if (n || (e += r[i]), r[i] === ")") {
            n = true;
            continue;
          } else if (!n) continue;
          r[i] !== "," && (t += r[i]);
        }
        var s = cr(e);
        return s.radius = parseFloat(t), s;
      }, "parseCircle"), fu = a(function(r) {
        r(20, $i), r(21, ur), r(23, ur), r(26, ur), r(700, parseFloat), r(701, parseFloat), r(16, Hi), r(1082, Et), r(1114, Et), r(1184, Et), r(
          600,
          cr
        ), r(651, ee), r(718, lu), r(1e3, iu), r(1001, cu), r(1005, sr), r(1007, sr), r(1028, sr), r(1016, ou), r(1017, au), r(1021, or), r(1022, or), r(1231, or), r(1014, ee), r(1015, ee), r(1008, ee), r(1009, ee), r(1040, ee), r(1041, ee), r(
          1115,
          ar
        ), r(1182, ar), r(1185, ar), r(1186, Wi), r(1187, uu), r(17, ji), r(114, JSON.parse.bind(JSON)), r(3802, JSON.parse.bind(JSON)), r(199, Ni), r(3807, Ni), r(3907, ee), r(2951, ee), r(791, ee), r(1183, ee), r(1270, ee);
      }, "init");
      Gi.exports = { init: fu };
    });
    Ki = T((Zf, zi) => {
      "use strict";
      h();
      var K = 1e6;
      function hu(r) {
        var e = r.readInt32BE(0), t = r.readUInt32BE(
          4
        ), n = "";
        e < 0 && (e = ~e + (t === 0), t = ~t + 1 >>> 0, n = "-");
        var i = "", s, o, u, c, l, f2;
        {
          if (s = e % K, e = e / K >>> 0, o = 4294967296 * s + t, t = o / K >>> 0, u = "" + (o - K * t), t === 0 && e === 0) return n + u + i;
          for (c = "", l = 6 - u.length, f2 = 0; f2 < l; f2++) c += "0";
          i = c + u + i;
        }
        {
          if (s = e % K, e = e / K >>> 0, o = 4294967296 * s + t, t = o / K >>> 0, u = "" + (o - K * t), t === 0 && e === 0) return n + u + i;
          for (c = "", l = 6 - u.length, f2 = 0; f2 < l; f2++) c += "0";
          i = c + u + i;
        }
        {
          if (s = e % K, e = e / K >>> 0, o = 4294967296 * s + t, t = o / K >>> 0, u = "" + (o - K * t), t === 0 && e === 0) return n + u + i;
          for (c = "", l = 6 - u.length, f2 = 0; f2 < l; f2++) c += "0";
          i = c + u + i;
        }
        return s = e % K, o = 4294967296 * s + t, u = "" + o % K, n + u + i;
      }
      __name(hu, "hu");
      a(hu, "readInt8");
      zi.exports = hu;
    });
    es = T((eh, Xi) => {
      h();
      var du = Ki(), B = a(function(r, e, t, n, i) {
        t = t || 0, n = n || false, i = i || function(w, S, k) {
          return w * Math.pow(2, k) + S;
        };
        var s = t >> 3, o = a(function(w) {
          return n ? ~w & 255 : w;
        }, "inv"), u = 255, c = 8 - t % 8;
        e < c && (u = 255 << 8 - e & 255, c = e), t && (u = u >> t % 8);
        var l = 0;
        t % 8 + e >= 8 && (l = i(0, o(r[s]) & u, c));
        for (var f2 = e + t >> 3, y = s + 1; y < f2; y++) l = i(l, o(
          r[y]
        ), 8);
        var g = (e + t) % 8;
        return g > 0 && (l = i(l, o(r[f2]) >> 8 - g, g)), l;
      }, "parseBits"), Ji = a(function(r, e, t) {
        var n = Math.pow(2, t - 1) - 1, i = B(r, 1), s = B(r, t, 1);
        if (s === 0) return 0;
        var o = 1, u = a(function(l, f2, y) {
          l === 0 && (l = 1);
          for (var g = 1; g <= y; g++) o /= 2, (f2 & 1 << y - g) > 0 && (l += o);
          return l;
        }, "parsePrecisionBits"), c = B(r, e, t + 1, false, u);
        return s == Math.pow(
          2,
          t + 1
        ) - 1 ? c === 0 ? i === 0 ? 1 / 0 : -1 / 0 : NaN : (i === 0 ? 1 : -1) * Math.pow(2, s - n) * c;
      }, "parseFloatFromBits"), pu = a(function(r) {
        return B(r, 1) == 1 ? -1 * (B(r, 15, 1, true) + 1) : B(r, 15, 1);
      }, "parseInt16"), Yi = a(function(r) {
        return B(r, 1) == 1 ? -1 * (B(
          r,
          31,
          1,
          true
        ) + 1) : B(r, 31, 1);
      }, "parseInt32"), yu = a(function(r) {
        return Ji(r, 23, 8);
      }, "parseFloat32"), mu = a(function(r) {
        return Ji(r, 52, 11);
      }, "parseFloat64"), gu = a(function(r) {
        var e = B(r, 16, 32);
        if (e == 49152) return NaN;
        for (var t = Math.pow(1e4, B(r, 16, 16)), n = 0, i = [], s = B(r, 16), o = 0; o < s; o++) n += B(r, 16, 64 + 16 * o) * t, t /= 1e4;
        var u = Math.pow(10, B(
          r,
          16,
          48
        ));
        return (e === 0 ? 1 : -1) * Math.round(n * u) / u;
      }, "parseNumeric"), Zi = a(function(r, e) {
        var t = B(e, 1), n = B(
          e,
          63,
          1
        ), i = new Date((t === 0 ? 1 : -1) * n / 1e3 + 9466848e5);
        return r || i.setTime(i.getTime() + i.getTimezoneOffset() * 6e4), i.usec = n % 1e3, i.getMicroSeconds = function() {
          return this.usec;
        }, i.setMicroSeconds = function(s) {
          this.usec = s;
        }, i.getUTCMicroSeconds = function() {
          return this.usec;
        }, i;
      }, "parseDate"), Ke = a(
        function(r) {
          for (var e = B(
            r,
            32
          ), t = B(r, 32, 32), n = B(r, 32, 64), i = 96, s = [], o = 0; o < e; o++) s[o] = B(r, 32, i), i += 32, i += 32;
          var u = a(function(l) {
            var f2 = B(r, 32, i);
            if (i += 32, f2 == 4294967295) return null;
            var y;
            if (l == 23 || l == 20) return y = B(r, f2 * 8, i), i += f2 * 8, y;
            if (l == 25) return y = r.toString(this.encoding, i >> 3, (i += f2 << 3) >> 3), y;
            console.log("ERROR: ElementType not implemented: " + l);
          }, "parseElement"), c = a(function(l, f2) {
            var y = [], g;
            if (l.length > 1) {
              var w = l.shift();
              for (g = 0; g < w; g++) y[g] = c(l, f2);
              l.unshift(w);
            } else for (g = 0; g < l[0]; g++) y[g] = u(f2);
            return y;
          }, "parse");
          return c(s, n);
        },
        "parseArray"
      ), wu = a(function(r) {
        return r.toString("utf8");
      }, "parseText"), bu = a(function(r) {
        return r === null ? null : B(r, 8) > 0;
      }, "parseBool"), xu = a(function(r) {
        r(20, du), r(21, pu), r(23, Yi), r(26, Yi), r(1700, gu), r(700, yu), r(701, mu), r(16, bu), r(1114, Zi.bind(null, false)), r(1184, Zi.bind(null, true)), r(1e3, Ke), r(1007, Ke), r(1016, Ke), r(1008, Ke), r(1009, Ke), r(25, wu);
      }, "init");
      Xi.exports = { init: xu };
    });
    rs = T((nh, ts) => {
      h();
      ts.exports = {
        BOOL: 16,
        BYTEA: 17,
        CHAR: 18,
        INT8: 20,
        INT2: 21,
        INT4: 23,
        REGPROC: 24,
        TEXT: 25,
        OID: 26,
        TID: 27,
        XID: 28,
        CID: 29,
        JSON: 114,
        XML: 142,
        PG_NODE_TREE: 194,
        SMGR: 210,
        PATH: 602,
        POLYGON: 604,
        CIDR: 650,
        FLOAT4: 700,
        FLOAT8: 701,
        ABSTIME: 702,
        RELTIME: 703,
        TINTERVAL: 704,
        CIRCLE: 718,
        MACADDR8: 774,
        MONEY: 790,
        MACADDR: 829,
        INET: 869,
        ACLITEM: 1033,
        BPCHAR: 1042,
        VARCHAR: 1043,
        DATE: 1082,
        TIME: 1083,
        TIMESTAMP: 1114,
        TIMESTAMPTZ: 1184,
        INTERVAL: 1186,
        TIMETZ: 1266,
        BIT: 1560,
        VARBIT: 1562,
        NUMERIC: 1700,
        REFCURSOR: 1790,
        REGPROCEDURE: 2202,
        REGOPER: 2203,
        REGOPERATOR: 2204,
        REGCLASS: 2205,
        REGTYPE: 2206,
        UUID: 2950,
        TXID_SNAPSHOT: 2970,
        PG_LSN: 3220,
        PG_NDISTINCT: 3361,
        PG_DEPENDENCIES: 3402,
        TSVECTOR: 3614,
        TSQUERY: 3615,
        GTSVECTOR: 3642,
        REGCONFIG: 3734,
        REGDICTIONARY: 3769,
        JSONB: 3802,
        REGNAMESPACE: 4089,
        REGROLE: 4096
      };
    });
    Je = T((Ze) => {
      h();
      var vu = Vi(), Su = es(), Eu = rr(), Au = rs();
      Ze.getTypeParser = Cu;
      Ze.setTypeParser = _u;
      Ze.arrayParser = Eu;
      Ze.builtins = Au;
      var Ye = { text: {}, binary: {} };
      function ns(r) {
        return String(r);
      }
      __name(ns, "ns");
      a(ns, "noParse");
      function Cu(r, e) {
        return e = e || "text", Ye[e] && Ye[e][r] || ns;
      }
      __name(Cu, "Cu");
      a(Cu, "getTypeParser");
      function _u(r, e, t) {
        typeof e == "function" && (t = e, e = "text"), Ye[e][r] = t;
      }
      __name(_u, "_u");
      a(_u, "setTypeParser");
      vu.init(function(r, e) {
        Ye.text[r] = e;
      });
      Su.init(function(r, e) {
        Ye.binary[r] = e;
      });
    });
    _t = T((uh, is) => {
      "use strict";
      h();
      var Tu = Je();
      function Ct(r) {
        this._types = r || Tu, this.text = {}, this.binary = {};
      }
      __name(Ct, "Ct");
      a(Ct, "TypeOverrides");
      Ct.prototype.getOverrides = function(r) {
        switch (r) {
          case "text":
            return this.text;
          case "binary":
            return this.binary;
          default:
            return {};
        }
      };
      Ct.prototype.setTypeParser = function(r, e, t) {
        typeof e == "function" && (t = e, e = "text"), this.getOverrides(e)[r] = t;
      };
      Ct.prototype.getTypeParser = function(r, e) {
        return e = e || "text", this.getOverrides(e)[r] || this._types.getTypeParser(r, e);
      };
      is.exports = Ct;
    });
    __name(Xe, "Xe");
    ss = V(() => {
      "use strict";
      h();
      a(Xe, "sha256");
    });
    os = V(() => {
      "use strict";
      h();
      M = class M2 {
        static {
          __name(this, "M");
        }
        constructor() {
          E(this, "_dataLength", 0);
          E(this, "_bufferLength", 0);
          E(this, "_state", new Int32Array(4));
          E(this, "_buffer", new ArrayBuffer(68));
          E(this, "_buffer8");
          E(this, "_buffer32");
          this._buffer8 = new Uint8Array(this._buffer, 0, 68), this._buffer32 = new Uint32Array(this._buffer, 0, 17), this.start();
        }
        static hashByteArray(e, t = false) {
          return this.onePassHasher.start().appendByteArray(
            e
          ).end(t);
        }
        static hashStr(e, t = false) {
          return this.onePassHasher.start().appendStr(e).end(t);
        }
        static hashAsciiStr(e, t = false) {
          return this.onePassHasher.start().appendAsciiStr(e).end(t);
        }
        static _hex(e) {
          let t = M2.hexChars, n = M2.hexOut, i, s, o, u;
          for (u = 0; u < 4; u += 1) for (s = u * 8, i = e[u], o = 0; o < 8; o += 2) n[s + 1 + o] = t.charAt(i & 15), i >>>= 4, n[s + 0 + o] = t.charAt(
            i & 15
          ), i >>>= 4;
          return n.join("");
        }
        static _md5cycle(e, t) {
          let n = e[0], i = e[1], s = e[2], o = e[3];
          n += (i & s | ~i & o) + t[0] - 680876936 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[1] - 389564586 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[2] + 606105819 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[3] - 1044525330 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[4] - 176418897 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[5] + 1200080426 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[6] - 1473231341 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[7] - 45705983 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[8] + 1770035416 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[9] - 1958414417 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[10] - 42063 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[11] - 1990404162 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & s | ~i & o) + t[12] + 1804603682 | 0, n = (n << 7 | n >>> 25) + i | 0, o += (n & i | ~n & s) + t[13] - 40341101 | 0, o = (o << 12 | o >>> 20) + n | 0, s += (o & n | ~o & i) + t[14] - 1502002290 | 0, s = (s << 17 | s >>> 15) + o | 0, i += (s & o | ~s & n) + t[15] + 1236535329 | 0, i = (i << 22 | i >>> 10) + s | 0, n += (i & o | s & ~o) + t[1] - 165796510 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[6] - 1069501632 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[11] + 643717713 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[0] - 373897302 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[5] - 701558691 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[10] + 38016083 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[15] - 660478335 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[4] - 405537848 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[9] + 568446438 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[14] - 1019803690 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[3] - 187363961 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[8] + 1163531501 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i & o | s & ~o) + t[13] - 1444681467 | 0, n = (n << 5 | n >>> 27) + i | 0, o += (n & s | i & ~s) + t[2] - 51403784 | 0, o = (o << 9 | o >>> 23) + n | 0, s += (o & i | n & ~i) + t[7] + 1735328473 | 0, s = (s << 14 | s >>> 18) + o | 0, i += (s & n | o & ~n) + t[12] - 1926607734 | 0, i = (i << 20 | i >>> 12) + s | 0, n += (i ^ s ^ o) + t[5] - 378558 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[8] - 2022574463 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[11] + 1839030562 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[14] - 35309556 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[1] - 1530992060 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[4] + 1272893353 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[7] - 155497632 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[10] - 1094730640 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[13] + 681279174 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[0] - 358537222 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[3] - 722521979 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[6] + 76029189 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (i ^ s ^ o) + t[9] - 640364487 | 0, n = (n << 4 | n >>> 28) + i | 0, o += (n ^ i ^ s) + t[12] - 421815835 | 0, o = (o << 11 | o >>> 21) + n | 0, s += (o ^ n ^ i) + t[15] + 530742520 | 0, s = (s << 16 | s >>> 16) + o | 0, i += (s ^ o ^ n) + t[2] - 995338651 | 0, i = (i << 23 | i >>> 9) + s | 0, n += (s ^ (i | ~o)) + t[0] - 198630844 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[7] + 1126891415 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[14] - 1416354905 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[5] - 57434055 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[12] + 1700485571 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[3] - 1894986606 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[10] - 1051523 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[1] - 2054922799 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[8] + 1873313359 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[15] - 30611744 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[6] - 1560198380 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[13] + 1309151649 | 0, i = (i << 21 | i >>> 11) + s | 0, n += (s ^ (i | ~o)) + t[4] - 145523070 | 0, n = (n << 6 | n >>> 26) + i | 0, o += (i ^ (n | ~s)) + t[11] - 1120210379 | 0, o = (o << 10 | o >>> 22) + n | 0, s += (n ^ (o | ~i)) + t[2] + 718787259 | 0, s = (s << 15 | s >>> 17) + o | 0, i += (o ^ (s | ~n)) + t[9] - 343485551 | 0, i = (i << 21 | i >>> 11) + s | 0, e[0] = n + e[0] | 0, e[1] = i + e[1] | 0, e[2] = s + e[2] | 0, e[3] = o + e[3] | 0;
        }
        start() {
          return this._dataLength = 0, this._bufferLength = 0, this._state.set(M2.stateIdentity), this;
        }
        appendStr(e) {
          let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o;
          for (o = 0; o < e.length; o += 1) {
            if (s = e.charCodeAt(o), s < 128) t[i++] = s;
            else if (s < 2048) t[i++] = (s >>> 6) + 192, t[i++] = s & 63 | 128;
            else if (s < 55296 || s > 56319) t[i++] = (s >>> 12) + 224, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
            else {
              if (s = (s - 55296) * 1024 + (e.charCodeAt(++o) - 56320) + 65536, s > 1114111) throw new Error(
                "Unicode standard supports code points up to U+10FFFF"
              );
              t[i++] = (s >>> 18) + 240, t[i++] = s >>> 12 & 63 | 128, t[i++] = s >>> 6 & 63 | 128, t[i++] = s & 63 | 128;
            }
            i >= 64 && (this._dataLength += 64, M2._md5cycle(this._state, n), i -= 64, n[0] = n[16]);
          }
          return this._bufferLength = i, this;
        }
        appendAsciiStr(e) {
          let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
          for (; ; ) {
            for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e.charCodeAt(o++);
            if (i < 64) break;
            this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
          }
          return this._bufferLength = i, this;
        }
        appendByteArray(e) {
          let t = this._buffer8, n = this._buffer32, i = this._bufferLength, s, o = 0;
          for (; ; ) {
            for (s = Math.min(e.length - o, 64 - i); s--; ) t[i++] = e[o++];
            if (i < 64) break;
            this._dataLength += 64, M2._md5cycle(this._state, n), i = 0;
          }
          return this._bufferLength = i, this;
        }
        getState() {
          let e = this._state;
          return { buffer: String.fromCharCode.apply(null, Array.from(this._buffer8)), buflen: this._bufferLength, length: this._dataLength, state: [e[0], e[1], e[2], e[3]] };
        }
        setState(e) {
          let t = e.buffer, n = e.state, i = this._state, s;
          for (this._dataLength = e.length, this._bufferLength = e.buflen, i[0] = n[0], i[1] = n[1], i[2] = n[2], i[3] = n[3], s = 0; s < t.length; s += 1) this._buffer8[s] = t.charCodeAt(s);
        }
        end(e = false) {
          let t = this._bufferLength, n = this._buffer8, i = this._buffer32, s = (t >> 2) + 1;
          this._dataLength += t;
          let o = this._dataLength * 8;
          if (n[t] = 128, n[t + 1] = n[t + 2] = n[t + 3] = 0, i.set(M2.buffer32Identity.subarray(s), s), t > 55 && (M2._md5cycle(this._state, i), i.set(M2.buffer32Identity)), o <= 4294967295) i[14] = o;
          else {
            let u = o.toString(16).match(/(.*?)(.{0,8})$/);
            if (u === null) return;
            let c = parseInt(
              u[2],
              16
            ), l = parseInt(u[1], 16) || 0;
            i[14] = c, i[15] = l;
          }
          return M2._md5cycle(this._state, i), e ? this._state : M2._hex(
            this._state
          );
        }
      };
      a(M, "Md5"), E(M, "stateIdentity", new Int32Array([1732584193, -271733879, -1732584194, 271733878])), E(M, "buffer32Identity", new Int32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), E(M, "hexChars", "0123456789abcdef"), E(M, "hexOut", []), E(M, "onePassHasher", new M());
      et = M;
    });
    lr = {};
    se(lr, { createHash: /* @__PURE__ */ __name(() => Pu, "createHash"), createHmac: /* @__PURE__ */ __name(() => Ru, "createHmac"), randomBytes: /* @__PURE__ */ __name(() => Iu, "randomBytes") });
    __name(Iu, "Iu");
    __name(Pu, "Pu");
    __name(Ru, "Ru");
    fr = V(() => {
      "use strict";
      h();
      ss();
      os();
      a(Iu, "randomBytes");
      a(Pu, "createHash");
      a(Ru, "createHmac");
    });
    tt = T((vh, hr) => {
      "use strict";
      h();
      hr.exports = {
        host: "localhost",
        user: m.platform === "win32" ? m.env.USERNAME : m.env.USER,
        database: void 0,
        password: null,
        connectionString: void 0,
        port: 5432,
        rows: 0,
        binary: false,
        max: 10,
        idleTimeoutMillis: 3e4,
        client_encoding: "",
        ssl: false,
        application_name: void 0,
        fallback_application_name: void 0,
        options: void 0,
        parseInputDatesAsUTC: false,
        statement_timeout: false,
        lock_timeout: false,
        idle_in_transaction_session_timeout: false,
        query_timeout: false,
        connect_timeout: 0,
        keepalives: 1,
        keepalives_idle: 0
      };
      var ke = Je(), Lu = ke.getTypeParser(20, "text"), Bu = ke.getTypeParser(
        1016,
        "text"
      );
      hr.exports.__defineSetter__("parseInt8", function(r) {
        ke.setTypeParser(20, "text", r ? ke.getTypeParser(
          23,
          "text"
        ) : Lu), ke.setTypeParser(1016, "text", r ? ke.getTypeParser(1007, "text") : Bu);
      });
    });
    rt = T((Eh, us) => {
      "use strict";
      h();
      var Fu = (fr(), O(lr)), Mu = tt();
      function ku(r) {
        var e = r.replace(
          /\\/g,
          "\\\\"
        ).replace(/"/g, '\\"');
        return '"' + e + '"';
      }
      __name(ku, "ku");
      a(ku, "escapeElement");
      function as(r) {
        for (var e = "{", t = 0; t < r.length; t++) t > 0 && (e = e + ","), r[t] === null || typeof r[t] > "u" ? e = e + "NULL" : Array.isArray(r[t]) ? e = e + as(r[t]) : r[t] instanceof p ? e += "\\\\x" + r[t].toString("hex") : e += ku(Tt(r[t]));
        return e = e + "}", e;
      }
      __name(as, "as");
      a(as, "arrayString");
      var Tt = a(function(r, e) {
        if (r == null) return null;
        if (r instanceof p) return r;
        if (ArrayBuffer.isView(r)) {
          var t = p.from(r.buffer, r.byteOffset, r.byteLength);
          return t.length === r.byteLength ? t : t.slice(r.byteOffset, r.byteOffset + r.byteLength);
        }
        return r instanceof Date ? Mu.parseInputDatesAsUTC ? Qu(r) : Uu(r) : Array.isArray(r) ? as(r) : typeof r == "object" ? Ou(r, e) : r.toString();
      }, "prepareValue");
      function Ou(r, e) {
        if (r && typeof r.toPostgres == "function") {
          if (e = e || [], e.indexOf(r) !== -1) throw new Error('circular reference detected while preparing "' + r + '" for query');
          return e.push(r), Tt(r.toPostgres(Tt), e);
        }
        return JSON.stringify(r);
      }
      __name(Ou, "Ou");
      a(Ou, "prepareObject");
      function W(r, e) {
        for (r = "" + r; r.length < e; ) r = "0" + r;
        return r;
      }
      __name(W, "W");
      a(W, "pad");
      function Uu(r) {
        var e = -r.getTimezoneOffset(), t = r.getFullYear(), n = t < 1;
        n && (t = Math.abs(t) + 1);
        var i = W(t, 4) + "-" + W(r.getMonth() + 1, 2) + "-" + W(r.getDate(), 2) + "T" + W(
          r.getHours(),
          2
        ) + ":" + W(r.getMinutes(), 2) + ":" + W(r.getSeconds(), 2) + "." + W(r.getMilliseconds(), 3);
        return e < 0 ? (i += "-", e *= -1) : i += "+", i += W(Math.floor(e / 60), 2) + ":" + W(e % 60, 2), n && (i += " BC"), i;
      }
      __name(Uu, "Uu");
      a(Uu, "dateToString");
      function Qu(r) {
        var e = r.getUTCFullYear(), t = e < 1;
        t && (e = Math.abs(e) + 1);
        var n = W(e, 4) + "-" + W(r.getUTCMonth() + 1, 2) + "-" + W(r.getUTCDate(), 2) + "T" + W(r.getUTCHours(), 2) + ":" + W(r.getUTCMinutes(), 2) + ":" + W(r.getUTCSeconds(), 2) + "." + W(
          r.getUTCMilliseconds(),
          3
        );
        return n += "+00:00", t && (n += " BC"), n;
      }
      __name(Qu, "Qu");
      a(Qu, "dateToStringUTC");
      function Du(r, e, t) {
        return r = typeof r == "string" ? { text: r } : r, e && (typeof e == "function" ? r.callback = e : r.values = e), t && (r.callback = t), r;
      }
      __name(Du, "Du");
      a(Du, "normalizeQueryConfig");
      var dr = a(function(r) {
        return Fu.createHash("md5").update(r, "utf-8").digest("hex");
      }, "md5"), qu = a(
        function(r, e, t) {
          var n = dr(e + r), i = dr(p.concat([p.from(n), t]));
          return "md5" + i;
        },
        "postgresMd5PasswordHash"
      );
      us.exports = {
        prepareValue: a(function(e) {
          return Tt(e);
        }, "prepareValueWrapper"),
        normalizeQueryConfig: Du,
        postgresMd5PasswordHash: qu,
        md5: dr
      };
    });
    nt = {};
    se(nt, { default: /* @__PURE__ */ __name(() => ju, "default") });
    it = V(() => {
      "use strict";
      h();
      ju = {};
    });
    bs = T((Dh, ws) => {
      "use strict";
      h();
      var pr = (fr(), O(lr));
      function Hu(r) {
        if (r.indexOf("SCRAM-SHA-256") === -1) throw new Error("SASL: Only mechanism SCRAM-SHA-256 is currently supported");
        let e = pr.randomBytes(
          18
        ).toString("base64");
        return { mechanism: "SCRAM-SHA-256", clientNonce: e, response: "n,,n=*,r=" + e, message: "SASLInitialResponse" };
      }
      __name(Hu, "Hu");
      a(Hu, "startSession");
      function $u(r, e, t) {
        if (r.message !== "SASLInitialResponse") throw new Error(
          "SASL: Last message was not SASLInitialResponse"
        );
        if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string");
        if (typeof t != "string") throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: serverData must be a string");
        let n = zu(t);
        if (n.nonce.startsWith(r.clientNonce)) {
          if (n.nonce.length === r.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
        } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
        var i = p.from(n.salt, "base64"), s = Zu(e, i, n.iteration), o = Oe(s, "Client Key"), u = Yu(
          o
        ), c = "n=*,r=" + r.clientNonce, l = "r=" + n.nonce + ",s=" + n.salt + ",i=" + n.iteration, f2 = "c=biws,r=" + n.nonce, y = c + "," + l + "," + f2, g = Oe(u, y), w = gs(o, g), S = w.toString("base64"), k = Oe(s, "Server Key"), D = Oe(k, y);
        r.message = "SASLResponse", r.serverSignature = D.toString("base64"), r.response = f2 + ",p=" + S;
      }
      __name($u, "$u");
      a($u, "continueSession");
      function Gu(r, e) {
        if (r.message !== "SASLResponse") throw new Error("SASL: Last message was not SASLResponse");
        if (typeof e != "string") throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: serverData must be a string");
        let { serverSignature: t } = Ku(
          e
        );
        if (t !== r.serverSignature) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature does not match");
      }
      __name(Gu, "Gu");
      a(Gu, "finalizeSession");
      function Vu(r) {
        if (typeof r != "string") throw new TypeError("SASL: text must be a string");
        return r.split("").map((e, t) => r.charCodeAt(t)).every((e) => e >= 33 && e <= 43 || e >= 45 && e <= 126);
      }
      __name(Vu, "Vu");
      a(Vu, "isPrintableChars");
      function ys(r) {
        return /^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(r);
      }
      __name(ys, "ys");
      a(ys, "isBase64");
      function ms(r) {
        if (typeof r != "string") throw new TypeError("SASL: attribute pairs text must be a string");
        return new Map(r.split(",").map((e) => {
          if (!/^.=/.test(e)) throw new Error("SASL: Invalid attribute pair entry");
          let t = e[0], n = e.substring(2);
          return [t, n];
        }));
      }
      __name(ms, "ms");
      a(ms, "parseAttributePairs");
      function zu(r) {
        let e = ms(r), t = e.get("r");
        if (t) {
          if (!Vu(t)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce must only contain printable characters");
        } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing");
        let n = e.get("s");
        if (n) {
          if (!ys(n)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt must be base64");
        } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing");
        let i = e.get("i");
        if (i) {
          if (!/^[1-9][0-9]*$/.test(i)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: invalid iteration count");
        } else throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: iteration missing");
        let s = parseInt(i, 10);
        return { nonce: t, salt: n, iteration: s };
      }
      __name(zu, "zu");
      a(zu, "parseServerFirstMessage");
      function Ku(r) {
        let t = ms(r).get("v");
        if (t) {
          if (!ys(t)) throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature must be base64");
        } else throw new Error("SASL: SCRAM-SERVER-FINAL-MESSAGE: server signature is missing");
        return { serverSignature: t };
      }
      __name(Ku, "Ku");
      a(Ku, "parseServerFinalMessage");
      function gs(r, e) {
        if (!p.isBuffer(r)) throw new TypeError("first argument must be a Buffer");
        if (!p.isBuffer(e)) throw new TypeError(
          "second argument must be a Buffer"
        );
        if (r.length !== e.length) throw new Error("Buffer lengths must match");
        if (r.length === 0) throw new Error("Buffers cannot be empty");
        return p.from(r.map((t, n) => r[n] ^ e[n]));
      }
      __name(gs, "gs");
      a(gs, "xorBuffers");
      function Yu(r) {
        return pr.createHash("sha256").update(r).digest();
      }
      __name(Yu, "Yu");
      a(Yu, "sha256");
      function Oe(r, e) {
        return pr.createHmac("sha256", r).update(e).digest();
      }
      __name(Oe, "Oe");
      a(Oe, "hmacSha256");
      function Zu(r, e, t) {
        for (var n = Oe(
          r,
          p.concat([e, p.from([0, 0, 0, 1])])
        ), i = n, s = 0; s < t - 1; s++) n = Oe(r, n), i = gs(i, n);
        return i;
      }
      __name(Zu, "Zu");
      a(Zu, "Hi");
      ws.exports = { startSession: Hu, continueSession: $u, finalizeSession: Gu };
    });
    yr = {};
    se(yr, { join: /* @__PURE__ */ __name(() => Ju, "join") });
    __name(Ju, "Ju");
    mr = V(() => {
      "use strict";
      h();
      a(
        Ju,
        "join"
      );
    });
    gr = {};
    se(gr, { stat: /* @__PURE__ */ __name(() => Xu, "stat") });
    __name(Xu, "Xu");
    wr = V(() => {
      "use strict";
      h();
      a(Xu, "stat");
    });
    br = {};
    se(br, { default: /* @__PURE__ */ __name(() => ec, "default") });
    xr = V(() => {
      "use strict";
      h();
      ec = {};
    });
    xs = {};
    se(xs, { StringDecoder: /* @__PURE__ */ __name(() => vr, "StringDecoder") });
    vs = V(() => {
      "use strict";
      h();
      Sr = class Sr {
        static {
          __name(this, "Sr");
        }
        constructor(e) {
          E(this, "td");
          this.td = new TextDecoder(e);
        }
        write(e) {
          return this.td.decode(e, { stream: true });
        }
        end(e) {
          return this.td.decode(e);
        }
      };
      a(Sr, "StringDecoder");
      vr = Sr;
    });
    Cs = T((Kh, As) => {
      "use strict";
      h();
      var { Transform: tc } = (xr(), O(br)), { StringDecoder: rc } = (vs(), O(xs)), Se = /* @__PURE__ */ Symbol(
        "last"
      ), It = /* @__PURE__ */ Symbol("decoder");
      function nc(r, e, t) {
        let n;
        if (this.overflow) {
          if (n = this[It].write(r).split(
            this.matcher
          ), n.length === 1) return t();
          n.shift(), this.overflow = false;
        } else this[Se] += this[It].write(r), n = this[Se].split(this.matcher);
        this[Se] = n.pop();
        for (let i = 0; i < n.length; i++) try {
          Es(this, this.mapper(n[i]));
        } catch (s) {
          return t(s);
        }
        if (this.overflow = this[Se].length > this.maxLength, this.overflow && !this.skipOverflow) {
          t(new Error(
            "maximum buffer reached"
          ));
          return;
        }
        t();
      }
      __name(nc, "nc");
      a(nc, "transform");
      function ic(r) {
        if (this[Se] += this[It].end(), this[Se])
          try {
            Es(this, this.mapper(this[Se]));
          } catch (e) {
            return r(e);
          }
        r();
      }
      __name(ic, "ic");
      a(ic, "flush");
      function Es(r, e) {
        e !== void 0 && r.push(e);
      }
      __name(Es, "Es");
      a(Es, "push");
      function Ss(r) {
        return r;
      }
      __name(Ss, "Ss");
      a(Ss, "noop");
      function sc(r, e, t) {
        switch (r = r || /\r?\n/, e = e || Ss, t = t || {}, arguments.length) {
          case 1:
            typeof r == "function" ? (e = r, r = /\r?\n/) : typeof r == "object" && !(r instanceof RegExp) && !r[Symbol.split] && (t = r, r = /\r?\n/);
            break;
          case 2:
            typeof r == "function" ? (t = e, e = r, r = /\r?\n/) : typeof e == "object" && (t = e, e = Ss);
        }
        t = Object.assign({}, t), t.autoDestroy = true, t.transform = nc, t.flush = ic, t.readableObjectMode = true;
        let n = new tc(t);
        return n[Se] = "", n[It] = new rc("utf8"), n.matcher = r, n.mapper = e, n.maxLength = t.maxLength, n.skipOverflow = t.skipOverflow || false, n.overflow = false, n._destroy = function(i, s) {
          this._writableState.errorEmitted = false, s(i);
        }, n;
      }
      __name(sc, "sc");
      a(sc, "split");
      As.exports = sc;
    });
    Is = T((Jh, ye) => {
      "use strict";
      h();
      var _s = (mr(), O(yr)), oc = (xr(), O(br)).Stream, ac = Cs(), Ts = (it(), O(nt)), uc = 5432, Pt = m.platform === "win32", st = m.stderr, cc = 56, lc = 7, fc = 61440, hc = 32768;
      function dc(r) {
        return (r & fc) == hc;
      }
      __name(dc, "dc");
      a(dc, "isRegFile");
      var Ue = ["host", "port", "database", "user", "password"], Er = Ue.length, pc = Ue[Er - 1];
      function Ar() {
        var r = st instanceof oc && st.writable === true;
        if (r) {
          var e = Array.prototype.slice.call(arguments).concat(`
`);
          st.write(Ts.format.apply(Ts, e));
        }
      }
      __name(Ar, "Ar");
      a(Ar, "warn");
      Object.defineProperty(ye.exports, "isWin", { get: a(function() {
        return Pt;
      }, "get"), set: a(function(r) {
        Pt = r;
      }, "set") });
      ye.exports.warnTo = function(r) {
        var e = st;
        return st = r, e;
      };
      ye.exports.getFileName = function(r) {
        var e = r || m.env, t = e.PGPASSFILE || (Pt ? _s.join(e.APPDATA || "./", "postgresql", "pgpass.conf") : _s.join(e.HOME || "./", ".pgpass"));
        return t;
      };
      ye.exports.usePgPass = function(r, e) {
        return Object.prototype.hasOwnProperty.call(m.env, "PGPASSWORD") ? false : Pt ? true : (e = e || "<unkn>", dc(r.mode) ? r.mode & (cc | lc) ? (Ar('WARNING: password file "%s" has group or world access; permissions should be u=rw (0600) or less', e), false) : true : (Ar('WARNING: password file "%s" is not a plain file', e), false));
      };
      var yc = ye.exports.match = function(r, e) {
        return Ue.slice(0, -1).reduce(function(t, n, i) {
          return i == 1 && Number(r[n] || uc) === Number(
            e[n]
          ) ? t && true : t && (e[n] === "*" || e[n] === r[n]);
        }, true);
      };
      ye.exports.getPassword = function(r, e, t) {
        var n, i = e.pipe(
          ac()
        );
        function s(c) {
          var l = mc(c);
          l && gc(l) && yc(r, l) && (n = l[pc], i.end());
        }
        __name(s, "s");
        a(s, "onLine");
        var o = a(function() {
          e.destroy(), t(n);
        }, "onEnd"), u = a(function(c) {
          e.destroy(), Ar("WARNING: error on reading file: %s", c), t(
            void 0
          );
        }, "onErr");
        e.on("error", u), i.on("data", s).on("end", o).on("error", u);
      };
      var mc = ye.exports.parseLine = function(r) {
        if (r.length < 11 || r.match(/^\s+#/)) return null;
        for (var e = "", t = "", n = 0, i = 0, s = 0, o = {}, u = false, c = a(
          function(f2, y, g) {
            var w = r.substring(y, g);
            Object.hasOwnProperty.call(m.env, "PGPASS_NO_DEESCAPE") || (w = w.replace(/\\([:\\])/g, "$1")), o[Ue[f2]] = w;
          },
          "addToObj"
        ), l = 0; l < r.length - 1; l += 1) {
          if (e = r.charAt(l + 1), t = r.charAt(
            l
          ), u = n == Er - 1, u) {
            c(n, i);
            break;
          }
          l >= 0 && e == ":" && t !== "\\" && (c(n, i, l + 1), i = l + 2, n += 1);
        }
        return o = Object.keys(o).length === Er ? o : null, o;
      }, gc = ye.exports.isValidEntry = function(r) {
        for (var e = { 0: function(o) {
          return o.length > 0;
        }, 1: function(o) {
          return o === "*" ? true : (o = Number(o), isFinite(o) && o > 0 && o < 9007199254740992 && Math.floor(o) === o);
        }, 2: function(o) {
          return o.length > 0;
        }, 3: function(o) {
          return o.length > 0;
        }, 4: function(o) {
          return o.length > 0;
        } }, t = 0; t < Ue.length; t += 1) {
          var n = e[t], i = r[Ue[t]] || "", s = n(i);
          if (!s) return false;
        }
        return true;
      };
    });
    Rs = T((rd, Cr) => {
      "use strict";
      h();
      var td = (mr(), O(yr)), Ps = (wr(), O(gr)), Rt = Is();
      Cr.exports = function(r, e) {
        var t = Rt.getFileName();
        Ps.stat(t, function(n, i) {
          if (n || !Rt.usePgPass(i, t)) return e(void 0);
          var s = Ps.createReadStream(
            t
          );
          Rt.getPassword(r, s, e);
        });
      };
      Cr.exports.warnTo = Rt.warnTo;
    });
    Ls = {};
    se(Ls, { default: /* @__PURE__ */ __name(() => wc, "default") });
    Bs = V(() => {
      "use strict";
      h();
      wc = {};
    });
    Fs = {};
    se(Fs, { parse: /* @__PURE__ */ __name(() => bc, "parse") });
    __name(bc, "bc");
    Ms = V(() => {
      "use strict";
      h();
      a(bc, "parse");
    });
    Ir = T((ad, ks) => {
      "use strict";
      h();
      var xc = (Ms(), O(Fs)), _r = (wr(), O(gr));
      function Tr(r) {
        if (r.charAt(0) === "/") {
          var t = r.split(" ");
          return { host: t[0], database: t[1] };
        }
        var e = xc.parse(/ |%[^a-f0-9]|%[a-f0-9][^a-f0-9]/i.test(r) ? encodeURI(r).replace(/\%25(\d\d)/g, "%$1") : r, true), t = e.query;
        for (var n in t) Array.isArray(t[n]) && (t[n] = t[n][t[n].length - 1]);
        var i = (e.auth || ":").split(":");
        if (t.user = i[0], t.password = i.splice(1).join(
          ":"
        ), t.port = e.port, e.protocol == "socket:") return t.host = decodeURI(e.pathname), t.database = e.query.db, t.client_encoding = e.query.encoding, t;
        t.host || (t.host = e.hostname);
        var s = e.pathname;
        if (!t.host && s && /^%2f/i.test(s)) {
          var o = s.split("/");
          t.host = decodeURIComponent(o[0]), s = o.splice(1).join("/");
        }
        switch (s && s.charAt(
          0
        ) === "/" && (s = s.slice(1) || null), t.database = s && decodeURI(s), (t.ssl === "true" || t.ssl === "1") && (t.ssl = true), t.ssl === "0" && (t.ssl = false), (t.sslcert || t.sslkey || t.sslrootcert || t.sslmode) && (t.ssl = {}), t.sslcert && (t.ssl.cert = _r.readFileSync(t.sslcert).toString()), t.sslkey && (t.ssl.key = _r.readFileSync(t.sslkey).toString()), t.sslrootcert && (t.ssl.ca = _r.readFileSync(t.sslrootcert).toString()), t.sslmode) {
          case "disable": {
            t.ssl = false;
            break;
          }
          case "prefer":
          case "require":
          case "verify-ca":
          case "verify-full":
            break;
          case "no-verify": {
            t.ssl.rejectUnauthorized = false;
            break;
          }
        }
        return t;
      }
      __name(Tr, "Tr");
      a(Tr, "parse");
      ks.exports = Tr;
      Tr.parse = Tr;
    });
    Lt = T((ld, Qs) => {
      "use strict";
      h();
      var vc = (Bs(), O(Ls)), Us = tt(), Os = Ir().parse, j = a(function(r, e, t) {
        return t === void 0 ? t = m.env["PG" + r.toUpperCase()] : t === false || (t = m.env[t]), e[r] || t || Us[r];
      }, "val"), Sc = a(function() {
        switch (m.env.PGSSLMODE) {
          case "disable":
            return false;
          case "prefer":
          case "require":
          case "verify-ca":
          case "verify-full":
            return true;
          case "no-verify":
            return { rejectUnauthorized: false };
        }
        return Us.ssl;
      }, "readSSLConfigFromEnvironment"), Qe = a(function(r) {
        return "'" + ("" + r).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
      }, "quoteParamValue"), te = a(function(r, e, t) {
        var n = e[t];
        n != null && r.push(t + "=" + Qe(n));
      }, "add"), Rr = class Rr {
        static {
          __name(this, "Rr");
        }
        constructor(e) {
          e = typeof e == "string" ? Os(e) : e || {}, e.connectionString && (e = Object.assign({}, e, Os(e.connectionString))), this.user = j("user", e), this.database = j("database", e), this.database === void 0 && (this.database = this.user), this.port = parseInt(j("port", e), 10), this.host = j("host", e), Object.defineProperty(this, "password", {
            configurable: true,
            enumerable: false,
            writable: true,
            value: j("password", e)
          }), this.binary = j("binary", e), this.options = j("options", e), this.ssl = typeof e.ssl > "u" ? Sc() : e.ssl, typeof this.ssl == "string" && this.ssl === "true" && (this.ssl = true), this.ssl === "no-verify" && (this.ssl = { rejectUnauthorized: false }), this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this.client_encoding = j("client_encoding", e), this.replication = j("replication", e), this.isDomainSocket = !(this.host || "").indexOf("/"), this.application_name = j("application_name", e, "PGAPPNAME"), this.fallback_application_name = j("fallback_application_name", e, false), this.statement_timeout = j("statement_timeout", e, false), this.lock_timeout = j("lock_timeout", e, false), this.idle_in_transaction_session_timeout = j("idle_in_transaction_session_timeout", e, false), this.query_timeout = j("query_timeout", e, false), e.connectionTimeoutMillis === void 0 ? this.connect_timeout = m.env.PGCONNECT_TIMEOUT || 0 : this.connect_timeout = Math.floor(e.connectionTimeoutMillis / 1e3), e.keepAlive === false ? this.keepalives = 0 : e.keepAlive === true && (this.keepalives = 1), typeof e.keepAliveInitialDelayMillis == "number" && (this.keepalives_idle = Math.floor(e.keepAliveInitialDelayMillis / 1e3));
        }
        getLibpqConnectionString(e) {
          var t = [];
          te(t, this, "user"), te(t, this, "password"), te(t, this, "port"), te(t, this, "application_name"), te(
            t,
            this,
            "fallback_application_name"
          ), te(t, this, "connect_timeout"), te(t, this, "options");
          var n = typeof this.ssl == "object" ? this.ssl : this.ssl ? { sslmode: this.ssl } : {};
          if (te(t, n, "sslmode"), te(t, n, "sslca"), te(t, n, "sslkey"), te(t, n, "sslcert"), te(t, n, "sslrootcert"), this.database && t.push("dbname=" + Qe(this.database)), this.replication && t.push("replication=" + Qe(this.replication)), this.host && t.push("host=" + Qe(this.host)), this.isDomainSocket) return e(null, t.join(" "));
          this.client_encoding && t.push("client_encoding=" + Qe(this.client_encoding)), vc.lookup(this.host, function(i, s) {
            return i ? e(i, null) : (t.push("hostaddr=" + Qe(s)), e(null, t.join(" ")));
          });
        }
      };
      a(Rr, "ConnectionParameters");
      var Pr = Rr;
      Qs.exports = Pr;
    });
    Ns = T((dd, qs) => {
      "use strict";
      h();
      var Ec = Je(), Ds = /^([A-Za-z]+)(?: (\d+))?(?: (\d+))?/, Br = class Br {
        static {
          __name(this, "Br");
        }
        constructor(e, t) {
          this.command = null, this.rowCount = null, this.oid = null, this.rows = [], this.fields = [], this._parsers = void 0, this._types = t, this.RowCtor = null, this.rowAsArray = e === "array", this.rowAsArray && (this.parseRow = this._parseRowAsArray);
        }
        addCommandComplete(e) {
          var t;
          e.text ? t = Ds.exec(e.text) : t = Ds.exec(e.command), t && (this.command = t[1], t[3] ? (this.oid = parseInt(
            t[2],
            10
          ), this.rowCount = parseInt(t[3], 10)) : t[2] && (this.rowCount = parseInt(t[2], 10)));
        }
        _parseRowAsArray(e) {
          for (var t = new Array(
            e.length
          ), n = 0, i = e.length; n < i; n++) {
            var s = e[n];
            s !== null ? t[n] = this._parsers[n](s) : t[n] = null;
          }
          return t;
        }
        parseRow(e) {
          for (var t = {}, n = 0, i = e.length; n < i; n++) {
            var s = e[n], o = this.fields[n].name;
            s !== null ? t[o] = this._parsers[n](
              s
            ) : t[o] = null;
          }
          return t;
        }
        addRow(e) {
          this.rows.push(e);
        }
        addFields(e) {
          this.fields = e, this.fields.length && (this._parsers = new Array(e.length));
          for (var t = 0; t < e.length; t++) {
            var n = e[t];
            this._types ? this._parsers[t] = this._types.getTypeParser(n.dataTypeID, n.format || "text") : this._parsers[t] = Ec.getTypeParser(n.dataTypeID, n.format || "text");
          }
        }
      };
      a(Br, "Result");
      var Lr = Br;
      qs.exports = Lr;
    });
    $s = T((md, Hs) => {
      "use strict";
      h();
      var { EventEmitter: Ac } = ve(), Ws = Ns(), js = rt(), Mr = class Mr extends Ac {
        static {
          __name(this, "Mr");
        }
        constructor(e, t, n) {
          super(), e = js.normalizeQueryConfig(e, t, n), this.text = e.text, this.values = e.values, this.rows = e.rows, this.types = e.types, this.name = e.name, this.binary = e.binary, this.portal = e.portal || "", this.callback = e.callback, this._rowMode = e.rowMode, m.domain && e.callback && (this.callback = m.domain.bind(e.callback)), this._result = new Ws(this._rowMode, this.types), this._results = this._result, this.isPreparedStatement = false, this._canceledDueToError = false, this._promise = null;
        }
        requiresPreparation() {
          return this.name || this.rows ? true : !this.text || !this.values ? false : this.values.length > 0;
        }
        _checkForMultirow() {
          this._result.command && (Array.isArray(this._results) || (this._results = [this._result]), this._result = new Ws(this._rowMode, this.types), this._results.push(this._result));
        }
        handleRowDescription(e) {
          this._checkForMultirow(), this._result.addFields(e.fields), this._accumulateRows = this.callback || !this.listeners("row").length;
        }
        handleDataRow(e) {
          let t;
          if (!this._canceledDueToError) {
            try {
              t = this._result.parseRow(
                e.fields
              );
            } catch (n) {
              this._canceledDueToError = n;
              return;
            }
            this.emit("row", t, this._result), this._accumulateRows && this._result.addRow(t);
          }
        }
        handleCommandComplete(e, t) {
          this._checkForMultirow(), this._result.addCommandComplete(
            e
          ), this.rows && t.sync();
        }
        handleEmptyQuery(e) {
          this.rows && e.sync();
        }
        handleError(e, t) {
          if (this._canceledDueToError && (e = this._canceledDueToError, this._canceledDueToError = false), this.callback) return this.callback(e);
          this.emit("error", e);
        }
        handleReadyForQuery(e) {
          if (this._canceledDueToError) return this.handleError(
            this._canceledDueToError,
            e
          );
          if (this.callback) try {
            this.callback(null, this._results);
          } catch (t) {
            m.nextTick(() => {
              throw t;
            });
          }
          this.emit(
            "end",
            this._results
          );
        }
        submit(e) {
          if (typeof this.text != "string" && typeof this.name != "string") return new Error(
            "A query must have either text or a name. Supplying neither is unsupported."
          );
          let t = e.parsedStatements[this.name];
          return this.text && t && this.text !== t ? new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`) : this.values && !Array.isArray(this.values) ? new Error("Query values must be an array") : (this.requiresPreparation() ? this.prepare(e) : e.query(this.text), null);
        }
        hasBeenParsed(e) {
          return this.name && e.parsedStatements[this.name];
        }
        handlePortalSuspended(e) {
          this._getRows(e, this.rows);
        }
        _getRows(e, t) {
          e.execute({ portal: this.portal, rows: t }), t ? e.flush() : e.sync();
        }
        prepare(e) {
          this.isPreparedStatement = true, this.hasBeenParsed(e) || e.parse({ text: this.text, name: this.name, types: this.types });
          try {
            e.bind({ portal: this.portal, statement: this.name, values: this.values, binary: this.binary, valueMapper: js.prepareValue });
          } catch (t) {
            this.handleError(t, e);
            return;
          }
          e.describe({ type: "P", name: this.portal || "" }), this._getRows(e, this.rows);
        }
        handleCopyInResponse(e) {
          e.sendCopyFail("No source stream defined");
        }
        handleCopyData(e, t) {
        }
      };
      a(Mr, "Query");
      var Fr = Mr;
      Hs.exports = Fr;
    });
    ln = T((_) => {
      "use strict";
      h();
      Object.defineProperty(_, "__esModule", { value: true });
      _.NoticeMessage = _.DataRowMessage = _.CommandCompleteMessage = _.ReadyForQueryMessage = _.NotificationResponseMessage = _.BackendKeyDataMessage = _.AuthenticationMD5Password = _.ParameterStatusMessage = _.ParameterDescriptionMessage = _.RowDescriptionMessage = _.Field = _.CopyResponse = _.CopyDataMessage = _.DatabaseError = _.copyDone = _.emptyQuery = _.replicationStart = _.portalSuspended = _.noData = _.closeComplete = _.bindComplete = _.parseComplete = void 0;
      _.parseComplete = { name: "parseComplete", length: 5 };
      _.bindComplete = { name: "bindComplete", length: 5 };
      _.closeComplete = { name: "closeComplete", length: 5 };
      _.noData = { name: "noData", length: 5 };
      _.portalSuspended = { name: "portalSuspended", length: 5 };
      _.replicationStart = { name: "replicationStart", length: 4 };
      _.emptyQuery = { name: "emptyQuery", length: 4 };
      _.copyDone = { name: "copyDone", length: 4 };
      var Kr = class Kr extends Error {
        static {
          __name(this, "Kr");
        }
        constructor(e, t, n) {
          super(e), this.length = t, this.name = n;
        }
      };
      a(Kr, "DatabaseError");
      var kr = Kr;
      _.DatabaseError = kr;
      var Yr = class Yr {
        static {
          __name(this, "Yr");
        }
        constructor(e, t) {
          this.length = e, this.chunk = t, this.name = "copyData";
        }
      };
      a(Yr, "CopyDataMessage");
      var Or = Yr;
      _.CopyDataMessage = Or;
      var Zr = class Zr {
        static {
          __name(this, "Zr");
        }
        constructor(e, t, n, i) {
          this.length = e, this.name = t, this.binary = n, this.columnTypes = new Array(i);
        }
      };
      a(Zr, "CopyResponse");
      var Ur = Zr;
      _.CopyResponse = Ur;
      var Jr = class Jr {
        static {
          __name(this, "Jr");
        }
        constructor(e, t, n, i, s, o, u) {
          this.name = e, this.tableID = t, this.columnID = n, this.dataTypeID = i, this.dataTypeSize = s, this.dataTypeModifier = o, this.format = u;
        }
      };
      a(Jr, "Field");
      var Qr = Jr;
      _.Field = Qr;
      var Xr = class Xr {
        static {
          __name(this, "Xr");
        }
        constructor(e, t) {
          this.length = e, this.fieldCount = t, this.name = "rowDescription", this.fields = new Array(this.fieldCount);
        }
      };
      a(Xr, "RowDescriptionMessage");
      var Dr = Xr;
      _.RowDescriptionMessage = Dr;
      var en = class en {
        static {
          __name(this, "en");
        }
        constructor(e, t) {
          this.length = e, this.parameterCount = t, this.name = "parameterDescription", this.dataTypeIDs = new Array(this.parameterCount);
        }
      };
      a(en, "ParameterDescriptionMessage");
      var qr = en;
      _.ParameterDescriptionMessage = qr;
      var tn = class tn {
        static {
          __name(this, "tn");
        }
        constructor(e, t, n) {
          this.length = e, this.parameterName = t, this.parameterValue = n, this.name = "parameterStatus";
        }
      };
      a(tn, "ParameterStatusMessage");
      var Nr = tn;
      _.ParameterStatusMessage = Nr;
      var rn = class rn {
        static {
          __name(this, "rn");
        }
        constructor(e, t) {
          this.length = e, this.salt = t, this.name = "authenticationMD5Password";
        }
      };
      a(rn, "AuthenticationMD5Password");
      var Wr = rn;
      _.AuthenticationMD5Password = Wr;
      var nn = class nn {
        static {
          __name(this, "nn");
        }
        constructor(e, t, n) {
          this.length = e, this.processID = t, this.secretKey = n, this.name = "backendKeyData";
        }
      };
      a(nn, "BackendKeyDataMessage");
      var jr = nn;
      _.BackendKeyDataMessage = jr;
      var sn = class sn {
        static {
          __name(this, "sn");
        }
        constructor(e, t, n, i) {
          this.length = e, this.processId = t, this.channel = n, this.payload = i, this.name = "notification";
        }
      };
      a(sn, "NotificationResponseMessage");
      var Hr = sn;
      _.NotificationResponseMessage = Hr;
      var on = class on {
        static {
          __name(this, "on");
        }
        constructor(e, t) {
          this.length = e, this.status = t, this.name = "readyForQuery";
        }
      };
      a(on, "ReadyForQueryMessage");
      var $r = on;
      _.ReadyForQueryMessage = $r;
      var an = class an {
        static {
          __name(this, "an");
        }
        constructor(e, t) {
          this.length = e, this.text = t, this.name = "commandComplete";
        }
      };
      a(an, "CommandCompleteMessage");
      var Gr = an;
      _.CommandCompleteMessage = Gr;
      var un = class un {
        static {
          __name(this, "un");
        }
        constructor(e, t) {
          this.length = e, this.fields = t, this.name = "dataRow", this.fieldCount = t.length;
        }
      };
      a(un, "DataRowMessage");
      var Vr = un;
      _.DataRowMessage = Vr;
      var cn = class cn {
        static {
          __name(this, "cn");
        }
        constructor(e, t) {
          this.length = e, this.message = t, this.name = "notice";
        }
      };
      a(cn, "NoticeMessage");
      var zr = cn;
      _.NoticeMessage = zr;
    });
    Gs = T((Bt) => {
      "use strict";
      h();
      Object.defineProperty(Bt, "__esModule", { value: true });
      Bt.Writer = void 0;
      var hn = class hn {
        static {
          __name(this, "hn");
        }
        constructor(e = 256) {
          this.size = e, this.offset = 5, this.headerPosition = 0, this.buffer = p.allocUnsafe(e);
        }
        ensure(e) {
          if (this.buffer.length - this.offset < e) {
            let n = this.buffer, i = n.length + (n.length >> 1) + e;
            this.buffer = p.allocUnsafe(i), n.copy(
              this.buffer
            );
          }
        }
        addInt32(e) {
          return this.ensure(4), this.buffer[this.offset++] = e >>> 24 & 255, this.buffer[this.offset++] = e >>> 16 & 255, this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
        }
        addInt16(e) {
          return this.ensure(2), this.buffer[this.offset++] = e >>> 8 & 255, this.buffer[this.offset++] = e >>> 0 & 255, this;
        }
        addCString(e) {
          if (!e) this.ensure(1);
          else {
            let t = p.byteLength(e);
            this.ensure(t + 1), this.buffer.write(e, this.offset, "utf-8"), this.offset += t;
          }
          return this.buffer[this.offset++] = 0, this;
        }
        addString(e = "") {
          let t = p.byteLength(e);
          return this.ensure(t), this.buffer.write(e, this.offset), this.offset += t, this;
        }
        addInt32PrefixedString(e) {
          let t = p.byteLength(e);
          this.ensure(4 + t);
          let n = this.buffer, i = this.offset;
          return n[i++] = t >>> 24 & 255, n[i++] = t >>> 16 & 255, n[i++] = t >>> 8 & 255, n[i++] = t >>> 0 & 255, n.write(e, i, "utf-8"), this.offset = i + t, this;
        }
        add(e) {
          return this.ensure(e.length), e.copy(this.buffer, this.offset), this.offset += e.length, this;
        }
        join(e) {
          if (e) {
            this.buffer[this.headerPosition] = e;
            let t = this.offset - (this.headerPosition + 1);
            this.buffer.writeInt32BE(t, this.headerPosition + 1);
          }
          return this.buffer.slice(e ? 0 : 5, this.offset);
        }
        flush(e) {
          let t = this.join(e);
          return this.offset = 5, this.headerPosition = 0, this.buffer = p.allocUnsafe(this.size), t;
        }
        clear() {
          this.offset = 5, this.headerPosition = 0;
        }
      };
      a(hn, "Writer");
      var fn = hn;
      Bt.Writer = fn;
    });
    zs = T((Mt) => {
      "use strict";
      h();
      Object.defineProperty(Mt, "__esModule", { value: true });
      Mt.serialize = void 0;
      var dn = Gs(), L = new dn.Writer(), Cc = a((r) => {
        L.addInt16(3).addInt16(0);
        for (let n of Object.keys(r)) L.addCString(
          n
        ).addCString(r[n]);
        L.addCString("client_encoding").addCString("UTF8");
        let e = L.addCString("").flush(), t = e.length + 4;
        return new dn.Writer().addInt32(t).add(e).flush();
      }, "startup"), _c = a(() => {
        let r = p.allocUnsafe(
          8
        );
        return r.writeInt32BE(8, 0), r.writeInt32BE(80877103, 4), r;
      }, "requestSsl"), Tc = a((r) => L.addCString(r).flush(
        112
      ), "password"), Ic = a(function(r, e) {
        return L.addCString(r).addInt32PrefixedString(e), L.flush(112);
      }, "sendSASLInitialResponseMessage"), Pc = a(function(r) {
        return L.addString(r).flush(112);
      }, "sendSCRAMClientFinalMessage"), Rc = a((r) => L.addCString(r).flush(81), "query"), Vs = [], Lc = a((r) => {
        let e = r.name || "";
        e.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", e, e.length), console.error("This can cause conflicts and silent errors executing queries"));
        let t = r.types || Vs, n = t.length, i = L.addCString(e).addCString(r.text).addInt16(n);
        for (let s = 0; s < n; s++) i.addInt32(t[s]);
        return L.flush(80);
      }, "parse"), De = new dn.Writer(), Bc = a(function(r, e) {
        for (let t = 0; t < r.length; t++) {
          let n = e ? e(r[t], t) : r[t];
          n == null ? (L.addInt16(0), De.addInt32(-1)) : n instanceof p ? (L.addInt16(
            1
          ), De.addInt32(n.length), De.add(n)) : (L.addInt16(0), De.addInt32PrefixedString(n));
        }
      }, "writeValues"), Fc = a(
        (r = {}) => {
          let e = r.portal || "", t = r.statement || "", n = r.binary || false, i = r.values || Vs, s = i.length;
          L.addCString(
            e
          ).addCString(t), L.addInt16(s);
          try {
            Bc(i, r.valueMapper);
          } catch (o) {
            throw L.clear(), De.clear(), o;
          }
          return L.addInt16(s), L.add(De.flush()), L.addInt16(1), L.addInt16(n ? 1 : 0), L.flush(66);
        },
        "bind"
      ), Mc = p.from([
        69,
        0,
        0,
        0,
        9,
        0,
        0,
        0,
        0,
        0
      ]), kc = a((r) => {
        if (!r || !r.portal && !r.rows) return Mc;
        let e = r.portal || "", t = r.rows || 0, n = p.byteLength(
          e
        ), i = 4 + n + 1 + 4, s = p.allocUnsafe(1 + i);
        return s[0] = 69, s.writeInt32BE(i, 1), s.write(e, 5, "utf-8"), s[n + 5] = 0, s.writeUInt32BE(t, s.length - 4), s;
      }, "execute"), Oc = a((r, e) => {
        let t = p.allocUnsafe(16);
        return t.writeInt32BE(
          16,
          0
        ), t.writeInt16BE(1234, 4), t.writeInt16BE(5678, 6), t.writeInt32BE(r, 8), t.writeInt32BE(e, 12), t;
      }, "cancel"), pn = a((r, e) => {
        let n = 4 + p.byteLength(e) + 1, i = p.allocUnsafe(1 + n);
        return i[0] = r, i.writeInt32BE(n, 1), i.write(e, 5, "utf-8"), i[n] = 0, i;
      }, "cstringMessage"), Uc = L.addCString("P").flush(68), Qc = L.addCString("S").flush(68), Dc = a((r) => r.name ? pn(68, `${r.type}${r.name || ""}`) : r.type === "P" ? Uc : Qc, "describe"), qc = a((r) => {
        let e = `${r.type}${r.name || ""}`;
        return pn(67, e);
      }, "close"), Nc = a((r) => L.add(r).flush(100), "copyData"), Wc = a((r) => pn(
        102,
        r
      ), "copyFail"), Ft = a((r) => p.from([r, 0, 0, 0, 4]), "codeOnlyBuffer"), jc = Ft(72), Hc = Ft(83), $c = Ft(88), Gc = Ft(99), Vc = {
        startup: Cc,
        password: Tc,
        requestSsl: _c,
        sendSASLInitialResponseMessage: Ic,
        sendSCRAMClientFinalMessage: Pc,
        query: Rc,
        parse: Lc,
        bind: Fc,
        execute: kc,
        describe: Dc,
        close: qc,
        flush: a(() => jc, "flush"),
        sync: a(() => Hc, "sync"),
        end: a(() => $c, "end"),
        copyData: Nc,
        copyDone: a(() => Gc, "copyDone"),
        copyFail: Wc,
        cancel: Oc
      };
      Mt.serialize = Vc;
    });
    Ks = T((kt) => {
      "use strict";
      h();
      Object.defineProperty(kt, "__esModule", { value: true });
      kt.BufferReader = void 0;
      var mn = class mn {
        static {
          __name(this, "mn");
        }
        constructor(e = 0) {
          this.offset = e, this.buffer = p.allocUnsafe(0), this.encoding = "utf-8";
        }
        setBuffer(e, t) {
          this.offset = e, this.buffer = t;
        }
        int16() {
          let e = this.buffer.readInt16BE(this.offset);
          return this.offset += 2, e;
        }
        byte() {
          let e = this.buffer[this.offset];
          return this.offset++, e;
        }
        int32() {
          let e = this.buffer.readInt32BE(
            this.offset
          );
          return this.offset += 4, e;
        }
        uint32() {
          let e = this.buffer.readUInt32BE(this.offset);
          return this.offset += 4, e;
        }
        string(e) {
          let t = this.buffer.toString(this.encoding, this.offset, this.offset + e);
          return this.offset += e, t;
        }
        cstring() {
          let e = this.offset, t = e;
          for (; this.buffer[t++]; ) ;
          return this.offset = t, this.buffer.toString(this.encoding, e, t - 1);
        }
        bytes(e) {
          let t = this.buffer.slice(this.offset, this.offset + e);
          return this.offset += e, t;
        }
      };
      a(mn, "BufferReader");
      var yn = mn;
      kt.BufferReader = yn;
    });
    Xs = T((Ot) => {
      "use strict";
      h();
      Object.defineProperty(Ot, "__esModule", { value: true });
      Ot.Parser = void 0;
      var F = ln(), zc = Ks(), wn = 1, Kc = 4, Ys = wn + Kc, Z = -1, gn = p.allocUnsafe(0), xn = class xn {
        static {
          __name(this, "xn");
        }
        constructor(e) {
          if (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0, this.reader = new zc.BufferReader(), e?.mode === "binary") throw new Error(
            "Binary mode not supported yet"
          );
          this.mode = e?.mode || "text";
        }
        parse(e, t) {
          this.mergeBuffer(e);
          let n = this.bufferOffset + this.bufferLength, i = this.bufferOffset;
          for (; i + Ys <= n; ) {
            let s = this.buffer[i], o = this.buffer.readUInt32BE(i + wn), u = wn + o;
            if (u + i <= n) {
              let c = this.handlePacket(i + Ys, s, o, this.buffer);
              t(c), i += u;
            } else break;
          }
          i === n ? (this.buffer = gn, this.bufferLength = 0, this.bufferOffset = 0) : (this.bufferLength = n - i, this.bufferOffset = i);
        }
        mergeBuffer(e) {
          if (this.bufferLength > 0) {
            let t = this.bufferLength + e.byteLength;
            if (t + this.bufferOffset > this.buffer.byteLength) {
              let i;
              if (t <= this.buffer.byteLength && this.bufferOffset >= this.bufferLength) i = this.buffer;
              else {
                let s = this.buffer.byteLength * 2;
                for (; t >= s; ) s *= 2;
                i = p.allocUnsafe(s);
              }
              this.buffer.copy(i, 0, this.bufferOffset, this.bufferOffset + this.bufferLength), this.buffer = i, this.bufferOffset = 0;
            }
            e.copy(
              this.buffer,
              this.bufferOffset + this.bufferLength
            ), this.bufferLength = t;
          } else this.buffer = e, this.bufferOffset = 0, this.bufferLength = e.byteLength;
        }
        handlePacket(e, t, n, i) {
          let { reader: s } = this;
          s.setBuffer(e, i);
          let o;
          switch (t) {
            case 50:
              o = F.bindComplete;
              break;
            case 49:
              o = F.parseComplete;
              break;
            case 51:
              o = F.closeComplete;
              break;
            case 110:
              o = F.noData;
              break;
            case 115:
              o = F.portalSuspended;
              break;
            case 99:
              o = F.copyDone;
              break;
            case 87:
              o = F.replicationStart;
              break;
            case 73:
              o = F.emptyQuery;
              break;
            case 68:
              o = sl(s);
              break;
            case 67:
              o = Zc(s);
              break;
            case 90:
              o = Yc(s);
              break;
            case 65:
              o = tl(s);
              break;
            case 82:
              o = ul(s, n);
              break;
            case 83:
              o = ol(s);
              break;
            case 75:
              o = al(s);
              break;
            case 69:
              o = Zs(s, "error");
              break;
            case 78:
              o = Zs(s, "notice");
              break;
            case 84:
              o = rl(s);
              break;
            case 116:
              o = il(s);
              break;
            case 71:
              o = Xc(
                s
              );
              break;
            case 72:
              o = el(s);
              break;
            case 100:
              o = Jc(s, n);
              break;
            default:
              return new F.DatabaseError("received invalid response: " + t.toString(16), n, "error");
          }
          return s.setBuffer(0, gn), o.length = n, o;
        }
      };
      a(xn, "Parser");
      var bn = xn;
      Ot.Parser = bn;
      var Yc = a((r) => {
        let e = r.string(1);
        return new F.ReadyForQueryMessage(Z, e);
      }, "parseReadyForQueryMessage"), Zc = a((r) => {
        let e = r.cstring();
        return new F.CommandCompleteMessage(Z, e);
      }, "parseCommandCompleteMessage"), Jc = a((r, e) => {
        let t = r.bytes(e - 4);
        return new F.CopyDataMessage(Z, t);
      }, "parseCopyData"), Xc = a((r) => Js(r, "copyInResponse"), "parseCopyInMessage"), el = a((r) => Js(r, "copyOutResponse"), "parseCopyOutMessage"), Js = a((r, e) => {
        let t = r.byte() !== 0, n = r.int16(), i = new F.CopyResponse(Z, e, t, n);
        for (let s = 0; s < n; s++) i.columnTypes[s] = r.int16();
        return i;
      }, "parseCopyMessage"), tl = a((r) => {
        let e = r.int32(), t = r.cstring(), n = r.cstring();
        return new F.NotificationResponseMessage(Z, e, t, n);
      }, "parseNotificationMessage"), rl = a((r) => {
        let e = r.int16(), t = new F.RowDescriptionMessage(Z, e);
        for (let n = 0; n < e; n++) t.fields[n] = nl(r);
        return t;
      }, "parseRowDescriptionMessage"), nl = a((r) => {
        let e = r.cstring(), t = r.uint32(), n = r.int16(), i = r.uint32(), s = r.int16(), o = r.int32(), u = r.int16() === 0 ? "text" : "binary";
        return new F.Field(e, t, n, i, s, o, u);
      }, "parseField"), il = a((r) => {
        let e = r.int16(), t = new F.ParameterDescriptionMessage(Z, e);
        for (let n = 0; n < e; n++) t.dataTypeIDs[n] = r.uint32();
        return t;
      }, "parseParameterDescriptionMessage"), sl = a((r) => {
        let e = r.int16(), t = new Array(e);
        for (let n = 0; n < e; n++) {
          let i = r.int32();
          t[n] = i === -1 ? null : r.string(i);
        }
        return new F.DataRowMessage(Z, t);
      }, "parseDataRowMessage"), ol = a((r) => {
        let e = r.cstring(), t = r.cstring();
        return new F.ParameterStatusMessage(Z, e, t);
      }, "parseParameterStatusMessage"), al = a((r) => {
        let e = r.int32(), t = r.int32();
        return new F.BackendKeyDataMessage(
          Z,
          e,
          t
        );
      }, "parseBackendKeyData"), ul = a((r, e) => {
        let t = r.int32(), n = { name: "authenticationOk", length: e };
        switch (t) {
          case 0:
            break;
          case 3:
            n.length === 8 && (n.name = "authenticationCleartextPassword");
            break;
          case 5:
            if (n.length === 12) {
              n.name = "authenticationMD5Password";
              let i = r.bytes(4);
              return new F.AuthenticationMD5Password(Z, i);
            }
            break;
          case 10:
            {
              n.name = "authenticationSASL", n.mechanisms = [];
              let i;
              do
                i = r.cstring(), i && n.mechanisms.push(i);
              while (i);
            }
            break;
          case 11:
            n.name = "authenticationSASLContinue", n.data = r.string(e - 8);
            break;
          case 12:
            n.name = "authenticationSASLFinal", n.data = r.string(e - 8);
            break;
          default:
            throw new Error("Unknown authenticationOk message type " + t);
        }
        return n;
      }, "parseAuthenticationResponse"), Zs = a((r, e) => {
        let t = {}, n = r.string(1);
        for (; n !== "\0"; ) t[n] = r.cstring(), n = r.string(1);
        let i = t.M, s = e === "notice" ? new F.NoticeMessage(Z, i) : new F.DatabaseError(
          i,
          Z,
          e
        );
        return s.severity = t.S, s.code = t.C, s.detail = t.D, s.hint = t.H, s.position = t.P, s.internalPosition = t.p, s.internalQuery = t.q, s.where = t.W, s.schema = t.s, s.table = t.t, s.column = t.c, s.dataType = t.d, s.constraint = t.n, s.file = t.F, s.line = t.L, s.routine = t.R, s;
      }, "parseErrorMessage");
    });
    vn = T((_e) => {
      "use strict";
      h();
      Object.defineProperty(_e, "__esModule", { value: true });
      _e.DatabaseError = _e.serialize = void 0;
      _e.parse = hl;
      var cl = ln();
      Object.defineProperty(_e, "DatabaseError", { enumerable: true, get: a(
        function() {
          return cl.DatabaseError;
        },
        "get"
      ) });
      var ll = zs();
      Object.defineProperty(_e, "serialize", {
        enumerable: true,
        get: a(function() {
          return ll.serialize;
        }, "get")
      });
      var fl = Xs();
      function hl(r, e) {
        let t = new fl.Parser();
        return r.on("data", (n) => t.parse(n, e)), new Promise((n) => r.on("end", () => n()));
      }
      __name(hl, "hl");
      a(hl, "parse");
    });
    eo = {};
    se(eo, { connect: /* @__PURE__ */ __name(() => dl, "connect") });
    __name(dl, "dl");
    to = V(
      () => {
        "use strict";
        h();
        a(dl, "connect");
      }
    );
    An = T((Dd, io) => {
      "use strict";
      h();
      var ro = (Ge(), O(Ti)), pl = ve().EventEmitter, { parse: yl, serialize: Q } = vn(), no = Q.flush(), ml = Q.sync(), gl = Q.end(), En = class En extends pl {
        static {
          __name(this, "En");
        }
        constructor(e) {
          super(), e = e || {}, this.stream = e.stream || new ro.Socket(), this._keepAlive = e.keepAlive, this._keepAliveInitialDelayMillis = e.keepAliveInitialDelayMillis, this.lastBuffer = false, this.parsedStatements = {}, this.ssl = e.ssl || false, this._ending = false, this._emitMessage = false;
          var t = this;
          this.on("newListener", function(n) {
            n === "message" && (t._emitMessage = true);
          });
        }
        connect(e, t) {
          var n = this;
          this._connecting = true, this.stream.setNoDelay(true), this.stream.connect(e, t), this.stream.once("connect", function() {
            n._keepAlive && n.stream.setKeepAlive(true, n._keepAliveInitialDelayMillis), n.emit("connect");
          });
          let i = a(function(s) {
            n._ending && (s.code === "ECONNRESET" || s.code === "EPIPE") || n.emit("error", s);
          }, "reportStreamError");
          if (this.stream.on("error", i), this.stream.on("close", function() {
            n.emit("end");
          }), !this.ssl) return this.attachListeners(
            this.stream
          );
          this.stream.once("data", function(s) {
            var o = s.toString("utf8");
            switch (o) {
              case "S":
                break;
              case "N":
                return n.stream.end(), n.emit("error", new Error("The server does not support SSL connections"));
              default:
                return n.stream.end(), n.emit("error", new Error("There was an error establishing an SSL connection"));
            }
            var u = (to(), O(eo));
            let c = { socket: n.stream };
            n.ssl !== true && (Object.assign(c, n.ssl), "key" in n.ssl && (c.key = n.ssl.key)), ro.isIP(t) === 0 && (c.servername = t);
            try {
              n.stream = u.connect(c);
            } catch (l) {
              return n.emit(
                "error",
                l
              );
            }
            n.attachListeners(n.stream), n.stream.on("error", i), n.emit("sslconnect");
          });
        }
        attachListeners(e) {
          e.on(
            "end",
            () => {
              this.emit("end");
            }
          ), yl(e, (t) => {
            var n = t.name === "error" ? "errorMessage" : t.name;
            this._emitMessage && this.emit("message", t), this.emit(n, t);
          });
        }
        requestSsl() {
          this.stream.write(Q.requestSsl());
        }
        startup(e) {
          this.stream.write(Q.startup(e));
        }
        cancel(e, t) {
          this._send(Q.cancel(e, t));
        }
        password(e) {
          this._send(Q.password(e));
        }
        sendSASLInitialResponseMessage(e, t) {
          this._send(Q.sendSASLInitialResponseMessage(e, t));
        }
        sendSCRAMClientFinalMessage(e) {
          this._send(Q.sendSCRAMClientFinalMessage(
            e
          ));
        }
        _send(e) {
          return this.stream.writable ? this.stream.write(e) : false;
        }
        query(e) {
          this._send(Q.query(e));
        }
        parse(e) {
          this._send(Q.parse(e));
        }
        bind(e) {
          this._send(Q.bind(e));
        }
        execute(e) {
          this._send(Q.execute(e));
        }
        flush() {
          this.stream.writable && this.stream.write(no);
        }
        sync() {
          this._ending = true, this._send(no), this._send(ml);
        }
        ref() {
          this.stream.ref();
        }
        unref() {
          this.stream.unref();
        }
        end() {
          if (this._ending = true, !this._connecting || !this.stream.writable) {
            this.stream.end();
            return;
          }
          return this.stream.write(gl, () => {
            this.stream.end();
          });
        }
        close(e) {
          this._send(Q.close(e));
        }
        describe(e) {
          this._send(Q.describe(e));
        }
        sendCopyFromChunk(e) {
          this._send(Q.copyData(e));
        }
        endCopyFrom() {
          this._send(Q.copyDone());
        }
        sendCopyFail(e) {
          this._send(Q.copyFail(e));
        }
      };
      a(En, "Connection");
      var Sn = En;
      io.exports = Sn;
    });
    ao = T((jd, oo) => {
      "use strict";
      h();
      var wl = ve().EventEmitter, Wd = (it(), O(nt)), bl = rt(), Cn = bs(), xl = Rs(), vl = _t(), Sl = Lt(), so = $s(), El = tt(), Al = An(), _n = class _n extends wl {
        static {
          __name(this, "_n");
        }
        constructor(e) {
          super(), this.connectionParameters = new Sl(e), this.user = this.connectionParameters.user, this.database = this.connectionParameters.database, this.port = this.connectionParameters.port, this.host = this.connectionParameters.host, Object.defineProperty(
            this,
            "password",
            { configurable: true, enumerable: false, writable: true, value: this.connectionParameters.password }
          ), this.replication = this.connectionParameters.replication;
          var t = e || {};
          this._Promise = t.Promise || b.Promise, this._types = new vl(t.types), this._ending = false, this._connecting = false, this._connected = false, this._connectionError = false, this._queryable = true, this.connection = t.connection || new Al({ stream: t.stream, ssl: this.connectionParameters.ssl, keepAlive: t.keepAlive || false, keepAliveInitialDelayMillis: t.keepAliveInitialDelayMillis || 0, encoding: this.connectionParameters.client_encoding || "utf8" }), this.queryQueue = [], this.binary = t.binary || El.binary, this.processID = null, this.secretKey = null, this.ssl = this.connectionParameters.ssl || false, this.ssl && this.ssl.key && Object.defineProperty(this.ssl, "key", { enumerable: false }), this._connectionTimeoutMillis = t.connectionTimeoutMillis || 0;
        }
        _errorAllQueries(e) {
          let t = a((n) => {
            m.nextTick(() => {
              n.handleError(e, this.connection);
            });
          }, "enqueueError");
          this.activeQuery && (t(this.activeQuery), this.activeQuery = null), this.queryQueue.forEach(t), this.queryQueue.length = 0;
        }
        _connect(e) {
          var t = this, n = this.connection;
          if (this._connectionCallback = e, this._connecting || this._connected) {
            let i = new Error("Client has already been connected. You cannot reuse a client.");
            m.nextTick(
              () => {
                e(i);
              }
            );
            return;
          }
          this._connecting = true, this.connectionTimeoutHandle, this._connectionTimeoutMillis > 0 && (this.connectionTimeoutHandle = setTimeout(() => {
            n._ending = true, n.stream.destroy(new Error("timeout expired"));
          }, this._connectionTimeoutMillis)), this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
            t.ssl ? n.requestSsl() : n.startup(t.getStartupConf());
          }), n.on("sslconnect", function() {
            n.startup(t.getStartupConf());
          }), this._attachListeners(
            n
          ), n.once("end", () => {
            let i = this._ending ? new Error("Connection terminated") : new Error("Connection terminated unexpectedly");
            clearTimeout(this.connectionTimeoutHandle), this._errorAllQueries(i), this._ending || (this._connecting && !this._connectionError ? this._connectionCallback ? this._connectionCallback(i) : this._handleErrorEvent(i) : this._connectionError || this._handleErrorEvent(i)), m.nextTick(() => {
              this.emit("end");
            });
          });
        }
        connect(e) {
          if (e) {
            this._connect(e);
            return;
          }
          return new this._Promise((t, n) => {
            this._connect((i) => {
              i ? n(i) : t();
            });
          });
        }
        _attachListeners(e) {
          e.on("authenticationCleartextPassword", this._handleAuthCleartextPassword.bind(this)), e.on("authenticationMD5Password", this._handleAuthMD5Password.bind(this)), e.on("authenticationSASL", this._handleAuthSASL.bind(this)), e.on("authenticationSASLContinue", this._handleAuthSASLContinue.bind(this)), e.on("authenticationSASLFinal", this._handleAuthSASLFinal.bind(this)), e.on("backendKeyData", this._handleBackendKeyData.bind(this)), e.on("error", this._handleErrorEvent.bind(this)), e.on("errorMessage", this._handleErrorMessage.bind(this)), e.on("readyForQuery", this._handleReadyForQuery.bind(this)), e.on("notice", this._handleNotice.bind(this)), e.on("rowDescription", this._handleRowDescription.bind(this)), e.on("dataRow", this._handleDataRow.bind(this)), e.on("portalSuspended", this._handlePortalSuspended.bind(
            this
          )), e.on("emptyQuery", this._handleEmptyQuery.bind(this)), e.on("commandComplete", this._handleCommandComplete.bind(this)), e.on("parseComplete", this._handleParseComplete.bind(this)), e.on("copyInResponse", this._handleCopyInResponse.bind(this)), e.on("copyData", this._handleCopyData.bind(this)), e.on("notification", this._handleNotification.bind(this));
        }
        _checkPgPass(e) {
          let t = this.connection;
          typeof this.password == "function" ? this._Promise.resolve().then(() => this.password()).then((n) => {
            if (n !== void 0) {
              if (typeof n != "string") {
                t.emit("error", new TypeError(
                  "Password must be a string"
                ));
                return;
              }
              this.connectionParameters.password = this.password = n;
            } else this.connectionParameters.password = this.password = null;
            e();
          }).catch((n) => {
            t.emit("error", n);
          }) : this.password !== null ? e() : xl(
            this.connectionParameters,
            (n) => {
              n !== void 0 && (this.connectionParameters.password = this.password = n), e();
            }
          );
        }
        _handleAuthCleartextPassword(e) {
          this._checkPgPass(() => {
            this.connection.password(this.password);
          });
        }
        _handleAuthMD5Password(e) {
          this._checkPgPass(
            () => {
              let t = bl.postgresMd5PasswordHash(this.user, this.password, e.salt);
              this.connection.password(t);
            }
          );
        }
        _handleAuthSASL(e) {
          this._checkPgPass(() => {
            this.saslSession = Cn.startSession(e.mechanisms), this.connection.sendSASLInitialResponseMessage(
              this.saslSession.mechanism,
              this.saslSession.response
            );
          });
        }
        _handleAuthSASLContinue(e) {
          Cn.continueSession(
            this.saslSession,
            this.password,
            e.data
          ), this.connection.sendSCRAMClientFinalMessage(this.saslSession.response);
        }
        _handleAuthSASLFinal(e) {
          Cn.finalizeSession(this.saslSession, e.data), this.saslSession = null;
        }
        _handleBackendKeyData(e) {
          this.processID = e.processID, this.secretKey = e.secretKey;
        }
        _handleReadyForQuery(e) {
          this._connecting && (this._connecting = false, this._connected = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback && (this._connectionCallback(null, this), this._connectionCallback = null), this.emit("connect"));
          let { activeQuery: t } = this;
          this.activeQuery = null, this.readyForQuery = true, t && t.handleReadyForQuery(this.connection), this._pulseQueryQueue();
        }
        _handleErrorWhileConnecting(e) {
          if (!this._connectionError) {
            if (this._connectionError = true, clearTimeout(this.connectionTimeoutHandle), this._connectionCallback) return this._connectionCallback(e);
            this.emit("error", e);
          }
        }
        _handleErrorEvent(e) {
          if (this._connecting) return this._handleErrorWhileConnecting(e);
          this._queryable = false, this._errorAllQueries(e), this.emit("error", e);
        }
        _handleErrorMessage(e) {
          if (this._connecting) return this._handleErrorWhileConnecting(e);
          let t = this.activeQuery;
          if (!t) {
            this._handleErrorEvent(e);
            return;
          }
          this.activeQuery = null, t.handleError(
            e,
            this.connection
          );
        }
        _handleRowDescription(e) {
          this.activeQuery.handleRowDescription(e);
        }
        _handleDataRow(e) {
          this.activeQuery.handleDataRow(e);
        }
        _handlePortalSuspended(e) {
          this.activeQuery.handlePortalSuspended(this.connection);
        }
        _handleEmptyQuery(e) {
          this.activeQuery.handleEmptyQuery(this.connection);
        }
        _handleCommandComplete(e) {
          this.activeQuery.handleCommandComplete(e, this.connection);
        }
        _handleParseComplete(e) {
          this.activeQuery.name && (this.connection.parsedStatements[this.activeQuery.name] = this.activeQuery.text);
        }
        _handleCopyInResponse(e) {
          this.activeQuery.handleCopyInResponse(this.connection);
        }
        _handleCopyData(e) {
          this.activeQuery.handleCopyData(
            e,
            this.connection
          );
        }
        _handleNotification(e) {
          this.emit("notification", e);
        }
        _handleNotice(e) {
          this.emit("notice", e);
        }
        getStartupConf() {
          var e = this.connectionParameters, t = { user: e.user, database: e.database }, n = e.application_name || e.fallback_application_name;
          return n && (t.application_name = n), e.replication && (t.replication = "" + e.replication), e.statement_timeout && (t.statement_timeout = String(parseInt(e.statement_timeout, 10))), e.lock_timeout && (t.lock_timeout = String(parseInt(e.lock_timeout, 10))), e.idle_in_transaction_session_timeout && (t.idle_in_transaction_session_timeout = String(parseInt(e.idle_in_transaction_session_timeout, 10))), e.options && (t.options = e.options), t;
        }
        cancel(e, t) {
          if (e.activeQuery === t) {
            var n = this.connection;
            this.host && this.host.indexOf("/") === 0 ? n.connect(this.host + "/.s.PGSQL." + this.port) : n.connect(this.port, this.host), n.on("connect", function() {
              n.cancel(
                e.processID,
                e.secretKey
              );
            });
          } else e.queryQueue.indexOf(t) !== -1 && e.queryQueue.splice(e.queryQueue.indexOf(t), 1);
        }
        setTypeParser(e, t, n) {
          return this._types.setTypeParser(e, t, n);
        }
        getTypeParser(e, t) {
          return this._types.getTypeParser(e, t);
        }
        escapeIdentifier(e) {
          return '"' + e.replace(/"/g, '""') + '"';
        }
        escapeLiteral(e) {
          for (var t = false, n = "'", i = 0; i < e.length; i++) {
            var s = e[i];
            s === "'" ? n += s + s : s === "\\" ? (n += s + s, t = true) : n += s;
          }
          return n += "'", t === true && (n = " E" + n), n;
        }
        _pulseQueryQueue() {
          if (this.readyForQuery === true) if (this.activeQuery = this.queryQueue.shift(), this.activeQuery) {
            this.readyForQuery = false, this.hasExecuted = true;
            let e = this.activeQuery.submit(this.connection);
            e && m.nextTick(() => {
              this.activeQuery.handleError(e, this.connection), this.readyForQuery = true, this._pulseQueryQueue();
            });
          } else this.hasExecuted && (this.activeQuery = null, this.emit("drain"));
        }
        query(e, t, n) {
          var i, s, o, u, c;
          if (e == null) throw new TypeError(
            "Client was passed a null or undefined query"
          );
          return typeof e.submit == "function" ? (o = e.query_timeout || this.connectionParameters.query_timeout, s = i = e, typeof t == "function" && (i.callback = i.callback || t)) : (o = this.connectionParameters.query_timeout, i = new so(e, t, n), i.callback || (s = new this._Promise((l, f2) => {
            i.callback = (y, g) => y ? f2(y) : l(g);
          }))), o && (c = i.callback, u = setTimeout(() => {
            var l = new Error("Query read timeout");
            m.nextTick(
              () => {
                i.handleError(l, this.connection);
              }
            ), c(l), i.callback = () => {
            };
            var f2 = this.queryQueue.indexOf(i);
            f2 > -1 && this.queryQueue.splice(f2, 1), this._pulseQueryQueue();
          }, o), i.callback = (l, f2) => {
            clearTimeout(u), c(l, f2);
          }), this.binary && !i.binary && (i.binary = true), i._result && !i._result._types && (i._result._types = this._types), this._queryable ? this._ending ? (m.nextTick(() => {
            i.handleError(new Error("Client was closed and is not queryable"), this.connection);
          }), s) : (this.queryQueue.push(i), this._pulseQueryQueue(), s) : (m.nextTick(() => {
            i.handleError(new Error("Client has encountered a connection error and is not queryable"), this.connection);
          }), s);
        }
        ref() {
          this.connection.ref();
        }
        unref() {
          this.connection.unref();
        }
        end(e) {
          if (this._ending = true, !this.connection._connecting) if (e) e();
          else return this._Promise.resolve();
          if (this.activeQuery || !this._queryable ? this.connection.stream.destroy() : this.connection.end(), e) this.connection.once("end", e);
          else return new this._Promise((t) => {
            this.connection.once("end", t);
          });
        }
      };
      a(_n, "Client");
      var Ut = _n;
      Ut.Query = so;
      oo.exports = Ut;
    });
    fo = T((Gd, lo) => {
      "use strict";
      h();
      var Cl = ve().EventEmitter, uo = a(function() {
      }, "NOOP"), co = a((r, e) => {
        let t = r.findIndex(e);
        return t === -1 ? void 0 : r.splice(t, 1)[0];
      }, "removeWhere"), Pn = class Pn {
        static {
          __name(this, "Pn");
        }
        constructor(e, t, n) {
          this.client = e, this.idleListener = t, this.timeoutId = n;
        }
      };
      a(Pn, "IdleItem");
      var Tn = Pn, Rn = class Rn {
        static {
          __name(this, "Rn");
        }
        constructor(e) {
          this.callback = e;
        }
      };
      a(Rn, "PendingItem");
      var qe = Rn;
      function _l() {
        throw new Error("Release called on client which has already been released to the pool.");
      }
      __name(_l, "_l");
      a(_l, "throwOnDoubleRelease");
      function Qt(r, e) {
        if (e)
          return { callback: e, result: void 0 };
        let t, n, i = a(function(o, u) {
          o ? t(o) : n(u);
        }, "cb"), s = new r(function(o, u) {
          n = o, t = u;
        }).catch((o) => {
          throw Error.captureStackTrace(o), o;
        });
        return { callback: i, result: s };
      }
      __name(Qt, "Qt");
      a(Qt, "promisify");
      function Tl(r, e) {
        return a(/* @__PURE__ */ __name(function t(n) {
          n.client = e, e.removeListener("error", t), e.on("error", () => {
            r.log(
              "additional client error after disconnection due to error",
              n
            );
          }), r._remove(e), r.emit("error", n, e);
        }, "t"), "idleListener");
      }
      __name(Tl, "Tl");
      a(Tl, "makeIdleListener");
      var Ln = class Ln extends Cl {
        static {
          __name(this, "Ln");
        }
        constructor(e, t) {
          super(), this.options = Object.assign({}, e), e != null && "password" in e && Object.defineProperty(this.options, "password", {
            configurable: true,
            enumerable: false,
            writable: true,
            value: e.password
          }), e != null && e.ssl && e.ssl.key && Object.defineProperty(this.options.ssl, "key", { enumerable: false }), this.options.max = this.options.max || this.options.poolSize || 10, this.options.min = this.options.min || 0, this.options.maxUses = this.options.maxUses || 1 / 0, this.options.allowExitOnIdle = this.options.allowExitOnIdle || false, this.options.maxLifetimeSeconds = this.options.maxLifetimeSeconds || 0, this.log = this.options.log || function() {
          }, this.Client = this.options.Client || t || ot().Client, this.Promise = this.options.Promise || b.Promise, typeof this.options.idleTimeoutMillis > "u" && (this.options.idleTimeoutMillis = 1e4), this._clients = [], this._idle = [], this._expired = /* @__PURE__ */ new WeakSet(), this._pendingQueue = [], this._endCallback = void 0, this.ending = false, this.ended = false;
        }
        _isFull() {
          return this._clients.length >= this.options.max;
        }
        _isAboveMin() {
          return this._clients.length > this.options.min;
        }
        _pulseQueue() {
          if (this.log("pulse queue"), this.ended) {
            this.log("pulse queue ended");
            return;
          }
          if (this.ending) {
            this.log("pulse queue on ending"), this._idle.length && this._idle.slice().map((t) => {
              this._remove(t.client);
            }), this._clients.length || (this.ended = true, this._endCallback());
            return;
          }
          if (!this._pendingQueue.length) {
            this.log("no queued requests");
            return;
          }
          if (!this._idle.length && this._isFull()) return;
          let e = this._pendingQueue.shift();
          if (this._idle.length) {
            let t = this._idle.pop();
            clearTimeout(
              t.timeoutId
            );
            let n = t.client;
            n.ref && n.ref();
            let i = t.idleListener;
            return this._acquireClient(n, e, i, false);
          }
          if (!this._isFull()) return this.newClient(e);
          throw new Error("unexpected condition");
        }
        _remove(e) {
          let t = co(
            this._idle,
            (n) => n.client === e
          );
          t !== void 0 && clearTimeout(t.timeoutId), this._clients = this._clients.filter(
            (n) => n !== e
          ), e.end(), this.emit("remove", e);
        }
        connect(e) {
          if (this.ending) {
            let i = new Error("Cannot use a pool after calling end on the pool");
            return e ? e(i) : this.Promise.reject(i);
          }
          let t = Qt(this.Promise, e), n = t.result;
          if (this._isFull() || this._idle.length) {
            if (this._idle.length && m.nextTick(() => this._pulseQueue()), !this.options.connectionTimeoutMillis) return this._pendingQueue.push(new qe(t.callback)), n;
            let i = a((u, c, l) => {
              clearTimeout(o), t.callback(u, c, l);
            }, "queueCallback"), s = new qe(i), o = setTimeout(() => {
              co(
                this._pendingQueue,
                (u) => u.callback === i
              ), s.timedOut = true, t.callback(new Error("timeout exceeded when trying to connect"));
            }, this.options.connectionTimeoutMillis);
            return o.unref && o.unref(), this._pendingQueue.push(s), n;
          }
          return this.newClient(new qe(t.callback)), n;
        }
        newClient(e) {
          let t = new this.Client(this.options);
          this._clients.push(
            t
          );
          let n = Tl(this, t);
          this.log("checking client timeout");
          let i, s = false;
          this.options.connectionTimeoutMillis && (i = setTimeout(() => {
            this.log("ending client due to timeout"), s = true, t.connection ? t.connection.stream.destroy() : t.end();
          }, this.options.connectionTimeoutMillis)), this.log("connecting new client"), t.connect((o) => {
            if (i && clearTimeout(i), t.on("error", n), o) this.log("client failed to connect", o), this._clients = this._clients.filter((u) => u !== t), s && (o = new Error("Connection terminated due to connection timeout", { cause: o })), this._pulseQueue(), e.timedOut || e.callback(o, void 0, uo);
            else {
              if (this.log("new client connected"), this.options.maxLifetimeSeconds !== 0) {
                let u = setTimeout(() => {
                  this.log("ending client due to expired lifetime"), this._expired.add(t), this._idle.findIndex((l) => l.client === t) !== -1 && this._acquireClient(
                    t,
                    new qe((l, f2, y) => y()),
                    n,
                    false
                  );
                }, this.options.maxLifetimeSeconds * 1e3);
                u.unref(), t.once("end", () => clearTimeout(u));
              }
              return this._acquireClient(t, e, n, true);
            }
          });
        }
        _acquireClient(e, t, n, i) {
          i && this.emit("connect", e), this.emit("acquire", e), e.release = this._releaseOnce(e, n), e.removeListener("error", n), t.timedOut ? i && this.options.verify ? this.options.verify(e, e.release) : e.release() : i && this.options.verify ? this.options.verify(e, (s) => {
            if (s) return e.release(s), t.callback(s, void 0, uo);
            t.callback(void 0, e, e.release);
          }) : t.callback(void 0, e, e.release);
        }
        _releaseOnce(e, t) {
          let n = false;
          return (i) => {
            n && _l(), n = true, this._release(e, t, i);
          };
        }
        _release(e, t, n) {
          if (e.on("error", t), e._poolUseCount = (e._poolUseCount || 0) + 1, this.emit("release", n, e), n || this.ending || !e._queryable || e._ending || e._poolUseCount >= this.options.maxUses) {
            e._poolUseCount >= this.options.maxUses && this.log("remove expended client"), this._remove(e), this._pulseQueue();
            return;
          }
          if (this._expired.has(e)) {
            this.log("remove expired client"), this._expired.delete(e), this._remove(e), this._pulseQueue();
            return;
          }
          let s;
          this.options.idleTimeoutMillis && this._isAboveMin() && (s = setTimeout(() => {
            this.log("remove idle client"), this._remove(e);
          }, this.options.idleTimeoutMillis), this.options.allowExitOnIdle && s.unref()), this.options.allowExitOnIdle && e.unref(), this._idle.push(new Tn(
            e,
            t,
            s
          )), this._pulseQueue();
        }
        query(e, t, n) {
          if (typeof e == "function") {
            let s = Qt(this.Promise, e);
            return x(function() {
              return s.callback(new Error("Passing a function as the first parameter to pool.query is not supported"));
            }), s.result;
          }
          typeof t == "function" && (n = t, t = void 0);
          let i = Qt(this.Promise, n);
          return n = i.callback, this.connect((s, o) => {
            if (s) return n(s);
            let u = false, c = a((l) => {
              u || (u = true, o.release(l), n(l));
            }, "onError");
            o.once("error", c), this.log("dispatching query");
            try {
              o.query(e, t, (l, f2) => {
                if (this.log("query dispatched"), o.removeListener(
                  "error",
                  c
                ), !u) return u = true, o.release(l), l ? n(l) : n(void 0, f2);
              });
            } catch (l) {
              return o.release(l), n(l);
            }
          }), i.result;
        }
        end(e) {
          if (this.log("ending"), this.ending) {
            let n = new Error("Called end on pool more than once");
            return e ? e(n) : this.Promise.reject(n);
          }
          this.ending = true;
          let t = Qt(this.Promise, e);
          return this._endCallback = t.callback, this._pulseQueue(), t.result;
        }
        get waitingCount() {
          return this._pendingQueue.length;
        }
        get idleCount() {
          return this._idle.length;
        }
        get expiredCount() {
          return this._clients.reduce((e, t) => e + (this._expired.has(t) ? 1 : 0), 0);
        }
        get totalCount() {
          return this._clients.length;
        }
      };
      a(Ln, "Pool");
      var In = Ln;
      lo.exports = In;
    });
    ho = {};
    se(ho, { default: /* @__PURE__ */ __name(() => Il, "default") });
    po = V(() => {
      "use strict";
      h();
      Il = {};
    });
    yo = T((Yd, Pl) => {
      Pl.exports = { name: "pg", version: "8.8.0", description: "PostgreSQL client - pure javascript & libpq with the same API", keywords: [
        "database",
        "libpq",
        "pg",
        "postgre",
        "postgres",
        "postgresql",
        "rdbms"
      ], homepage: "https://github.com/brianc/node-postgres", repository: { type: "git", url: "git://github.com/brianc/node-postgres.git", directory: "packages/pg" }, author: "Brian Carlson <brian.m.carlson@gmail.com>", main: "./lib", dependencies: { "buffer-writer": "2.0.0", "packet-reader": "1.0.0", "pg-connection-string": "^2.5.0", "pg-pool": "^3.5.2", "pg-protocol": "^1.5.0", "pg-types": "^2.1.0", pgpass: "1.x" }, devDependencies: {
        async: "2.6.4",
        bluebird: "3.5.2",
        co: "4.6.0",
        "pg-copy-streams": "0.3.0"
      }, peerDependencies: { "pg-native": ">=3.0.1" }, peerDependenciesMeta: { "pg-native": { optional: true } }, scripts: { test: "make test-all" }, files: ["lib", "SPONSORS.md"], license: "MIT", engines: { node: ">= 8.0.0" }, gitHead: "c99fb2c127ddf8d712500db2c7b9a5491a178655" };
    });
    wo = T((Zd, go) => {
      "use strict";
      h();
      var mo = ve().EventEmitter, Rl = (it(), O(nt)), Bn = rt(), Ne = go.exports = function(r, e, t) {
        mo.call(this), r = Bn.normalizeQueryConfig(r, e, t), this.text = r.text, this.values = r.values, this.name = r.name, this.callback = r.callback, this.state = "new", this._arrayMode = r.rowMode === "array", this._emitRowEvents = false, this.on("newListener", function(n) {
          n === "row" && (this._emitRowEvents = true);
        }.bind(this));
      };
      Rl.inherits(Ne, mo);
      var Ll = { sqlState: "code", statementPosition: "position", messagePrimary: "message", context: "where", schemaName: "schema", tableName: "table", columnName: "column", dataTypeName: "dataType", constraintName: "constraint", sourceFile: "file", sourceLine: "line", sourceFunction: "routine" };
      Ne.prototype.handleError = function(r) {
        var e = this.native.pq.resultErrorFields();
        if (e) for (var t in e) {
          var n = Ll[t] || t;
          r[n] = e[t];
        }
        this.callback ? this.callback(r) : this.emit("error", r), this.state = "error";
      };
      Ne.prototype.then = function(r, e) {
        return this._getPromise().then(
          r,
          e
        );
      };
      Ne.prototype.catch = function(r) {
        return this._getPromise().catch(r);
      };
      Ne.prototype._getPromise = function() {
        return this._promise ? this._promise : (this._promise = new Promise(function(r, e) {
          this._once("end", r), this._once("error", e);
        }.bind(this)), this._promise);
      };
      Ne.prototype.submit = function(r) {
        this.state = "running";
        var e = this;
        this.native = r.native, r.native.arrayMode = this._arrayMode;
        var t = a(function(s, o, u) {
          if (r.native.arrayMode = false, x(function() {
            e.emit("_done");
          }), s) return e.handleError(s);
          e._emitRowEvents && (u.length > 1 ? o.forEach(
            (c, l) => {
              c.forEach((f2) => {
                e.emit("row", f2, u[l]);
              });
            }
          ) : o.forEach(function(c) {
            e.emit("row", c, u);
          })), e.state = "end", e.emit("end", u), e.callback && e.callback(null, u);
        }, "after");
        if (m.domain && (t = m.domain.bind(t)), this.name) {
          this.name.length > 63 && (console.error("Warning! Postgres only supports 63 characters for query names."), console.error("You supplied %s (%s)", this.name, this.name.length), console.error("This can cause conflicts and silent errors executing queries"));
          var n = (this.values || []).map(Bn.prepareValue);
          if (r.namedQueries[this.name]) {
            if (this.text && r.namedQueries[this.name] !== this.text) {
              let s = new Error(`Prepared statements must be unique - '${this.name}' was used for a different statement`);
              return t(s);
            }
            return r.native.execute(this.name, n, t);
          }
          return r.native.prepare(this.name, this.text, n.length, function(s) {
            return s ? t(s) : (r.namedQueries[e.name] = e.text, e.native.execute(e.name, n, t));
          });
        } else if (this.values) {
          if (!Array.isArray(
            this.values
          )) {
            let s = new Error("Query values must be an array");
            return t(s);
          }
          var i = this.values.map(Bn.prepareValue);
          r.native.query(this.text, i, t);
        } else r.native.query(this.text, t);
      };
    });
    So = T((tp, vo) => {
      "use strict";
      h();
      var Bl = (po(), O(ho)), Fl = _t(), ep = yo(), bo = ve().EventEmitter, Ml = (it(), O(nt)), kl = Lt(), xo = wo(), Y = vo.exports = function(r) {
        bo.call(this), r = r || {}, this._Promise = r.Promise || b.Promise, this._types = new Fl(r.types), this.native = new Bl({ types: this._types }), this._queryQueue = [], this._ending = false, this._connecting = false, this._connected = false, this._queryable = true;
        var e = this.connectionParameters = new kl(r);
        this.user = e.user, Object.defineProperty(this, "password", { configurable: true, enumerable: false, writable: true, value: e.password }), this.database = e.database, this.host = e.host, this.port = e.port, this.namedQueries = {};
      };
      Y.Query = xo;
      Ml.inherits(Y, bo);
      Y.prototype._errorAllQueries = function(r) {
        let e = a((t) => {
          m.nextTick(() => {
            t.native = this.native, t.handleError(r);
          });
        }, "enqueueError");
        this._hasActiveQuery() && (e(this._activeQuery), this._activeQuery = null), this._queryQueue.forEach(e), this._queryQueue.length = 0;
      };
      Y.prototype._connect = function(r) {
        var e = this;
        if (this._connecting) {
          m.nextTick(() => r(new Error("Client has already been connected. You cannot reuse a client.")));
          return;
        }
        this._connecting = true, this.connectionParameters.getLibpqConnectionString(function(t, n) {
          if (t) return r(t);
          e.native.connect(n, function(i) {
            if (i) return e.native.end(), r(i);
            e._connected = true, e.native.on("error", function(s) {
              e._queryable = false, e._errorAllQueries(s), e.emit("error", s);
            }), e.native.on("notification", function(s) {
              e.emit("notification", { channel: s.relname, payload: s.extra });
            }), e.emit("connect"), e._pulseQueryQueue(true), r();
          });
        });
      };
      Y.prototype.connect = function(r) {
        if (r) {
          this._connect(r);
          return;
        }
        return new this._Promise((e, t) => {
          this._connect((n) => {
            n ? t(n) : e();
          });
        });
      };
      Y.prototype.query = function(r, e, t) {
        var n, i, s, o, u;
        if (r == null) throw new TypeError("Client was passed a null or undefined query");
        if (typeof r.submit == "function") s = r.query_timeout || this.connectionParameters.query_timeout, i = n = r, typeof e == "function" && (r.callback = e);
        else if (s = this.connectionParameters.query_timeout, n = new xo(r, e, t), !n.callback) {
          let c, l;
          i = new this._Promise((f2, y) => {
            c = f2, l = y;
          }), n.callback = (f2, y) => f2 ? l(f2) : c(y);
        }
        return s && (u = n.callback, o = setTimeout(() => {
          var c = new Error(
            "Query read timeout"
          );
          m.nextTick(() => {
            n.handleError(c, this.connection);
          }), u(c), n.callback = () => {
          };
          var l = this._queryQueue.indexOf(n);
          l > -1 && this._queryQueue.splice(l, 1), this._pulseQueryQueue();
        }, s), n.callback = (c, l) => {
          clearTimeout(o), u(c, l);
        }), this._queryable ? this._ending ? (n.native = this.native, m.nextTick(() => {
          n.handleError(
            new Error("Client was closed and is not queryable")
          );
        }), i) : (this._queryQueue.push(n), this._pulseQueryQueue(), i) : (n.native = this.native, m.nextTick(() => {
          n.handleError(new Error("Client has encountered a connection error and is not queryable"));
        }), i);
      };
      Y.prototype.end = function(r) {
        var e = this;
        this._ending = true, this._connected || this.once("connect", this.end.bind(this, r));
        var t;
        return r || (t = new this._Promise(function(n, i) {
          r = a((s) => s ? i(s) : n(), "cb");
        })), this.native.end(function() {
          e._errorAllQueries(new Error("Connection terminated")), m.nextTick(() => {
            e.emit("end"), r && r();
          });
        }), t;
      };
      Y.prototype._hasActiveQuery = function() {
        return this._activeQuery && this._activeQuery.state !== "error" && this._activeQuery.state !== "end";
      };
      Y.prototype._pulseQueryQueue = function(r) {
        if (this._connected && !this._hasActiveQuery()) {
          var e = this._queryQueue.shift();
          if (!e) {
            r || this.emit("drain");
            return;
          }
          this._activeQuery = e, e.submit(this);
          var t = this;
          e.once("_done", function() {
            t._pulseQueryQueue();
          });
        }
      };
      Y.prototype.cancel = function(r) {
        this._activeQuery === r ? this.native.cancel(function() {
        }) : this._queryQueue.indexOf(r) !== -1 && this._queryQueue.splice(this._queryQueue.indexOf(r), 1);
      };
      Y.prototype.ref = function() {
      };
      Y.prototype.unref = function() {
      };
      Y.prototype.setTypeParser = function(r, e, t) {
        return this._types.setTypeParser(
          r,
          e,
          t
        );
      };
      Y.prototype.getTypeParser = function(r, e) {
        return this._types.getTypeParser(r, e);
      };
    });
    Fn = T((ip, Eo) => {
      "use strict";
      h();
      Eo.exports = So();
    });
    ot = T((op, at) => {
      "use strict";
      h();
      var Ol = ao(), Ul = tt(), Ql = An(), Dl = fo(), { DatabaseError: ql } = vn(), Nl = a(
        (r) => {
          var e;
          return e = class extends Dl {
            static {
              __name(this, "e");
            }
            constructor(n) {
              super(n, r);
            }
          }, a(e, "BoundPool"), e;
        },
        "poolFactory"
      ), Mn = a(
        function(r) {
          this.defaults = Ul, this.Client = r, this.Query = this.Client.Query, this.Pool = Nl(this.Client), this._pools = [], this.Connection = Ql, this.types = Je(), this.DatabaseError = ql;
        },
        "PG"
      );
      typeof m.env.NODE_PG_FORCE_NATIVE < "u" ? at.exports = new Mn(Fn()) : (at.exports = new Mn(Ol), Object.defineProperty(at.exports, "native", {
        configurable: true,
        enumerable: false,
        get() {
          var r = null;
          try {
            r = new Mn(Fn());
          } catch (e) {
            if (e.code !== "MODULE_NOT_FOUND") throw e;
          }
          return Object.defineProperty(at.exports, "native", { value: r }), r;
        }
      }));
    });
    h();
    h();
    h();
    da = Object.defineProperty;
    pa = Object.defineProperties;
    ya = Object.getOwnPropertyDescriptors;
    oi = Object.getOwnPropertySymbols;
    ma = Object.prototype.hasOwnProperty;
    ga = Object.prototype.propertyIsEnumerable;
    ai = a(
      (r, e, t) => e in r ? da(r, e, { enumerable: true, configurable: true, writable: true, value: t }) : r[e] = t,
      "__defNormalProp"
    );
    wa = a((r, e) => {
      for (var t in e || (e = {})) ma.call(e, t) && ai(r, t, e[t]);
      if (oi) for (var t of oi(e)) ga.call(e, t) && ai(r, t, e[t]);
      return r;
    }, "__spreadValues");
    ba = a((r, e) => pa(r, ya(e)), "__spreadProps");
    xa = 1008e3;
    ui = new Uint8Array(
      new Uint16Array([258]).buffer
    )[0] === 2;
    va = new TextDecoder();
    Yt = new TextEncoder();
    dt = Yt.encode("0123456789abcdef");
    pt = Yt.encode("0123456789ABCDEF");
    Sa = Yt.encode("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/");
    ci = Sa.slice();
    ci[62] = 45;
    ci[63] = 95;
    __name(Ea, "Ea");
    a(Ea, "_toHex");
    __name(Aa, "Aa");
    a(Aa, "_toHexChunked");
    __name(li, "li");
    a(li, "toHex");
    h();
    h();
    Zt = class Zt2 {
      static {
        __name(this, "Zt");
      }
      constructor(e, t, n) {
        E(this, "execute", e);
        E(this, "queryData", t);
        E(this, "opts", n);
      }
      then(e, t) {
        return this.execute(this.queryData, this.opts).then(e, t);
      }
      catch(e) {
        return this.execute(
          this.queryData,
          this.opts
        ).catch(e);
      }
      finally(e) {
        return this.execute(this.queryData, this.opts).finally(e);
      }
    };
    a(Zt, "NeonQueryPromise");
    xe = Zt;
    mt = class mt2 {
      static {
        __name(this, "mt");
      }
      constructor(e, t) {
        E(this, "strings", e);
        E(this, "values", t);
      }
      toParameterizedQuery(e = {
        query: "",
        params: []
      }) {
        let { strings: t, values: n } = this;
        for (let i = 0, s = t.length; i < s; i++) if (e.query += t[i], i < n.length) {
          let o = n[i];
          if (o instanceof $e) e.query += o.sql;
          else if (o instanceof xe) if (o.queryData instanceof mt2) o.queryData.toParameterizedQuery(e);
          else {
            if (o.queryData.params?.length) throw new Error("This query is not composable");
            e.query += o.queryData.query;
          }
          else {
            let { params: u } = e;
            u.push(o), e.query += "$" + u.length, (o instanceof p || ArrayBuffer.isView(o)) && (e.query += "::bytea");
          }
        }
        return e;
      }
    };
    a(mt, "SqlTemplate");
    He = mt;
    Jt = class Jt2 {
      static {
        __name(this, "Jt");
      }
      constructor(e) {
        E(this, "sql", e);
      }
    };
    a(Jt, "UnsafeRawSql");
    $e = Jt;
    h();
    __name(gt, "gt");
    a(gt, "warnIfBrowser");
    h();
    h();
    wt = class wt2 extends Error {
      static {
        __name(this, "wt");
      }
      constructor(t) {
        super(t);
        E(this, "name", "NeonDbError");
        E(this, "severity");
        E(this, "code");
        E(this, "detail");
        E(this, "hint");
        E(this, "position");
        E(this, "internalPosition");
        E(
          this,
          "internalQuery"
        );
        E(this, "where");
        E(this, "schema");
        E(this, "table");
        E(this, "column");
        E(this, "dataType");
        E(this, "constraint");
        E(this, "file");
        E(this, "line");
        E(this, "routine");
        E(this, "sourceError");
        "captureStackTrace" in Error && typeof Error.captureStackTrace == "function" && Error.captureStackTrace(this, wt2);
      }
    };
    a(
      wt,
      "NeonDbError"
    );
    N = wt;
    fi = ["severity", "code", "detail", "hint", "position", "internalPosition", "internalQuery", "where", "schema", "table", "column", "dataType", "constraint", "file", "line", "routine"];
    __name(hi, "hi");
    a(hi, "URLFromPgConnectionString");
    __name(Ca, "Ca");
    a(Ca, "pgConnectionStringFromURL");
    _a = ["connectionString", "user", "username", "password", "host", "hostname", "port", "database"];
    Ta = { database: "pathname", user: "username", host: "hostname" };
    __name(di, "di");
    a(di, "mergeConnectionParams");
    __name(pi, "pi");
    a(pi, "resolveConnectionParams");
    Ge();
    h();
    vt = "pkg:npm/%40neondatabase/serverless@1.2.1";
    hs = we(_t());
    ds = we(rt());
    cs = "transaction() expects an array of queries, or a function returning an array of queries";
    __name(Nu, "Nu");
    a(Nu, "encodeBuffersAsBytea");
    __name(ls, "ls");
    a(ls, "prepareQuery");
    __name(ps, "ps");
    a(ps, "neon");
    __name(fs, "fs");
    a(fs, "processQueryResult");
    __name(Wu, "Wu");
    a(Wu, "getAuthToken");
    h();
    h();
    Co = we(ot());
    h();
    Ao = we(ot());
    kn = class kn2 extends Ao.Client {
      static {
        __name(this, "kn");
      }
      constructor(t) {
        let n = typeof t == "string" ? { connectionString: t } : {
          ...t,
          ...t && "password" in t ? { password: t.password } : {}
        };
        super({ fallback_application_name: vt, ...n });
        E(this, "config", t);
      }
      get neonConfig() {
        return this.connection.stream;
      }
      connect(t) {
        let { neonConfig: n } = this;
        n.forceDisablePgSSL && (this.ssl = this.connection.ssl = false), this.ssl && n.useSecureWebSocket && console.warn("SSL is enabled for both Postgres (e.g. ?sslmode=require in the connection string + forceDisablePgSSL = false) and the WebSocket tunnel (useSecureWebSocket = true). Double encryption will increase latency and CPU usage. It may be appropriate to disable SSL in the Postgres connection parameters or set forceDisablePgSSL = true.");
        let i = typeof this.config != "string" && this.config?.host !== void 0 || typeof this.config != "string" && this.config?.connectionString !== void 0 || m.env.PGHOST !== void 0, s = m.env.USER ?? m.env.USERNAME;
        if (!i && this.host === "localhost" && this.user === s && this.database === s && this.password === null) throw new Error(`No database host or connection string was set, and key parameters have default values (host: localhost, user: ${s}, db: ${s}, password: null). Is an environment variable missing? Alternatively, if you intended to connect with these parameters, please set the host to 'localhost' explicitly.`);
        let o = super.connect(
          t
        ), u = n.pipelineTLS && this.ssl, c = n.pipelineConnect === "password";
        if (!u && !n.pipelineConnect) return o;
        let l = this.connection;
        if (u && l.on("connect", () => l.stream.emit("data", "S")), c) {
          l.removeAllListeners("authenticationCleartextPassword"), l.removeAllListeners("readyForQuery"), l.once("readyForQuery", () => l.on("readyForQuery", this._handleReadyForQuery.bind(this)));
          let f2 = this.password, y = Promise.resolve(typeof f2 == "function" ? f2() : f2), g = this.ssl ? "sslconnect" : "connect";
          l.on(g, () => {
            this.neonConfig.disableWarningInBrowsers || gt(), y.then((w) => {
              this.password = w, this._handleAuthCleartextPassword(), this._handleReadyForQuery();
            }).catch(
              (w) => l.emit("error", w)
            );
          });
        }
        return o;
      }
      async _handleAuthSASLContinue(t) {
        if (typeof crypto > "u" || crypto.subtle === void 0 || crypto.subtle.importKey === void 0) throw new Error("Cannot use SASL auth when `crypto.subtle` is not defined");
        let n = crypto.subtle, i = this.saslSession, s = this.password, o = t.data;
        if (i.message !== "SASLInitialResponse" || typeof s != "string" || typeof o != "string") throw new Error("SASL: protocol error");
        let u = Object.fromEntries(o.split(",").map((J) => {
          if (!/^.=/.test(J)) throw new Error("SASL: Invalid attribute pair entry");
          let ie = J[0], Dt = J.substring(2);
          return [ie, Dt];
        })), c = u.r, l = u.s, f2 = u.i;
        if (!c || !/^[!-+--~]+$/.test(c))
          throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: nonce missing/unprintable");
        if (!l || !/^(?:[a-zA-Z0-9+/]{4})*(?:[a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(l)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: salt missing/not base64");
        if (!f2 || !/^[1-9][0-9]*$/.test(f2)) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: missing/invalid iteration count");
        if (!c.startsWith(
          i.clientNonce
        )) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce does not start with client nonce");
        if (c.length === i.clientNonce.length) throw new Error("SASL: SCRAM-SERVER-FIRST-MESSAGE: server nonce is too short");
        let y = parseInt(f2, 10), g = p.from(l, "base64"), w = new TextEncoder(), S = w.encode(s), k = await n.importKey("raw", S, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), D = new Uint8Array(await n.sign("HMAC", k, p.concat([g, p.from([0, 0, 0, 1])]))), he = D;
        for (var I = 0; I < y - 1; I++) D = new Uint8Array(await n.sign("HMAC", k, D)), he = p.from(he.map((J, ie) => he[ie] ^ D[ie]));
        let C = he, re = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), ne = new Uint8Array(await n.sign("HMAC", re, w.encode("Client Key"))), H = await n.digest("SHA-256", ne), oe = "n=*,r=" + i.clientNonce, ae = "r=" + c + ",s=" + l + ",i=" + y, me = "c=biws,r=" + c, R = oe + "," + ae + "," + me, $ = await n.importKey("raw", H, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
        var Ee = new Uint8Array(await n.sign("HMAC", $, w.encode(R))), ue = p.from(ne.map((J, ie) => ne[ie] ^ Ee[ie])), Te = ue.toString("base64");
        let ce = await n.importKey("raw", C, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]), G = await n.sign("HMAC", ce, w.encode("Server Key")), q = await n.importKey("raw", G, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
        var ge = p.from(await n.sign("HMAC", q, w.encode(R)));
        i.message = "SASLResponse", i.serverSignature = ge.toString("base64"), i.response = me + ",p=" + Te, this.connection.sendSCRAMClientFinalMessage(
          this.saslSession.response
        );
      }
    };
    a(kn, "NeonClient");
    ut = kn;
    Ge();
    _o = we(Lt());
    __name(Wl, "Wl");
    a(Wl, "promisify");
    Un = class Un2 extends Co.Pool {
      static {
        __name(this, "Un");
      }
      constructor() {
        super(...arguments);
        E(this, "Client", ut);
        E(this, "hasFetchUnsupportedListeners", false);
        E(this, "addListener", this.on);
      }
      on(t, n) {
        return t !== "error" && (this.hasFetchUnsupportedListeners = true), super.on(t, n);
      }
      query(t, n, i) {
        if (!pe.poolQueryViaFetch || this.hasFetchUnsupportedListeners || typeof t == "function") return super.query(
          t,
          n,
          i
        );
        typeof n == "function" && (i = n, n = void 0);
        let s = Wl(this.Promise, i);
        i = s.callback;
        try {
          let o = new _o.default(
            this.options
          ), u = encodeURIComponent, c = encodeURI, l = `postgresql://${u(o.user)}:${u(o.password)}@${u(o.host)}/${c(o.database)}`, f2 = typeof t == "string" ? t : t.text, y = n ?? t.values ?? [];
          ps(l, { fullResults: true, arrayMode: t.rowMode === "array" }).query(f2, y, { types: t.types ?? this.options?.types }).then((w) => i(void 0, w)).catch((w) => i(
            w
          ));
        } catch (o) {
          i(o);
        }
        return s.result;
      }
    };
    a(Un, "NeonPool");
    On = Un;
    Ge();
    ct = we(ot());
    h();
    To = we(Ir());
    __name(jl, "jl");
    a(jl, "toConnectionOptions");
    __name(Hl, "Hl");
    a(Hl, "toClientConfig");
    __name($l, "$l");
    a(
      $l,
      "parseIntoClientConfig"
    );
    Ap = "mjs";
    export_DatabaseError = ct.DatabaseError;
    export_defaults = ct.defaults;
    export_escapeIdentifier = ct.escapeIdentifier;
    export_escapeLiteral = ct.escapeLiteral;
    export_types = ct.types;
  }
});

// src/domain/storefront-settings.mjs
var STOREFRONT_TEMPLATES = Object.freeze(["classic", "editorial", "luxury", "modern"]);
var STOREFRONT_CAMPAIGNS = Object.freeze({
  none: "Sin campa\xF1a",
  valentines: "San Valent\xEDn",
  "mothers-day": "D\xEDa de la Madre",
  "fathers-day": "D\xEDa del Padre",
  agostinas: "Fiestas Agostinas",
  independence: "Independencia",
  halloween: "Halloween",
  "black-november": "Black November",
  christmas: "Navidad",
  custom: "Campa\xF1a personalizada"
});
var DEFAULT_STOREFRONT_SETTINGS = Object.freeze({
  template: "classic",
  campaignId: "none",
  customCampaignName: "",
  campaignEnabled: false,
  startsAt: null,
  endsAt: null
});
function normalizeTimestamp(value, fieldName) {
  if (value === null || value === void 0 || value === "") return null;
  if (typeof value !== "string" || value.length > 40) {
    throw new TypeError(fieldName + " debe ser una fecha v\xE1lida");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new TypeError(fieldName + " debe ser una fecha v\xE1lida");
  return new Date(timestamp).toISOString();
}
__name(normalizeTimestamp, "normalizeTimestamp");
function normalizeStorefrontSettings(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La configuraci\xF3n de la tienda debe ser un objeto");
  }
  const template2 = String(input.template ?? DEFAULT_STOREFRONT_SETTINGS.template);
  if (!STOREFRONT_TEMPLATES.includes(template2)) {
    throw new TypeError("La plantilla del cat\xE1logo no es v\xE1lida");
  }
  const campaignId = String(input.campaignId ?? DEFAULT_STOREFRONT_SETTINGS.campaignId);
  if (!Object.hasOwn(STOREFRONT_CAMPAIGNS, campaignId)) {
    throw new TypeError("La campa\xF1a seleccionada no es v\xE1lida");
  }
  const customCampaignName = String(input.customCampaignName ?? "").trim();
  if (customCampaignName.length > 60) {
    throw new TypeError("El nombre de la campa\xF1a admite hasta 60 caracteres");
  }
  if (campaignId === "custom" && !customCampaignName) {
    throw new TypeError("Escrib\xED el nombre de la campa\xF1a personalizada");
  }
  if (input.campaignEnabled !== void 0 && typeof input.campaignEnabled !== "boolean") {
    throw new TypeError("El estado de la campa\xF1a debe ser verdadero o falso");
  }
  const campaignEnabled = campaignId !== "none" && input.campaignEnabled === true;
  const startsAt = normalizeTimestamp(input.startsAt, "La fecha de inicio");
  const endsAt = normalizeTimestamp(input.endsAt, "La fecha de finalizaci\xF3n");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new TypeError("La finalizaci\xF3n debe ser posterior al inicio de la campa\xF1a");
  }
  return {
    template: template2,
    campaignId,
    customCampaignName,
    campaignEnabled,
    startsAt,
    endsAt
  };
}
__name(normalizeStorefrontSettings, "normalizeStorefrontSettings");
function resolvePublicStorefrontSettings(input, now = /* @__PURE__ */ new Date()) {
  let settings;
  try {
    settings = normalizeStorefrontSettings(input ?? {});
  } catch {
    settings = normalizeStorefrontSettings();
  }
  const currentTime = now instanceof Date ? now.getTime() : Date.parse(now);
  const active2 = settings.campaignEnabled && settings.campaignId !== "none" && Number.isFinite(currentTime) && (!settings.startsAt || currentTime >= Date.parse(settings.startsAt)) && (!settings.endsAt || currentTime < Date.parse(settings.endsAt));
  return {
    template: settings.template,
    campaign: {
      id: active2 ? settings.campaignId : "none",
      name: active2 ? settings.campaignId === "custom" ? settings.customCampaignName : STOREFRONT_CAMPAIGNS[settings.campaignId] : "",
      active: active2
    }
  };
}
__name(resolvePublicStorefrontSettings, "resolvePublicStorefrontSettings");

// src/domain/catalog-settings.mjs
var DEFAULT_CATALOG_SETTINGS = Object.freeze({
  primaryCurrency: "USD",
  photosEnabled: true,
  stockLowThreshold: 3
});
function normalizeStockLowThreshold(value = DEFAULT_CATALOG_SETTINGS.stockLowThreshold) {
  const threshold = Number(value);
  if (!Number.isSafeInteger(threshold) || threshold < 1 || threshold > 1e5) {
    throw new TypeError("El umbral de stock bajo debe ser un n\xFAmero entero entre 1 y 100000 unidades");
  }
  return threshold;
}
__name(normalizeStockLowThreshold, "normalizeStockLowThreshold");
function normalizeCatalogSettings(input = {}, { enabledCurrencies = [] } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La configuraci\xF3n del cat\xE1logo debe ser un objeto");
  }
  if (!Array.isArray(enabledCurrencies)) {
    throw new TypeError("Las monedas habilitadas deben ser una lista");
  }
  const primaryCurrency = String(input.primaryCurrency ?? DEFAULT_CATALOG_SETTINGS.primaryCurrency).trim().toUpperCase();
  const enabledCodes = enabledCurrencies.map(
    (item) => String(typeof item === "string" ? item : item?.code ?? "").trim().toUpperCase()
  ).filter(Boolean);
  if (!/^[A-Z]{3}$/u.test(primaryCurrency)) {
    throw new TypeError("Seleccion\xE1 una moneda principal v\xE1lida");
  }
  if (!enabledCodes.includes(primaryCurrency)) {
    throw new TypeError("La moneda principal debe estar habilitada en el cat\xE1logo");
  }
  if (input.photosEnabled !== void 0 && typeof input.photosEnabled !== "boolean") {
    throw new TypeError("La visibilidad de las fotograf\xEDas debe ser verdadera o falsa");
  }
  return {
    primaryCurrency,
    photosEnabled: input.photosEnabled ?? DEFAULT_CATALOG_SETTINGS.photosEnabled,
    stockLowThreshold: normalizeStockLowThreshold(input.stockLowThreshold ?? DEFAULT_CATALOG_SETTINGS.stockLowThreshold)
  };
}
__name(normalizeCatalogSettings, "normalizeCatalogSettings");

// src/domain/currency-settings.mjs
var DEFAULT_CURRENCY_SETTINGS = Object.freeze({ baseCurrency: "NIO", usdToNioRate: null });
var SUPPORTED_BASE_CURRENCIES = /* @__PURE__ */ new Set(["USD", "NIO"]);
function normalizeCurrencySettings(input = {}, { enabledCurrencies = [] } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("La configuraci\xF3n de monedas debe ser un objeto");
  if (!Array.isArray(enabledCurrencies)) throw new TypeError("Las monedas habilitadas deben ser una lista");
  const baseCurrency = String(input.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
  if (!SUPPORTED_BASE_CURRENCIES.has(baseCurrency)) throw new TypeError("La moneda base debe ser USD o NIO");
  const enabledCodes = enabledCurrencies.map((item) => String(typeof item === "string" ? item : item?.code ?? "").trim().toUpperCase()).filter(Boolean);
  if (enabledCodes.length && !enabledCodes.includes(baseCurrency)) throw new TypeError("La moneda base debe estar habilitada");
  const rawRate = input.usdToNioRate;
  let usdToNioRate = null;
  if (rawRate !== void 0 && rawRate !== null && rawRate !== "") {
    const text2 = String(rawRate).trim();
    if (!/^\d{1,6}(?:\.\d{1,6})?$/u.test(text2)) throw new TypeError("La tasa debe ser un n\xFAmero positivo con m\xE1ximo 6 decimales");
    const rate = Number(text2);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1e5) throw new TypeError("La tasa debe ser mayor que cero y no superar 100000");
    usdToNioRate = rate;
  }
  return { baseCurrency, usdToNioRate };
}
__name(normalizeCurrencySettings, "normalizeCurrencySettings");

// src/advisor/core/domains.mjs
var DOMAINS = Object.freeze({ FRAGRANCE: "fragrance" });

// src/advisor/core/fragrance-identity.mjs
var optionalText = /* @__PURE__ */ __name((value, field) => {
  if (value === void 0 || value === null) return void 0;
  if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " must be a non-empty string");
  return value.trim();
}, "optionalText");
function normalizeCatalogIdentity(input) {
  const brand = optionalText(input.brand, "brand");
  const model = optionalText(input.model, "model");
  const market = optionalText(input.market ?? input.region, "market");
  const condition = optionalText(input.condition, "condition");
  const aliases = input.aliases ?? [];
  if (!Array.isArray(aliases) || aliases.length > 24 || aliases.some((item) => typeof item !== "string" || !item.trim())) {
    throw new TypeError("aliases must be an array of at most 24 non-empty strings");
  }
  return {
    ...brand ? { brand } : {},
    ...model ? { model } : {},
    ...aliases.length ? { aliases: Object.freeze([...new Set(aliases.map((item) => item.trim()))]) } : {},
    ...market ? { market } : {},
    ...condition ? { condition } : {}
  };
}
__name(normalizeCatalogIdentity, "normalizeCatalogIdentity");

// src/advisor/core/immutable.mjs
function cloneValue(value, seen) {
  if (value === null || ["string", "boolean"].includes(typeof value)) return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Product data cannot contain non-finite numbers");
    return value;
  }
  if (typeof value !== "object") {
    throw new TypeError("Product data must contain only JSON-compatible values");
  }
  if (seen.has(value)) throw new TypeError("Product data cannot contain circular references");
  seen.add(value);
  let result2;
  if (Array.isArray(value)) {
    result2 = value.map((item) => cloneValue(item, seen));
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Product data objects must be plain JSON objects");
    }
    result2 = Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneValue(item, seen)])
    );
  }
  seen.delete(value);
  return Object.freeze(result2);
}
__name(cloneValue, "cloneValue");
function cloneAndFreeze(value) {
  return cloneValue(value, /* @__PURE__ */ new WeakSet());
}
__name(cloneAndFreeze, "cloneAndFreeze");
function normalizeEvidenceIds(value, label = "evidenceIds") {
  if (value === void 0 || value === null) return Object.freeze({});
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object keyed by attribute field`);
  }
  const normalized = {};
  for (const [field, ids] of Object.entries(value)) {
    if (!field.trim() || !Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id.trim())) {
      throw new TypeError(`${label}.${field} must be an array of non-empty evidence IDs`);
    }
    if (new Set(ids).size !== ids.length) {
      throw new TypeError(`${label}.${field} cannot contain duplicate evidence IDs`);
    }
    normalized[field] = Object.freeze(ids.map((id) => id.trim()));
  }
  return Object.freeze(normalized);
}
__name(normalizeEvidenceIds, "normalizeEvidenceIds");

// src/advisor/fragrance/adapter.mjs
var PRODUCT_TYPES = /* @__PURE__ */ new Set([
  "perfume",
  "body_mist",
  "body_spray",
  "traditional_attar",
  "concentrated_perfume_oil",
  "attar_labelled_perfume_oil",
  "body_oil",
  "lotion_cream",
  "decant",
  "manufacturer_sample",
  "travel_spray",
  // Legacy values remain readable; new catalog entries should use explicit types above.
  "attar_oil",
  "body_lotion"
]);
var PERFUME_CONCENTRATION_TYPES = /* @__PURE__ */ new Set(["perfume", "decant", "manufacturer_sample", "travel_spray"]);
var INTENSITY_LEVELS = /* @__PURE__ */ new Set(["soft", "moderate", "strong", "very_strong"]);
var PROJECTION_LEVELS = /* @__PURE__ */ new Set(["close", "moderate", "strong", "very_strong"]);
var SILLAGE_LEVELS = /* @__PURE__ */ new Set(["low", "moderate", "strong", "very_strong"]);
var CONCENTRATIONS = /* @__PURE__ */ new Set(["extrait", "parfum", "edp", "edt", "edc", "not_applicable"]);
var SCORE_FIELDS = /* @__PURE__ */ new Set([
  "sillageScore",
  "versatilityScore",
  "climateSuitabilityScore",
  "occasionFitScore",
  "projectionBalanceScore",
  "projectionDiscretionScore",
  "freshnessScore",
  "sweetnessBalanceScore",
  "scentComplexityScore"
]);
var POSITIVE_FIELDS = /* @__PURE__ */ new Set([
  "volumeMl",
  "longevityHours",
  "longevityMinHours",
  "longevityMaxHours",
  "projectionDurationMinHours",
  "projectionDurationMaxHours",
  "projectionMeters",
  "priceUSD",
  "priceNIO"
]);
var LIST_FIELDS = /* @__PURE__ */ new Set(["scentFamilies", "topNotes", "middleNotes", "baseNotes", "accords"]);
function normalizeVolume(value) {
  if (value === void 0 || value === null) return void 0;
  if (typeof value === "number") return value;
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.value !== "number" || !Number.isFinite(value.value) || typeof value.unit !== "string") throw new TypeError("volume must be a finite number or { value, unit }");
  const unit = value.unit.trim().toLowerCase();
  if (unit === "ml") return value.value;
  if (["l", "liter", "litre"].includes(unit)) return value.value * 1e3;
  throw new TypeError("volume unit must be mL or L");
}
__name(normalizeVolume, "normalizeVolume");
function normalizeHourRange(range, fieldName) {
  if (range === void 0 || range === null) return {};
  if (!range || typeof range !== "object" || Array.isArray(range) || typeof range.min !== "number" || typeof range.max !== "number" || !Number.isFinite(range.min) || !Number.isFinite(range.max) || range.min <= 0 || range.max <= range.min) {
    throw new TypeError(fieldName + " must contain positive finite min/max hours with max >= min, with a positive interval width");
  }
  return { min: range.min, max: range.max };
}
__name(normalizeHourRange, "normalizeHourRange");
function normalizeLevel(value, field, allowed) {
  if (value === void 0 || value === null) return void 0;
  if (typeof value !== "string" || !allowed.has(value.trim().toLowerCase())) {
    throw new TypeError(field + " must be one of: " + [...allowed].join(", "));
  }
  return value.trim().toLowerCase();
}
__name(normalizeLevel, "normalizeLevel");
function normalizeList(value, field) {
  if (value === void 0 || value === null) return void 0;
  const items = Array.isArray(value) ? value : [value];
  if (items.some((item) => typeof item !== "string" || !item.trim())) throw new TypeError(`${field} must contain only non-empty strings`);
  return [...new Set(items.map((item) => item.trim()))];
}
__name(normalizeList, "normalizeList");
function normalizeFragranceProduct(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Fragrance product must be an object");
  const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : null;
  const name = typeof input.name === "string" && input.name.trim() ? input.name.trim() : null;
  if (!id || !name) throw new TypeError("Fragrance product requires id and name");
  const productType = String(input.productType ?? "").trim().toLowerCase();
  if (!PRODUCT_TYPES.has(productType)) throw new TypeError("productType must be a supported explicit fragrance format");
  if (input.domain !== void 0 && input.domain !== DOMAINS.FRAGRANCE) throw new TypeError("Fragrance adapter cannot normalize another domain");
  if (!input.attributes || typeof input.attributes !== "object" || Array.isArray(input.attributes)) throw new TypeError("Fragrance product attributes must be an object");
  const attributes = { ...input.attributes };
  if (attributes.volume !== void 0 && attributes.volumeMl !== void 0) throw new TypeError("Provide either volumeMl or volume with a unit, not both");
  if (attributes.volume !== void 0) attributes.volumeMl = normalizeVolume(attributes.volume);
  delete attributes.volume;
  if (attributes.longevityRange !== void 0) {
    if (attributes.longevityMinHours !== void 0 || attributes.longevityMaxHours !== void 0) {
      throw new TypeError("Provide either longevityRange or longevityMinHours/longevityMaxHours");
    }
    const range = normalizeHourRange(attributes.longevityRange, "longevityRange");
    attributes.longevityMinHours = range.min;
    attributes.longevityMaxHours = range.max;
  }
  delete attributes.longevityRange;
  if (attributes.projectionDurationRange !== void 0) {
    if (attributes.projectionDurationMinHours !== void 0 || attributes.projectionDurationMaxHours !== void 0) {
      throw new TypeError("Provide either projectionDurationRange or projectionDurationMinHours/projectionDurationMaxHours");
    }
    const range = normalizeHourRange(attributes.projectionDurationRange, "projectionDurationRange");
    attributes.projectionDurationMinHours = range.min;
    attributes.projectionDurationMaxHours = range.max;
  }
  delete attributes.projectionDurationRange;
  if (attributes.concentration !== void 0) {
    const concentration = String(attributes.concentration).trim().toLowerCase();
    if (!CONCENTRATIONS.has(concentration)) throw new TypeError("Unsupported fragrance concentration");
    if (!PERFUME_CONCENTRATION_TYPES.has(productType) && concentration !== "not_applicable") {
      throw new TypeError("Body mist, body spray, attar/oil and body lotion must not inherit perfume concentration");
    }
    attributes.concentration = concentration;
  }
  for (const field of POSITIVE_FIELDS) {
    const value = attributes[field];
    if (value === void 0 || value === null) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || ["volumeMl", "priceUSD", "priceNIO"].includes(field) && value === 0) {
      throw new TypeError(`${field} must be a valid non-negative number`);
    }
  }
  for (const [minField, maxField, label] of [
    ["longevityMinHours", "longevityMaxHours", "longevityRange"],
    ["projectionDurationMinHours", "projectionDurationMaxHours", "projectionDurationRange"]
  ]) {
    const hasMin = attributes[minField] !== void 0 && attributes[minField] !== null;
    const hasMax = attributes[maxField] !== void 0 && attributes[maxField] !== null;
    if (hasMin !== hasMax) throw new TypeError(label + " requires both minimum and maximum bounds");
    if (hasMin && attributes[minField] <= 0) {
      throw new TypeError(label + " minimum must be greater than zero");
    }
    if (hasMin && attributes[maxField] <= attributes[minField]) {
      throw new TypeError(label + " maximum must be greater than its minimum");
    }
  }
  if (attributes.intensityLevel !== void 0) {
    attributes.intensityLevel = normalizeLevel(attributes.intensityLevel, "intensityLevel", INTENSITY_LEVELS);
  }
  if (attributes.projectionLevel !== void 0) {
    attributes.projectionLevel = normalizeLevel(attributes.projectionLevel, "projectionLevel", PROJECTION_LEVELS);
  }
  if (attributes.sillageLevel !== void 0) {
    attributes.sillageLevel = normalizeLevel(attributes.sillageLevel, "sillageLevel", SILLAGE_LEVELS);
  }
  if (attributes.parentFragranceId !== void 0) {
    if (typeof attributes.parentFragranceId !== "string" || !attributes.parentFragranceId.trim()) {
      throw new TypeError("parentFragranceId must be a non-empty string");
    }
    attributes.parentFragranceId = attributes.parentFragranceId.trim();
  }
  if (productType === "decant") {
    if (!attributes.parentFragranceId) {
      throw new TypeError("A decant must reference its canonical parentFragranceId");
    }
    if (!(attributes.volumeMl > 0)) {
      throw new TypeError("A decant must specify a positive volumeMl");
    }
  }
  for (const field of SCORE_FIELDS) {
    const value = attributes[field];
    if (value === void 0 || value === null) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) throw new TypeError(`${field} must be between 0 and 100`);
  }
  for (const field of LIST_FIELDS) {
    if (attributes[field] !== void 0) attributes[field] = normalizeList(attributes[field], field);
  }
  return Object.freeze({
    id,
    name,
    domain: DOMAINS.FRAGRANCE,
    productType,
    ...normalizeCatalogIdentity(input),
    attributes: cloneAndFreeze(attributes),
    evidenceIds: normalizeEvidenceIds(input.evidenceIds, "Fragrance evidenceIds")
  });
}
__name(normalizeFragranceProduct, "normalizeFragranceProduct");
var FRAGRANCE_PRODUCT_TYPES = Object.freeze([...PRODUCT_TYPES]);
var FRAGRANCE_CONCENTRATIONS = Object.freeze([...CONCENTRATIONS]);

// src/advisor/fragrance/intent.mjs
var FAMILY_TERMS = Object.freeze([
  { terms: ["citrico", "citrica", "citricos", "citricas", "citrus"], value: "citrus" },
  { terms: ["floral", "flores", "florales"], value: "floral" },
  { terms: ["amaderado", "amaderada", "madera", "woodsy", "woody"], value: "woody" },
  { terms: ["dulce", "gourmand"], value: "gourmand" },
  { terms: ["frutal", "frutales", "afrutado", "afrutada"], value: "fruity" },
  { terms: ["aromatico", "aromatica", "herbal", "hierbas"], value: "aromatic" },
  { terms: ["acuatico", "acuatica", "marino", "fresh aquatic"], value: "aquatic" },
  { terms: ["ambarado", "ambar", "oriental"], value: "amber" }
]);
var NOTE_TERMS = Object.freeze([
  ["vainilla", "vanilla"],
  ["vanilla", "vanilla"],
  ["bergamota", "bergamot"],
  ["bergamot", "bergamot"],
  ["limon", "lemon"],
  ["lemon", "lemon"],
  ["lavanda", "lavender"],
  ["lavender", "lavender"],
  ["jazmin", "jasmine"],
  ["jasmine", "jasmine"],
  ["rosa", "rose"],
  ["rose", "rose"],
  ["ambar", "amber"],
  ["amber", "amber"],
  ["almizcle", "musk"],
  ["musk", "musk"],
  ["canela", "cinnamon"],
  ["cinnamon", "cinnamon"],
  ["coco", "coconut"],
  ["coconut", "coconut"],
  ["cuero", "leather"],
  ["leather", "leather"],
  ["pachuli", "patchouli"],
  ["patchouli", "patchouli"],
  ["oud", "oud"]
]);
function normalizeText(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase().replace(/[^a-z0-9]+/gu, " ").trim().replace(/\s+/gu, " ");
}
__name(normalizeText, "normalizeText");
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}
__name(escapeRegExp, "escapeRegExp");
function includesAny(text2, terms) {
  return terms.some((term) => new RegExp("\\b" + escapeRegExp(normalizeText(term)) + "\\b", "u").test(text2));
}
__name(includesAny, "includesAny");
function hasNegatedTerm(text2, term) {
  return new RegExp(
    "\\b(?:no quiero|no me gusta|no me gustan|no soporto|sin|evita|evitar)\\s+(?:(?:el|la|los|las)\\s+)?(?:(?:aroma|aromas|nota|notas|fragancia|fragancias)\\s+de?\\s+)?" + escapeRegExp(term) + "\\b",
    "u"
  ).test(text2);
}
__name(hasNegatedTerm, "hasNegatedTerm");
function extractNotes(text2) {
  const preferredNotes = [], avoidNotes = [];
  for (const [term, canonical] of NOTE_TERMS) {
    if (!new RegExp("\\b" + escapeRegExp(term) + "\\b", "u").test(text2)) continue;
    if (hasNegatedTerm(text2, term)) {
      avoidNotes.push(canonical);
      continue;
    }
    const positive = new RegExp(
      "\\b(?:me gusta|me gustan|prefiero|con|que tenga|notas de)\\s+(?:(?:el|la|los|las)\\s+)?(?:(?:nota|notas)\\s+de\\s+)?" + escapeRegExp(term) + "\\b",
      "u"
    );
    if (positive.test(text2)) preferredNotes.push(canonical);
  }
  return { preferredNotes: [...new Set(preferredNotes)], avoidNotes: [...new Set(avoidNotes)] };
}
__name(extractNotes, "extractNotes");
function parseFragranceCustomerMessage(message) {
  if (typeof message !== "string" || !message.trim()) {
    throw new TypeError("customer message must be a non-empty string");
  }
  if (message.length > 2e3) throw new TypeError("customer message must not exceed 2000 characters");
  const text2 = normalizeText(message);
  const preferences = {};
  const signals = [];
  const evening = includesAny(text2, ["noche", "nocturno", "nocturna", "cita nocturna", "evening", "night"]);
  const office = includesAny(text2, ["oficina", "trabajo", "trabajar", "laboral", "work", "office"]);
  const daily = includesAny(text2, ["diario", "dia a dia", "todos los dias", "uso diario", "everyday", "daily"]);
  if (evening) {
    preferences.occasion = "evening";
    signals.push("occasion:evening");
  } else if (daily) {
    preferences.occasion = "day";
    signals.push("occasion:day");
  } else if (office) {
    preferences.occasion = "office";
    signals.push("occasion:office");
  }
  if (includesAny(text2, ["calor", "caluroso", "calurosa", "humedo", "humeda", "tropical", "clima caliente", "hot weather"])) {
    preferences.climate = "hot_humid";
    signals.push("climate:hot_humid");
  } else if (includesAny(text2, ["frio", "fria", "invierno", "cold weather"])) {
    preferences.climate = "cold";
    signals.push("climate:cold");
  }
  const softWords = ["suave", "ligero", "ligera", "discreto", "discreta", "soft", "subtle"];
  const nonIntrusivePhrases = [
    "no hostigoso",
    "no hostigosa",
    "no invasivo",
    "no invasiva",
    "no empalagoso",
    "no empalagosa",
    "no muy fuerte",
    "no demasiado fuerte",
    "que no sea fuerte",
    "que no resulte fuerte",
    "not overpowering",
    "not too strong"
  ];
  const asksSoft = includesAny(text2, softWords) || includesAny(text2, nonIntrusivePhrases);
  const negatedStrong = includesAny(text2, [
    "no fuerte",
    "no quiero fuerte",
    "no me gusta fuerte",
    "no quiero que sea fuerte",
    "que no sea fuerte",
    "not strong",
    "not too strong"
  ]);
  const asksStrong = !negatedStrong && includesAny(text2, [
    "intenso",
    "intensa",
    "fuerte",
    "potente",
    "marcado",
    "strong",
    "powerful"
  ]);
  if (asksSoft && !asksStrong) {
    if (includesAny(text2, softWords)) {
      preferences.intensity = "soft";
      preferences.projection = "close";
      signals.push("intensity:soft", "projection:close");
    }
    preferences.maxIntensity = "moderate";
    preferences.maxProjection = "moderate";
    preferences.maxSillage = "moderate";
    signals.push("constraint:non_intrusive");
  } else if (asksStrong && !asksSoft) {
    preferences.intensity = "strong";
    preferences.projection = "strong";
    signals.push("intensity:strong", "projection:strong");
  }
  if (includesAny(text2, ["fresco", "fresca", "refrescante", "fresh", "clean", "limpio", "limpia"])) {
    preferences.preferredCharacters = ["fresh", "clean"];
    signals.push("character:fresh_clean");
  }
  const families = FAMILY_TERMS.filter((item) => item.terms.some((term) => includesAny(text2, [term]) && !hasNegatedTerm(text2, term))).map((item) => item.value);
  if (families.length && !includesAny(text2, [
    "no dulce",
    "no tan dulce",
    "poco dulce",
    "no quiero dulce",
    "not sweet",
    "not too sweet"
  ])) {
    preferences.preferredFamilies = [...new Set(families)];
    signals.push("families:" + preferences.preferredFamilies.join(","));
  }
  const notes = extractNotes(text2);
  if (notes.preferredNotes.length) {
    preferences.preferredNotes = notes.preferredNotes;
    signals.push("notes:" + notes.preferredNotes.join(","));
  }
  if (notes.avoidNotes.length) {
    preferences.avoidNotes = notes.avoidNotes;
    signals.push("avoid_notes:" + notes.avoidNotes.join(","));
  }
  if (includesAny(text2, ["no dulce", "no tan dulce", "poco dulce", "no quiero dulce", "not sweet", "not too sweet"])) {
    preferences.avoidCharacters = ["sweet", "gourmand"];
    signals.push("avoid_character:sweet_gourmand");
  }
  if (includesAny(text2, ["que dure", "larga duracion", "bastante tiempo", "dure bastante", "long lasting", "long lasting", "que me dure"])) {
    preferences.performancePriority = "long_lasting";
    signals.push("performance:long_lasting");
  }
  return Object.freeze({
    preferences: Object.freeze(preferences),
    signals: Object.freeze(signals),
    needsClarification: Object.keys(preferences).length === 0,
    note: "Only explicit, recognized customer signals are extracted. Unrecognized or ambiguous wording must be clarified rather than guessed."
  });
}
__name(parseFragranceCustomerMessage, "parseFragranceCustomerMessage");

// src/advisor/fragrance/matching.mjs
var LEVELS = Object.freeze({ soft: 1, suave: 1, moderate: 2, moderada: 2, strong: 3, intensa: 3, very_strong: 4 });
var PROJECTION = Object.freeze({ close: 1, moderate: 2, moderada: 2, strong: 3, alta: 3, very_strong: 4 });
var SILLAGE = Object.freeze({ low: 1, baja: 1, moderate: 2, moderada: 2, strong: 3, alta: 3, very_strong: 4 });
var STRICT_STATUSES = /* @__PURE__ */ new Set(["verified", "cross_checked"]);
function normalizeText2(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/gu, "").trim().toLocaleLowerCase().replace(/[_-]+/gu, " ").replace(/\s+/gu, " ");
}
__name(normalizeText2, "normalizeText");
function alias(value, map) {
  const key = normalizeText2(value);
  return map[key] ?? key;
}
__name(alias, "alias");
var FAMILY_ALIASES = Object.freeze({
  citrica: "citrus",
  citrico: "citrus",
  amaderado: "woody",
  amaderada: "woody",
  madera: "woody",
  aromatica: "aromatic",
  aromatico: "aromatic",
  acuatico: "aquatic",
  acuatica: "aquatic",
  frutal: "fruity",
  frutales: "fruity",
  dulce: "gourmand"
});
var NOTE_ALIASES = Object.freeze({
  vainilla: "vanilla",
  bergamota: "bergamot",
  limon: "lemon",
  lavanda: "lavender",
  jazmin: "jasmine",
  rosa: "rose",
  ambar: "amber",
  almizcle: "musk",
  canela: "cinnamon",
  coco: "coconut",
  cuero: "leather",
  pachuli: "patchouli"
});
var CHARACTER_ALIASES = Object.freeze({
  fresco: "fresh",
  fresca: "fresh",
  limpio: "clean",
  limpia: "clean",
  dulce: "sweet",
  goloso: "gourmand",
  golosa: "gourmand"
});
var OCCASION_ALIASES = Object.freeze({
  office: ["office", "work", "day", "daytime"],
  work: ["office", "work", "day", "daytime"],
  day: ["day", "daytime", "daily", "everyday"],
  evening: ["evening", "night", "date"],
  night: ["evening", "night", "date"],
  dia: ["day", "daytime", "daily", "everyday"],
  diario: ["day", "daytime", "daily", "everyday"],
  "uso diario": ["day", "daytime", "daily", "everyday"],
  oficina: ["office", "work", "day", "daytime"],
  trabajo: ["office", "work", "day", "daytime"],
  noche: ["evening", "night", "date"],
  nocturno: ["evening", "night", "date"],
  nocturna: ["evening", "night", "date"],
  cita: ["evening", "night", "date"]
});
var CLIMATE_ALIASES = Object.freeze({
  "hot humid": ["hot_humid", "tropical", "hot", "humid"],
  tropical: ["hot_humid", "tropical", "hot", "humid"],
  cold: ["cold", "cool", "winter"],
  calor: ["hot_humid", "tropical", "hot", "humid"],
  caluroso: ["hot_humid", "tropical", "hot", "humid"],
  calurosa: ["hot_humid", "tropical", "hot", "humid"],
  calido: ["hot_humid", "tropical", "hot", "humid"],
  calida: ["hot_humid", "tropical", "hot", "humid"],
  humedo: ["hot_humid", "tropical", "hot", "humid"],
  humeda: ["hot_humid", "tropical", "hot", "humid"],
  frio: ["cold", "cool", "winter"],
  fria: ["cold", "cool", "winter"]
});
function normalizeList2(value, field, mapper = normalizeText2) {
  if (value === void 0) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new TypeError(field + " must be an array of non-empty strings");
  }
  return [...new Set(value.map(mapper))];
}
__name(normalizeList2, "normalizeList");
function asList(value, field = "attribute", mapper = normalizeText2) {
  if (value === void 0 || value === null) return [];
  const items = Array.isArray(value) ? value : [value];
  if (items.some((item) => typeof item !== "string" || !item.trim())) {
    throw new TypeError(field + " must contain only non-empty strings");
  }
  return items.map(mapper);
}
__name(asList, "asList");
function overlapScore(preferred, actual, aliases = null) {
  if (!preferred.length || !actual.length) return null;
  const expanded = actual.flatMap((item) => aliases?.[item] ?? [item]);
  const available = new Set(expanded);
  const matched = preferred.filter((item) => (aliases?.[item] ?? [item]).some((value) => available.has(value)));
  return matched.length / preferred.length * 100;
}
__name(overlapScore, "overlapScore");
function levelScore(value, target, field, levels) {
  if (value === void 0 || value === null || target === void 0 || target === null) return null;
  const actual = levels[normalizeText2(value)];
  const desired = levels[normalizeText2(target)];
  if (!actual || !desired) throw new TypeError(field + " and its preference must use a supported ordinal level");
  return Math.max(0, 100 - Math.abs(actual - desired) / 3 * 100);
}
__name(levelScore, "levelScore");
function validateProduct(product) {
  if (!product || typeof product !== "object" || Array.isArray(product) || typeof product.id !== "string" || !product.id.trim() || typeof product.name !== "string" || !product.name.trim() || product.domain !== "fragrance" || typeof product.productType !== "string" || !product.productType.trim() || !product.attributes || typeof product.attributes !== "object" || Array.isArray(product.attributes)) {
    throw new TypeError("Each candidate must be a fragrance product with id, name, productType and attributes");
  }
}
__name(validateProduct, "validateProduct");
function canonicalValue(value) {
  if (Array.isArray(value)) return "[" + value.map(canonicalValue).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonicalValue(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
__name(canonicalValue, "canonicalValue");
function resolveEvidence(product, fields, evidenceStore, allowReported) {
  if (!evidenceStore) return { eligible: true, status: "not_assessed", ids: [] };
  const accepted = [];
  for (const field of [...new Set(fields)]) {
    const ids = product.evidenceIds?.[field] ?? [];
    if (!Array.isArray(ids)) throw new TypeError("product.evidenceIds." + field + " must be an array");
    if (!ids.length) return { eligible: false, status: "missing_evidence", ids: [] };
    if (new Set(ids).size !== ids.length) throw new TypeError("Duplicate evidence IDs for field: " + field);
    const records = ids.map((id) => {
      if (typeof id !== "string" || !id.trim()) throw new TypeError("Evidence IDs must be non-empty strings");
      const record = evidenceStore.getById(id.trim());
      if (!record) throw new Error("Evidence record not found: " + id);
      if (record.domain !== "fragrance" || record.subjectId !== product.id || record.field !== field || canonicalValue(record.value) !== canonicalValue(product.attributes[field])) {
        throw new Error("Evidence record " + id + " does not match the product attribute " + field);
      }
      return record;
    });
    if (evidenceStore.conflicts({ domain: "fragrance", subjectId: product.id, field }).length > 1) {
      return { eligible: false, status: "conflict", ids };
    }
    const verified = records.filter((record) => STRICT_STATUSES.has(record.status));
    const reported = records.filter((record) => record.status === "reported");
    const usable = verified.length ? verified : allowReported ? reported : [];
    if (!usable.length) return { eligible: false, status: reported.length ? "reported_only" : "unconfirmed", ids };
    accepted.push(...usable);
  }
  return {
    eligible: true,
    status: accepted.every((record) => record.status === "reported") ? "reported" : accepted.some((record) => record.status === "cross_checked") ? "cross_checked" : "verified",
    ids: [...new Set(accepted.map((record) => record.id))]
  };
}
__name(resolveEvidence, "resolveEvidence");
function scoreCriterion({ key, weight, score, product, fields, evidenceStore, allowReported, matched = [] }) {
  if (score === null || !fields.length) return { key, weight, score: null, status: "missing_data", matched: [] };
  const evidence = resolveEvidence(product, fields, evidenceStore, allowReported);
  if (!evidence.eligible) return { key, weight, score: null, status: evidence.status, evidenceIds: evidence.ids, matched: [] };
  return {
    key,
    weight,
    score: Number(score.toFixed(1)),
    status: "scored",
    evidenceStatus: evidence.status,
    evidenceIds: evidence.ids,
    matched: [...matched]
  };
}
__name(scoreCriterion, "scoreCriterion");
function matchFragrances({
  products,
  preferences = {},
  minimumMatchCoverage = 60,
  evidenceStore = null,
  evidencePolicy = {}
} = {}) {
  if (!Array.isArray(products) || products.length === 0) throw new TypeError("products must contain at least one fragrance candidate");
  if (!Number.isFinite(minimumMatchCoverage) || minimumMatchCoverage < 0 || minimumMatchCoverage > 100) throw new TypeError("minimumMatchCoverage must be between 0 and 100");
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) throw new TypeError("preferences must be an object");
  if (!evidencePolicy || typeof evidencePolicy !== "object" || Array.isArray(evidencePolicy) || evidencePolicy.allowReported !== void 0 && typeof evidencePolicy.allowReported !== "boolean") throw new TypeError("evidencePolicy.allowReported must be a boolean");
  if (evidenceStore !== null && (typeof evidenceStore.getById !== "function" || typeof evidenceStore.conflicts !== "function")) throw new TypeError("evidenceStore must implement getById() and conflicts()");
  const allowReported = evidencePolicy.allowReported === true;
  products.forEach(validateProduct);
  if (new Set(products.map((product) => product.id)).size !== products.length) throw new TypeError("candidate IDs must be unique");
  const preferredFamilies = normalizeList2(preferences.preferredFamilies, "preferredFamilies", (value) => alias(value, FAMILY_ALIASES));
  const preferredNotes = normalizeList2(preferences.preferredNotes, "preferredNotes", (value) => alias(value, NOTE_ALIASES));
  const avoidedNotes = normalizeList2(preferences.avoidNotes, "avoidNotes", (value) => alias(value, NOTE_ALIASES));
  const preferredCharacters = normalizeList2(preferences.preferredCharacters, "preferredCharacters", (value) => alias(value, CHARACTER_ALIASES));
  const avoidedCharacters = normalizeList2(preferences.avoidCharacters, "avoidCharacters", (value) => alias(value, CHARACTER_ALIASES));
  const occasion = preferences.occasion === void 0 ? null : normalizeText2(preferences.occasion);
  const climate = preferences.climate === void 0 ? null : normalizeText2(preferences.climate);
  const intensity = preferences.intensity === void 0 ? null : normalizeText2(preferences.intensity);
  const projection = preferences.projection === void 0 ? null : normalizeText2(preferences.projection);
  const maxIntensity = preferences.maxIntensity === void 0 ? null : normalizeText2(preferences.maxIntensity);
  const maxProjection = preferences.maxProjection === void 0 ? null : normalizeText2(preferences.maxProjection);
  const maxSillage = preferences.maxSillage === void 0 ? null : normalizeText2(preferences.maxSillage);
  const productTypes = normalizeList2(preferences.productTypes, "productTypes");
  const requested = [];
  if (preferredFamilies.length) requested.push({ key: "scentFamilies", weight: 25 });
  if (preferredNotes.length) requested.push({ key: "notes", weight: 30 });
  if (avoidedNotes.length) requested.push({ key: "avoidNotes", weight: 25 });
  if (preferredCharacters.length) requested.push({ key: "characterTraits", weight: 15 });
  if (avoidedCharacters.length) requested.push({ key: "avoidCharacters", weight: 15 });
  if (occasion) requested.push({ key: "occasion", weight: 10 });
  if (climate) requested.push({ key: "climate", weight: 10 });
  if (intensity) requested.push({ key: "intensity", weight: 6 });
  if (projection) requested.push({ key: "projection", weight: 4 });
  if (maxIntensity) requested.push({ key: "maxIntensity", weight: 8 });
  if (maxProjection) requested.push({ key: "maxProjection", weight: 8 });
  if (maxSillage) requested.push({ key: "maxSillage", weight: 6 });
  const requestedWeight = requested.reduce((sum, item) => sum + item.weight, 0);
  if (!requestedWeight && !productTypes.length) throw new TypeError("At least one fragrance preference must be supplied");
  const results = products.map((product) => {
    const attributes = product.attributes;
    const sourceNoteFields = asList(attributes.allNotes, "allNotes").length ? ["allNotes"] : ["topNotes", "middleNotes", "baseNotes"].filter((field) => asList(attributes[field], field).length);
    const notes = [...new Set(sourceNoteFields.flatMap((field) => asList(attributes[field], field, (value) => alias(value, NOTE_ALIASES))))];
    const allNotesComplete = sourceNoteFields.includes("allNotes") || ["topNotes", "middleNotes", "baseNotes"].every((field) => asList(attributes[field], field).length > 0);
    const exclusions = [];
    const constraints = [];
    const values = [];
    if (productTypes.length && !productTypes.includes(normalizeText2(product.productType))) exclusions.push("product_type_not_allowed");
    const add = /* @__PURE__ */ __name((key, weight, score2, fields, matched = []) => values.push(scoreCriterion({
      key,
      weight,
      score: score2,
      product,
      fields,
      evidenceStore,
      allowReported,
      matched
    })), "add");
    if (preferredFamilies.length) {
      const actual = asList(attributes.scentFamilies, "scentFamilies", (value) => alias(value, FAMILY_ALIASES));
      const score2 = overlapScore(preferredFamilies, actual);
      add("scentFamilies", 25, score2, ["scentFamilies"], score2 === null ? [] : actual);
    }
    if (preferredNotes.length) {
      const score2 = overlapScore(preferredNotes, notes);
      add("notes", 30, score2, sourceNoteFields, notes);
    }
    if (avoidedNotes.length) {
      const matches = avoidedNotes.filter((note) => notes.includes(note));
      if (matches.length) {
        const evidence = sourceNoteFields.length ? resolveEvidence(product, sourceNoteFields, evidenceStore, allowReported) : { eligible: !evidenceStore, status: "missing_evidence", ids: [] };
        exclusions.push(evidence.eligible ? "contains_avoided_notes" : "avoidance_evidence_not_eligible");
        values.push({
          key: "avoidNotes",
          weight: 25,
          score: evidence.eligible ? 0 : null,
          status: evidence.eligible ? "constraint_failed" : evidence.status,
          matched: []
        });
      } else if (!allNotesComplete) {
        exclusions.push("avoidance_not_verifiable");
        values.push({ key: "avoidNotes", weight: 25, score: null, status: "incomplete_note_coverage", matched: [] });
      } else add("avoidNotes", 25, 100, sourceNoteFields);
    }
    if (preferredCharacters.length) {
      const actual = asList(attributes.characterTraits, "characterTraits", (value) => alias(value, CHARACTER_ALIASES));
      const score2 = overlapScore(preferredCharacters, actual);
      add("characterTraits", 15, score2, ["characterTraits"], actual);
    }
    if (avoidedCharacters.length) {
      const actual = asList(attributes.characterTraits, "characterTraits", (value) => alias(value, CHARACTER_ALIASES));
      if (!actual.length) {
        exclusions.push("character_avoidance_not_verifiable");
        values.push({ key: "avoidCharacters", weight: 15, score: null, status: "not_verifiable", matched: [] });
      } else if (avoidedCharacters.some((item) => actual.includes(item))) {
        const evidence = resolveEvidence(product, ["characterTraits"], evidenceStore, allowReported);
        exclusions.push(evidence.eligible ? "contains_avoided_characters" : "character_avoidance_evidence_not_eligible");
        values.push({
          key: "avoidCharacters",
          weight: 15,
          score: evidence.eligible ? 0 : null,
          status: evidence.eligible ? "constraint_failed" : evidence.status,
          matched: []
        });
      } else add("avoidCharacters", 15, 100, ["characterTraits"]);
    }
    if (occasion) {
      const actual = [...asList(attributes.timesOfDay, "timesOfDay"), ...asList(attributes.occasionTags, "occasionTags")].map(normalizeText2);
      const aliases = OCCASION_ALIASES[occasion] ?? [occasion];
      const score2 = actual.some((value) => (OCCASION_ALIASES[value] ?? [value]).some((item) => aliases.includes(item))) ? 100 : 0;
      const fields = ["timesOfDay", "occasionTags"].filter((field) => asList(attributes[field], field).length);
      add("occasion", 10, fields.length ? score2 : null, fields, actual);
    }
    if (climate) {
      const actual = asList(attributes.climateTags, "climateTags").map(normalizeText2);
      const aliases = CLIMATE_ALIASES[climate] ?? [climate];
      const score2 = actual.some((value) => (CLIMATE_ALIASES[value] ?? [value]).some((item) => aliases.includes(item))) ? 100 : 0;
      add("climate", 10, actual.length ? score2 : null, ["climateTags"], actual);
    }
    if (intensity) add(
      "intensity",
      6,
      levelScore(attributes.intensityLevel, intensity, "intensity", LEVELS),
      ["intensityLevel"],
      [normalizeText2(attributes.intensityLevel ?? "")]
    );
    if (projection) add(
      "projection",
      4,
      levelScore(attributes.projectionLevel, projection, "projection", PROJECTION),
      ["projectionLevel"],
      [normalizeText2(attributes.projectionLevel ?? "")]
    );
    const ceiling = /* @__PURE__ */ __name((key, field, target, levels, weight) => {
      const raw = attributes[field];
      if (raw === void 0 || raw === null) {
        exclusions.push(key + "_not_verifiable");
        constraints.push({ key, status: "not_verifiable", value: null, maximum: target });
        values.push({ key, weight, score: null, status: "not_verifiable", matched: [] });
        return;
      }
      const actual = levels[normalizeText2(raw)], maximum = levels[normalizeText2(target)];
      if (!actual || !maximum) throw new TypeError(key + " must use a supported ordinal level");
      const evidence = resolveEvidence(product, [field], evidenceStore, allowReported);
      if (!evidence.eligible) {
        exclusions.push(key + "_evidence_not_eligible");
        constraints.push({ key, status: evidence.status, value: raw, maximum: target });
        values.push({ key, weight, score: null, status: evidence.status, matched: [] });
        return;
      }
      const passed = actual <= maximum;
      constraints.push({ key, status: passed ? "satisfied" : "exceeded", value: raw, maximum: target });
      if (!passed) exclusions.push(key + "_above_limit");
      values.push({
        key,
        weight,
        score: passed ? 100 : 0,
        status: passed ? "scored" : "constraint_failed",
        evidenceStatus: evidence.status,
        evidenceIds: evidence.ids,
        matched: passed ? ["within_limit"] : []
      });
    }, "ceiling");
    if (maxIntensity) ceiling("maxIntensity", "intensityLevel", maxIntensity, LEVELS, 8);
    if (maxProjection) ceiling("maxProjection", "projectionLevel", maxProjection, PROJECTION, 8);
    if (maxSillage) ceiling("maxSillage", "sillageLevel", maxSillage, SILLAGE, 6);
    const scored = values.filter((item) => item.score !== null);
    const scoredWeight = scored.reduce((sum, item) => sum + item.weight, 0);
    const score = scoredWeight ? scored.reduce((sum, item) => sum + item.score * item.weight, 0) / scoredWeight : null;
    const coverage = requestedWeight ? scoredWeight / requestedWeight * 100 : 0;
    const eligible2 = exclusions.length === 0 && score !== null && coverage >= minimumMatchCoverage;
    const reasons = scored.filter((item) => item.score >= 60).map((item) => ({
      scentFamilies: "Coincide con las familias olfativas que buscas.",
      notes: "Incluye notas que mencionaste.",
      characterTraits: "Su car\xE1cter coincide con tus preferencias.",
      occasion: "Su ficha lo relaciona con la ocasi\xF3n indicada.",
      climate: "Su perfil tiene compatibilidad con el clima indicado.",
      intensity: "La intensidad registrada se aproxima a la que prefieres.",
      projection: "La proyecci\xF3n registrada se aproxima a la que buscas.",
      maxIntensity: "La intensidad registrada est\xE1 dentro del l\xEDmite solicitado.",
      maxProjection: "La proyecci\xF3n registrada est\xE1 dentro del l\xEDmite solicitado.",
      maxSillage: "La estela registrada est\xE1 dentro del l\xEDmite solicitado."
    })[item.key]).filter(Boolean);
    const statuses = [...new Set(scored.map((item) => item.evidenceStatus ?? "not_assessed"))];
    const evidenceStatus = !evidenceStore ? "not_assessed" : statuses.includes("reported") ? "reported" : statuses.includes("cross_checked") ? "cross_checked" : "verified";
    const caveats = [];
    if (!evidenceStore) caveats.push("Los atributos del cat\xE1logo se utilizaron sin verificaci\xF3n independiente.");
    if (values.some((item) => item.score === null)) caveats.push("Una o m\xE1s preferencias carecen de datos o evidencia elegible.");
    if (sourceNoteFields.length && !allNotesComplete) caveats.push("La pir\xE1mide de notas es parcial; no se afirma que las notas no registradas est\xE9n ausentes.");
    const explanation = Object.freeze({
      headline: reasons.length ? "Esta opci\xF3n coincide con varias preferencias expresadas." : "No hay suficientes coincidencias positivas para justificar esta opci\xF3n.",
      reasons: Object.freeze(reasons),
      tradeoffs: Object.freeze(scored.filter((item) => item.score < 40).map((item) => ({ criterion: item.key, score: item.score }))),
      evidenceNote: evidenceStore ? "La evidencia enlazada se evalu\xF3 bajo la pol\xEDtica configurada." : "Las coincidencias utilizan atributos del cat\xE1logo no verificados independientemente; esto no certifica la calidad ni el rendimiento."
    });
    return Object.freeze({
      id: product.id,
      name: product.name,
      productType: product.productType,
      score: score === null ? null : Number(score.toFixed(1)),
      coverage: Number(coverage.toFixed(1)),
      eligibility: exclusions.length ? "excluded" : eligible2 ? "eligible" : score === null ? "insufficient_data" : "insufficient_coverage",
      exclusions: Object.freeze(exclusions),
      constraints: Object.freeze(constraints),
      matchedCriteria: Object.freeze(scored.filter((item) => item.score >= 60).map((item) => item.key)),
      reasons: Object.freeze(reasons),
      explanation,
      breakdown: Object.freeze(values.map((item) => Object.freeze(item))),
      evidenceStatus,
      evidenceNote: explanation.evidenceNote,
      caveats: Object.freeze(caveats)
    });
  });
  const ranking = results.sort((a2, b2) => {
    const aEligible = a2.eligibility === "eligible", bEligible = b2.eligibility === "eligible";
    if (aEligible !== bEligible) return aEligible ? -1 : 1;
    if (a2.score === null && b2.score === null) return a2.name.localeCompare(b2.name);
    if (a2.score === null) return 1;
    if (b2.score === null) return -1;
    return b2.score - a2.score;
  }).map((item, index) => Object.freeze({ ...item, position: index + 1 }));
  const eligible = ranking.filter((item) => item.eligibility === "eligible");
  const first = eligible[0] ?? null;
  const tied = first !== null && eligible.filter((item) => Math.abs(item.score - first.score) < 0.05).length > 1;
  const decision = !first ? "no_eligible_match" : tied ? "tie" : "matched";
  return Object.freeze({
    decision,
    winnerId: decision === "matched" ? first.id : null,
    summary: decision === "matched" ? "Se encontr\xF3 una opci\xF3n con mayor compatibilidad entre las candidatas evaluadas." : decision === "tie" ? "Hay un empate entre las opciones con mayor compatibilidad; no se fuerza un ganador." : "No hay una opci\xF3n suficientemente respaldada por los datos y l\xEDmites solicitados.",
    minimumMatchCoverage,
    evidenceMode: evidenceStore ? allowReported ? "strict_with_reported_opt_in" : "strict" : "not_assessed",
    requestedPreferences: Object.freeze({
      preferredFamilies: Object.freeze(preferredFamilies),
      preferredNotes: Object.freeze(preferredNotes),
      avoidNotes: Object.freeze(avoidedNotes),
      preferredCharacters: Object.freeze(preferredCharacters),
      avoidCharacters: Object.freeze(avoidedCharacters),
      occasion,
      climate,
      intensity,
      projection,
      maxIntensity,
      maxProjection,
      maxSillage,
      productTypes: Object.freeze(productTypes)
    }),
    ranking: Object.freeze(ranking),
    limitations: Object.freeze([
      "Los datos faltantes no se consideran coincidencias.",
      "Una pir\xE1mide incompleta no demuestra la ausencia de una nota.",
      "Los l\xEDmites de intensidad, proyecci\xF3n y estela son restricciones obligatorias; los valores desconocidos no los superan.",
      "La puntuaci\xF3n expresa ajuste a preferencias, no calidad universal ni rendimiento garantizado.",
      "Sin EvidenceStore, los atributos permanecen sin verificaci\xF3n independiente."
    ])
  });
}
__name(matchFragrances, "matchFragrances");

// src/advisor/fragrance/customer-explanation.mjs
function formatPerformance(profile) {
  if (!profile) return [];
  const lines = [];
  if (profile.longevity?.status === "estimated") {
    lines.push("Duraci\xF3n estimada: " + profile.longevity.display + ".");
  }
  if (profile.projectionDuration?.status === "estimated") {
    lines.push("Proyecci\xF3n perceptible estimada: " + profile.projectionDuration.display + ".");
  }
  if (profile.intensity?.status === "estimated") {
    lines.push("Intensidad registrada: " + profile.intensity.label + ".");
  }
  if (profile.projection?.status === "estimated") {
    lines.push("Proyecci\xF3n registrada: " + profile.projection.label + ".");
  }
  return lines;
}
__name(formatPerformance, "formatPerformance");
function buildFragranceCustomerExplanation({ preferenceMatch, performance: performance2 = [] } = {}) {
  if (!preferenceMatch || !Array.isArray(preferenceMatch.ranking)) {
    return Object.freeze({
      decision: "needs_clarification",
      text: "Necesito conocer un poco m\xE1s sobre el aroma, la ocasi\xF3n o la intensidad que buscas para recomendarte con fundamento.",
      reasons: Object.freeze([]),
      performance: Object.freeze([]),
      disclaimer: "No se ha seleccionado un perfume."
    });
  }
  if (preferenceMatch.decision === "tie") {
    return Object.freeze({
      decision: "tie",
      text: "Hay dos o m\xE1s perfumes con una compatibilidad similar con tus preferencias. Prefiero mostrarte las alternativas y explicarte sus diferencias antes que elegir uno sin una ventaja clara.",
      reasons: Object.freeze([]),
      performance: Object.freeze([]),
      disclaimer: "No se ha seleccionado un ganador \xFAnico."
    });
  }
  const winner = preferenceMatch.ranking.find((item) => item.eligibility === "eligible");
  if (!winner) {
    return Object.freeze({
      decision: "no_eligible_match",
      text: "Con la informaci\xF3n disponible no puedo justificar una recomendaci\xF3n fiable. Prefiero preguntarte un poco m\xE1s antes que sugerirte un perfume sin suficiente coincidencia.",
      reasons: Object.freeze([]),
      performance: Object.freeze([]),
      disclaimer: "No se ha seleccionado un perfume porque faltan coincidencias o datos suficientes."
    });
  }
  const reasons = winner.explanation?.reasons ?? [];
  const performanceProfile = performance2.find((item) => item.productId === winner.id);
  const performanceLines = formatPerformance(performanceProfile);
  const opening = "Te recomiendo considerar " + winner.name + " porque coincide con tus preferencias.";
  const reasonText = reasons.length ? " " + reasons.join(" ") : " La informaci\xF3n disponible muestra una coincidencia general, pero no hay suficientes detalles para explicar criterios concretos.";
  const performanceText = performanceLines.length ? " " + performanceLines.join(" ") : " No tengo un rango de rendimiento respaldado por evidencia suficiente para comunicarte su duraci\xF3n o proyecci\xF3n.";
  const disclaimer = "Son estimaciones y caracter\xEDsticas documentadas, no garant\xEDas. El rendimiento puede variar seg\xFAn la piel, la aplicaci\xF3n, la temperatura y la humedad.";
  return Object.freeze({
    decision: "recommended",
    productId: winner.id,
    productName: winner.name,
    matchScore: winner.score,
    matchCoverage: winner.coverage,
    text: opening + reasonText + performanceText + " " + disclaimer,
    reasons: Object.freeze([...reasons]),
    performance: Object.freeze(performanceLines),
    disclaimer
  });
}
__name(buildFragranceCustomerExplanation, "buildFragranceCustomerExplanation");

// src/advisor/fragrance/advisor.mjs
var normalizeText3 = /* @__PURE__ */ __name((value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim(), "normalizeText");
function splitList(value) {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value !== "string" || !value.trim()) return [];
  return value.split(/[,;|\n/]+/u).map((item) => item.trim()).filter(Boolean);
}
__name(splitList, "splitList");
function getRequestedCategory(message) {
  const text2 = normalizeText3(message);
  if (/\b(body\s?mist|body\s?spray|bruma corporal)\b/u.test(text2)) return "body-mist";
  if (/\b(decant|decants|muestra fraccionada|muestras fraccionadas)\b/u.test(text2)) return "decants";
  return "perfumes";
}
__name(getRequestedCategory, "getRequestedCategory");
function getRequestedProductTypes(message) {
  const text2 = normalizeText3(message);
  if (/\b(body\s?mist|bruma corporal)\b/u.test(text2)) return ["body_mist"];
  if (/\bbody\s?spray\b/u.test(text2)) return ["body_spray"];
  if (/\b(travel spray|spray de viaje)\b/u.test(text2)) return ["travel_spray"];
  if (/\b(manufacturer sample|muestra del fabricante|muestra de fabricante)\b/u.test(text2)) return ["manufacturer_sample"];
  return null;
}
__name(getRequestedProductTypes, "getRequestedProductTypes");
function getCommercialFilters(message) {
  const text2 = normalizeText3(message);
  let classification = null;
  if (/\b(inspiracion|inspiraciones|inspirado|inspirada)\b/u.test(text2)) classification = "inspiracion";
  else if (/\b(generico|generica)\b/u.test(text2)) classification = "generico";
  else if (/\b(original|originales)\b/u.test(text2)) classification = "original";
  let commercialFamily = null;
  if (/\barabe\b/u.test(text2)) commercialFamily = "arabe";
  else if (/\bdisenador\b/u.test(text2)) commercialFamily = "disenador";
  else if (/\bnicho\b/u.test(text2)) commercialFamily = "nicho";
  return { classification, commercialFamily };
}
__name(getCommercialFilters, "getCommercialFilters");
function getInspirationReference(message) {
  const normalized = normalizeText3(message);
  const match = normalized.match(/\b(?:inspirad[oa]s? en|inspiracion de|inspiracion del perfume|parecido a|similar a|tipo|estilo de|como)\s+([a-z0-9][a-z0-9 .'-]{1,70}?)(?=\s+(?:por|hasta|con presupuesto|menos de|maximo|de menos de)\b|$)/u);
  return match?.[1]?.trim() || null;
}
__name(getInspirationReference, "getInspirationReference");
function parseBudget(message, primaryCurrency) {
  const searchable = normalizeText3(message);
  const marker = "(us\\$|c\\$|usd|nio|\\$)";
  const number = "(\\d{1,7}(?:[.,]\\d{1,2})?)";
  const match = searchable.match(new RegExp(
    "(?:hasta|maximo|menos de|presupuesto(?: de)?|no mas de)\\s*" + marker + "?\\s*" + number,
    "iu"
  )) || searchable.match(new RegExp(marker + "\\s*" + number, "iu"));
  if (!match) return null;
  const currencyToken = (match[1] || "").toUpperCase();
  const amount = Number(String(match[2] || "").replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const currency = currencyToken === "C$" || currencyToken === "NIO" ? "NIO" : currencyToken === "US$" || currencyToken === "USD" || currencyToken === "$" ? "USD" : primaryCurrency;
  return { amount, currency };
}
__name(parseBudget, "parseBudget");
function priceEntries(product) {
  const prices = product.prices;
  if (Array.isArray(prices)) {
    return prices.filter((item) => item && typeof item.currency === "string" && Number.isFinite(Number(item.amount))).map((item) => ({
      currency: item.currency.toUpperCase(),
      amount: Number(item.amount)
    }));
  }
  if (prices && typeof prices === "object") {
    return Object.entries(prices).filter(([currency, amount]) => /^[A-Z]{3}$/u.test(currency) && Number.isFinite(Number(amount))).map(([currency, amount]) => ({ currency, amount: Number(amount) }));
  }
  if (product.price && typeof product.price.currency === "string" && Number.isFinite(Number(product.price.amount))) {
    return [{ currency: product.price.currency.toUpperCase(), amount: Number(product.price.amount) }];
  }
  return [];
}
__name(priceEntries, "priceEntries");
function getPrice(product, currency) {
  return priceEntries(product).find((item) => item.currency === currency)?.amount;
}
__name(getPrice, "getPrice");
function canonicalLevel(value, aliases) {
  if (typeof value !== "string" || !value.trim()) return value;
  const key = normalizeText3(value).replace(/[_-]+/gu, " ");
  return aliases[key] ?? key.replace(/\s+/gu, "_");
}
__name(canonicalLevel, "canonicalLevel");
var INTENSITY_LEVELS2 = Object.freeze({
  suave: "soft",
  moderada: "moderate",
  intensa: "strong",
  "muy intensa": "very_strong"
});
var PROJECTION_LEVELS2 = Object.freeze({
  cercana: "close",
  moderada: "moderate",
  alta: "strong",
  "muy alta": "very_strong"
});
var SILLAGE_LEVELS2 = Object.freeze({
  baja: "low",
  moderada: "moderate",
  alta: "strong",
  "muy alta": "very_strong"
});
function mapProduct(product) {
  const source = product.attributes ?? {};
  const attributes = { ...source };
  const sourceFamilies = splitList(source.scentFamilies ?? source.olfactoryFamily ?? source.aroma);
  const family = sourceFamilies.filter((value) => !["fresca", "fresco", "fresh"].includes(normalizeText3(value)));
  const top = splitList(source.topNotes);
  const heart = splitList(source.heartNotes ?? source.middleNotes);
  const base = splitList(source.baseNotes);
  if (family.length) attributes.scentFamilies = family;
  if (top.length) attributes.topNotes = top;
  if (heart.length) attributes.middleNotes = heart;
  if (base.length) attributes.baseNotes = base;
  for (const key of ["characterTraits", "timesOfDay", "occasionTags", "climateTags"]) {
    const values = splitList(source[key]);
    if (values.length) attributes[key] = values;
  }
  if (sourceFamilies.some((value) => ["fresca", "fresco", "fresh"].includes(normalizeText3(value)))) {
    attributes.characterTraits = [.../* @__PURE__ */ new Set([...attributes.characterTraits || [], "fresh"])];
  }
  if (attributes.intensityLevel !== void 0) attributes.intensityLevel = canonicalLevel(attributes.intensityLevel, INTENSITY_LEVELS2);
  if (attributes.projectionLevel !== void 0) attributes.projectionLevel = canonicalLevel(attributes.projectionLevel, PROJECTION_LEVELS2);
  if (attributes.sillageLevel !== void 0) attributes.sillageLevel = canonicalLevel(attributes.sillageLevel, SILLAGE_LEVELS2);
  for (const { currency, amount } of priceEntries(product)) {
    if (Number.isFinite(amount) && amount > 0 && currency === "USD") attributes.priceUSD = amount;
    if (Number.isFinite(amount) && amount > 0 && currency === "NIO") attributes.priceNIO = amount;
  }
  return normalizeFragranceProduct({
    id: String(product.id),
    name: String(product.name),
    productType: String(product.productType),
    brand: typeof source.brand === "string" && source.brand.trim() ? source.brand.trim() : void 0,
    attributes
  });
}
__name(mapProduct, "mapProduct");
function publicCandidate(product, ranking, categories) {
  const category = categories.find((item) => String(item.id) === String(product.catalogCategoryId));
  const prices = priceEntries(product);
  return {
    id: String(product.id),
    slug: product.slug || normalizeText3(product.name).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""),
    name: product.name,
    productType: product.productType,
    categoryName: product.categoryName ?? category?.name ?? "Perfumer\xEDa JB",
    classification: product.attributes?.classification ?? null,
    commercialFamily: product.attributes?.commercialFamily ?? null,
    inspiredBy: product.attributes?.inspiredBy ?? null,
    inspiredBrand: product.attributes?.inspiredBrand ?? null,
    prices,
    images: Array.isArray(product.images) ? product.images : [],
    score: ranking.score,
    coverage: ranking.coverage,
    eligibility: ranking.eligibility,
    reasons: ranking.reasons ?? []
  };
}
__name(publicCandidate, "publicCandidate");
function result(decision, text2, extra = {}) {
  return {
    decision,
    explanation: {
      decision,
      text: text2,
      reasons: [],
      performance: [],
      disclaimer: "La recomendaci\xF3n usa los atributos registrados en el cat\xE1logo; no certifica calidad ni garantiza el rendimiento."
    },
    candidates: [],
    filters: {},
    ...extra
  };
}
__name(result, "result");
function buildFragranceAdvice({ products = [], categories = [], message, primaryCurrency = "USD" } = {}) {
  if (typeof message !== "string" || !message.trim()) throw new TypeError("Escrib\xED qu\xE9 tipo de fragancia est\xE1s buscando.");
  if (message.length > 2e3) throw new TypeError("El mensaje no debe superar los 2,000 caracteres.");
  const parsed = parseFragranceCustomerMessage(message);
  const categoryId = getRequestedCategory(message);
  const requestedProductTypes = getRequestedProductTypes(message);
  const commercial = getCommercialFilters(message);
  const inspirationReference = commercial.classification === "inspiracion" ? getInspirationReference(message) : null;
  const budget = parseBudget(message, primaryCurrency);
  if (parsed.needsClarification && !inspirationReference) {
    return result(
      "needs_clarification",
      "Contame un poco m\xE1s: \xBFprefer\xEDs un aroma fresco, dulce, floral o amaderado? Tambi\xE9n pod\xE9s decirme para qu\xE9 ocasi\xF3n lo busc\xE1s y qu\xE9 intensidad te gusta. Si busc\xE1s una Inspiraci\xF3n, tambi\xE9n pod\xE9s decirme el perfume original que ten\xE9s como referencia.",
      { filters: { categoryId, classification: commercial.classification, commercialFamily: commercial.commercialFamily, budget: budget ? { amount: budget.amount, currency: budget.currency } : null }, signals: parsed.signals }
    );
  }
  if (commercial.classification === "inspiracion") {
    commercial.commercialFamily = null;
  }
  let candidates = products.filter((product) => ["published", "active"].includes(product.status) && product.categoryId === categoryId && product.productType !== "perfume_set" && (!requestedProductTypes || requestedProductTypes.includes(product.productType)));
  if (commercial.classification) {
    candidates = candidates.filter((product) => normalizeText3(product.attributes?.classification) === commercial.classification);
  }
  if (commercial.commercialFamily) {
    candidates = candidates.filter((product) => normalizeText3(product.attributes?.commercialFamily) === commercial.commercialFamily);
  }
  if (inspirationReference) {
    const reference = normalizeText3(inspirationReference);
    candidates = candidates.filter((product) => {
      const attributes = product.attributes ?? {};
      const referenceFields = normalizeText3([attributes.inspiredBy, attributes.inspiredBrand].filter(Boolean).join(" "));
      return referenceFields.includes(reference);
    });
  }
  if (budget) {
    candidates = candidates.filter((product) => {
      const price = getPrice(product, budget.currency);
      return price !== void 0 && Number.isFinite(Number(price)) && Number(price) <= budget.amount;
    });
  }
  const explicitCurrency = /US\$|C\$|\bUSD\b|\bNIO\b|\$/iu.test(message);
  const filters = {
    categoryId,
    productTypes: requestedProductTypes,
    classification: commercial.classification,
    commercialFamily: commercial.commercialFamily,
    inspirationReference,
    budget: budget ? { amount: budget.amount, currency: budget.currency } : null,
    budgetCurrencySource: budget && !explicitCurrency ? "catalog_primary_currency" : null
  };
  if (!candidates.length) {
    return result(
      "no_catalog_candidates",
      "No encontr\xE9 fragancias publicadas que cumplan esos filtros en el cat\xE1logo actual. Prob\xE1 ampliar el presupuesto o quitar una clasificaci\xF3n.",
      { filters, signals: parsed.signals }
    );
  }
  const normalized = [];
  const byId = /* @__PURE__ */ new Map();
  for (const product of candidates.slice(0, 100)) {
    try {
      const mapped = mapProduct(product);
      normalized.push(mapped);
      byId.set(mapped.id, product);
    } catch {
    }
  }
  if (!normalized.length) {
    return result(
      "no_catalog_candidates",
      "Los productos encontrados no tienen todav\xEDa los datos m\xEDnimos de formato que necesita el asesor. Revis\xE1 el tipo y la ficha de esos productos en el Admin.",
      { filters, signals: parsed.signals }
    );
  }
  const productTypes = [...new Set(normalized.map((item) => item.productType))];
  if (productTypes.length > 1) {
    return result(
      "needs_product_type_clarification",
      "Encontr\xE9 varios formatos distintos. Para no comparar productos que no son equivalentes, decime si busc\xE1s perfume, aceite/attar, body mist o decant.",
      { filters, availableFormats: productTypes, signals: parsed.signals }
    );
  }
  const matched = inspirationReference && parsed.needsClarification ? {
    decision: "matched",
    ranking: normalized.map((item) => ({
      id: item.id,
      name: item.name,
      score: 100,
      coverage: 100,
      eligibility: "eligible",
      reasons: ["La ficha registra como referencia " + inspirationReference + "."],
      explanation: { reasons: ["La ficha registra como referencia " + inspirationReference + "."] }
    })),
    limitations: ["La coincidencia se basa en el perfume o marca de referencia registrado; no compara todav\xEDa preferencias olfativas adicionales."]
  } : matchFragrances({ products: normalized, preferences: parsed.preferences, minimumMatchCoverage: 60 });
  const explanation = buildFragranceCustomerExplanation({ preferenceMatch: matched, performance: [] });
  return {
    decision: matched.decision,
    explanation,
    candidates: matched.ranking.slice(0, 3).map((item) => publicCandidate(byId.get(item.id), item, categories)),
    filters,
    signals: parsed.signals,
    limitations: matched.limitations,
    candidateLimit: 100
  };
}
__name(buildFragranceAdvice, "buildFragranceAdvice");

// public/assets/catalog-publication.js
function normalizeText4(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
}
__name(normalizeText4, "normalizeText");
function slugifyCatalogValue(value) {
  return normalizeText4(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}
__name(slugifyCatalogValue, "slugifyCatalogValue");
function normalizeCatalogAvailability(value) {
  const normalized = normalizeText4(value).replace(/[\s-]+/gu, "_");
  if (["on_order", "bajo_pedido", "por_encargo", "pedido"].includes(normalized)) return "on_order";
  if (["out_of_stock", "agotado", "sin_stock", "unavailable"].includes(normalized)) return "out_of_stock";
  if (["available", "disponible", "in_stock", "en_stock"].includes(normalized)) return "available";
  return normalized ? "unknown" : "";
}
__name(normalizeCatalogAvailability, "normalizeCatalogAvailability");
function resolveCatalogAvailability(product) {
  const rawAvailability = product?.attributes?.availability ?? product?.availability;
  const explicit = normalizeCatalogAvailability(rawAvailability);
  if (explicit === "on_order" || explicit === "out_of_stock") return explicit;
  const rawQuantity = product?.stockQuantity ?? product?.stock_quantity;
  if (rawQuantity !== void 0 && rawQuantity !== null && rawQuantity !== "") {
    const quantity = Number(rawQuantity);
    if (Number.isFinite(quantity) && quantity >= 0) {
      return quantity > 0 ? "available" : "out_of_stock";
    }
  }
  if (explicit === "available") return "available";
  return String(rawAvailability ?? "").trim() ? "unknown" : "available";
}
__name(resolveCatalogAvailability, "resolveCatalogAvailability");
function addCollection(collections, value) {
  if (!value || typeof value !== "object") return;
  const id = String(value.id ?? "").trim();
  const name = String(value.name ?? "").trim();
  if (!id || !name || collections.some((item) => item.id === id)) return;
  collections.push({ id, name, kind: value.kind, slug: value.slug ?? "" });
}
__name(addCollection, "addCollection");
function getCatalogProductCollections(product, category = null) {
  const collections = [];
  if (category && (category.id != null || category.slug || category.name)) {
    const slug = slugifyCatalogValue(category.slug || category.name || category.id);
    if (slug) addCollection(collections, {
      id: "category:" + slug,
      name: category.name || category.slug || String(category.id),
      kind: "category",
      slug
    });
  }
  const attributes = product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
  const classification = String(attributes.classification ?? "").trim();
  const classificationSlug = slugifyCatalogValue(classification);
  const family = String(attributes.commercialFamily ?? "").trim();
  const familySlug = slugifyCatalogValue(family);
  const normalizedClassification = normalizeText4(classification);
  if (normalizedClassification === "inspiracion" || !familySlug && classificationSlug) {
    const label = normalizedClassification === "inspiracion" ? "Inspiraciones" : normalizedClassification === "original" ? "Originales" : normalizedClassification === "generico" ? "Gen\xE9ricos" : classification;
    addCollection(collections, {
      id: "classification:" + classificationSlug,
      name: label,
      kind: "classification",
      slug: classificationSlug
    });
  } else if (familySlug) {
    addCollection(collections, {
      id: "family:" + familySlug,
      name: family,
      kind: "family",
      slug: familySlug
    });
  }
  return collections;
}
__name(getCatalogProductCollections, "getCatalogProductCollections");
function projectCatalogPublication(product, { category = null } = {}) {
  const collections = getCatalogProductCollections(product, category);
  return {
    availability: resolveCatalogAvailability(product),
    collectionIds: collections.map((item) => item.id)
  };
}
__name(projectCatalogPublication, "projectCatalogPublication");
function buildCatalogCollectionIndex({ categories = [], segments = [], products = [] } = {}) {
  const collections = [];
  for (const category of Array.isArray(categories) ? categories : []) {
    if (!category || category.isActive === false || category.is_active === false || category.active === false) continue;
    const slug = slugifyCatalogValue(category.slug || category.name || category.id);
    if (!slug) continue;
    addCollection(collections, {
      id: "category:" + slug,
      name: category.name || category.slug || String(category.id),
      kind: "category",
      slug
    });
  }
  for (const segment of Array.isArray(segments) ? segments : []) {
    if (!segment || !segment.id || !segment.label) continue;
    const kind = String(segment.id).startsWith("family:") ? "family" : "classification";
    const slug = String(segment.id).includes(":") ? String(segment.id).slice(String(segment.id).indexOf(":") + 1) : "";
    addCollection(collections, {
      id: String(segment.id),
      name: segment.label,
      kind,
      slug
    });
  }
  for (const product of Array.isArray(products) ? products : []) {
    const category = product && (product.categoryId != null || product.categoryName || product.categorySlug) ? { id: product.categoryId, name: product.categoryName, slug: product.categorySlug } : null;
    for (const reference of getCatalogProductCollections(product, category)) {
      addCollection(collections, reference);
    }
  }
  const order = { category: 0, classification: 1, family: 2 };
  return collections.sort(
    (a2, b2) => (order[a2.kind] ?? 9) - (order[b2.kind] ?? 9) || a2.name.localeCompare(b2.name, "es", { sensitivity: "base" })
  );
}
__name(buildCatalogCollectionIndex, "buildCatalogCollectionIndex");

// src/engines/nexora/perfumery-template.mjs
var f = /* @__PURE__ */ __name((key, sourceKey, es2, en, type, extra = {}) => ({
  key,
  sourceKey,
  label: { es: es2, en },
  type,
  required: false,
  showPublic: true,
  searchable: false,
  width: type === "textarea" ? "full" : "half",
  ...extra
}), "f");
var template = {
  id: "nexora-perfumery",
  version: 8,
  categories: [
    {
      id: "perfumes",
      name: { es: "Perfumes", en: "Perfumes" },
      productTypes: ["perfume", "traditional_attar", "concentrated_perfume_oil", "attar_labelled_perfume_oil", "attar_oil", "travel_spray", "manufacturer_sample"],
      groups: [{
        id: "fragrance-profile",
        name: { es: "Clasificaci\xF3n y fragancia", en: "Classification & fragrance" },
        fields: [
          f("classification", "perfume_type", "Tipo de producto", "Product classification", "select", { options: ["Original", "Inspiraci\xF3n", "Gen\xE9rico"] }),
          f("commercialFamily", "commercial_family", "Familia comercial", "Commercial family", "select", { options: ["\xC1rabe", "Dise\xF1ador", "Nicho"], requiredWhen: { field: "classification", value: "Original" }, searchable: true }),
          f("brand", "brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("inspiredBy", "inspired_by", "Perfume de referencia", "Reference fragrance", "text", { searchable: true, requiredWhen: { field: "classification", value: "Inspiraci\xF3n" } }),
          f("inspiredBrand", "inspired_brand", "Marca original", "Original brand", "text", { searchable: true, requiredWhen: { field: "classification", value: "Inspiraci\xF3n" } }),
          f("concentration", "concentration", "Concentraci\xF3n", "Concentration", "select", { options: ["Parfum", "Extrait", "EDP", "EDT", "EDC", "Eau Fra\xEEche", "Aceite perfumado"], searchable: true }),
          f("volumeMl", "content", "Contenido", "Volume", "number", { unitDimension: "volume", unitCode: "ml", minimum: 0, exclusiveMinimum: true }),
          f("audience", "audience", "P\xFAblico objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"], searchable: true }),
          f("olfactoryFamily", "olfactory_family", "Familia olfativa espec\xEDfica", "Specific fragrance family", "text", { searchable: true }),
          f("topNotes", "top_notes", "Notas de salida", "Top notes", "textarea", { searchable: true }),
          f("heartNotes", "heart_notes", "Notas de coraz\xF3n", "Heart notes", "textarea", { searchable: true }),
          f("baseNotes", "base_notes", "Notas de fondo", "Base notes", "textarea", { searchable: true }),
          f("characterTraits", "character_traits", "Car\xE1cter del aroma", "Scent character", "text", { searchable: true }),
          f("intensityLevel", "intensity_level", "Intensidad", "Intensity", "select", { options: ["Suave", "Moderada", "Intensa", "Muy intensa"] }),
          f("projectionLevel", "projection_level", "Proyecci\xF3n", "Projection", "select", { options: ["Cercana", "Moderada", "Alta", "Muy alta"] }),
          f("sillageLevel", "sillage_level", "Estela", "Sillage", "select", { options: ["Baja", "Moderada", "Alta", "Muy alta"] }),
          f("timesOfDay", "times_of_day", "Ocasi\xF3n / momento", "Occasion / time of day", "text", { searchable: true }),
          f("climateTags", "climate_tags", "Clima recomendado", "Recommended climate", "text"),
          f("olfactoryNotes", "olfactory_notes", "Notas olfativas antiguas", "Legacy fragrance notes", "textarea", { showPublic: false })
        ]
      }]
    },
    {
      id: "body-mist",
      name: { es: "Body mist", en: "Body mist" },
      productTypes: ["body_mist", "body_spray"],
      groups: [{
        id: "body-mist-details",
        name: { es: "Detalles del body mist", en: "Body mist details" },
        fields: [
          f("brand", "body_mist_brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("aroma", "body_mist_aroma", "Aroma", "Scent", "text", { searchable: true }),
          f("volumeMl", "body_mist_content", "Contenido", "Volume", "number", { unitDimension: "volume", unitCode: "ml", minimum: 0, exclusiveMinimum: true }),
          f("audience", "body_mist_audience", "P\xFAblico objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"] }),
          f("olfactoryFamily", "body_mist_family", "Familia olfativa", "Fragrance family", "select", { options: ["Floral", "Frutal", "C\xEDtrica", "Dulce", "Fresca", "Amaderada", "Otra"] }),
          f("characterTraits", "body_mist_character_traits", "Car\xE1cter del aroma", "Scent character", "text", { searchable: true }),
          f("intensityLevel", "body_mist_intensity_level", "Intensidad", "Intensity", "select", { options: ["Suave", "Moderada", "Intensa", "Muy intensa"] }),
          f("projectionLevel", "body_mist_projection_level", "Proyecci\xF3n", "Projection", "select", { options: ["Cercana", "Moderada", "Alta", "Muy alta"] }),
          f("sillageLevel", "body_mist_sillage_level", "Estela", "Sillage", "select", { options: ["Baja", "Moderada", "Alta", "Muy alta"] }),
          f("timesOfDay", "body_mist_times_of_day", "Ocasi\xF3n / momento", "Occasion / time of day", "text"),
          f("climateTags", "body_mist_climate_tags", "Clima recomendado", "Recommended climate", "text")
        ]
      }]
    },
    {
      id: "sets",
      name: { es: "Sets", en: "Sets" },
      productTypes: ["perfume_set"],
      groups: [{
        id: "set-contents",
        name: { es: "Contenido del set", en: "Set contents" },
        fields: [
          f("brand", "set_brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("contents", "set_contents", "Productos incluidos", "Included products", "textarea"),
          f("pieceCount", "set_items_count", "Cantidad de piezas", "Number of pieces", "number", { unitDimension: "count", unitCode: "piezas", minimum: 1 }),
          f("audience", "set_audience", "P\xFAblico objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"] })
        ]
      }]
    },
    {
      id: "decants",
      name: { es: "Decants", en: "Decants" },
      productTypes: ["decant"],
      groups: [{
        id: "decant-source",
        name: { es: "Perfume de origen y presentaci\xF3n", en: "Source fragrance & presentation" },
        fields: [
          f("parentFragranceId", "parent_fragrance_id", "Perfume de origen", "Source fragrance", "text", { required: true }),
          f("volumeMl", "content", "Contenido del decant", "Decant volume", "number", { unitDimension: "volume", unitCode: "ml", required: true, minimum: 0, exclusiveMinimum: true })
        ]
      }]
    }
  ]
};
function getNexoraPerfumeryTemplate(locale = "es") {
  const lang = locale === "en" ? "en" : "es";
  return {
    id: template.id,
    version: template.version,
    categories: template.categories.map((category) => ({
      id: category.id,
      name: category.name[lang],
      productTypes: [...category.productTypes],
      groups: category.groups.map((group) => ({
        id: group.id,
        name: group.name[lang],
        fields: group.fields.map((definition) => ({
          ...definition,
          label: definition.label[lang],
          options: definition.options ? [...definition.options] : void 0
        }))
      }))
    }))
  };
}
__name(getNexoraPerfumeryTemplate, "getNexoraPerfumeryTemplate");

// src/engines/nexora/catalog-engine.mjs
var ACTIVE = /* @__PURE__ */ new Set(["active", "published"]);
var ALLOWED = /* @__PURE__ */ new Set(["active", "published", "draft", "inactive", "archived"]);
var CURRENCY = /^[A-Z]{3}$/u;
var isRecord = /* @__PURE__ */ __name((value) => value !== null && typeof value === "object" && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null), "isRecord");
var text = /* @__PURE__ */ __name((value, key) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(key + " must be a non-empty string");
  return value.trim();
}, "text");
var fieldsOf = /* @__PURE__ */ __name((category) => category.groups.flatMap((group) => group.fields), "fieldsOf");
function validateAttributes(attributes, category) {
  const definitions = new Map(fieldsOf(category).map((field) => [field.key, field]));
  for (const definition of definitions.values()) {
    const value = attributes[definition.key];
    const condition = definition.requiredWhen;
    const conditionMet = !condition || attributes[condition.field] === condition.value;
    if ((definition.required || conditionMet && Boolean(condition)) && (value === void 0 || value === null || value === "")) {
      throw new TypeError("product.attributes." + definition.key + " is required");
    }
    if (value === void 0 || value === null || value === "") continue;
    if (definition.type === "text" || definition.type === "textarea") {
      if (typeof value !== "string") throw new TypeError("product.attributes." + definition.key + " must be text");
    } else if (definition.type === "number") {
      if (!Number.isFinite(value)) throw new TypeError("product.attributes." + definition.key + " must be a finite number");
      if (definition.minimum !== void 0 && (definition.exclusiveMinimum ? value <= definition.minimum : value < definition.minimum)) {
        throw new TypeError("product.attributes." + definition.key + " is below its allowed minimum");
      }
    } else if (definition.type === "select" && (typeof value !== "string" || !definition.options.includes(value))) {
      throw new TypeError("product.attributes." + definition.key + " is not an allowed option");
    }
  }
  return definitions;
}
__name(validateAttributes, "validateAttributes");
function validateNexoraPerfumeryProduct(product, { products = [] } = {}) {
  if (!isRecord(product)) throw new TypeError("product must be an object");
  const id = text(product.id, "product.id");
  const name = text(product.name, "product.name");
  const categoryId = text(product.categoryId, "product.categoryId");
  const productType = text(product.productType, "product.productType").toLowerCase();
  const category = getNexoraPerfumeryTemplate().categories.find((item) => item.id === categoryId);
  if (!category) throw new TypeError("product.categoryId is not part of the NEXORA perfumery template");
  if (!category.productTypes.includes(productType)) throw new TypeError("product.productType is incompatible with category " + categoryId);
  if (product.status !== void 0 && !ALLOWED.has(product.status)) throw new TypeError("product.status is not supported");
  const attributes = product.attributes === void 0 ? {} : product.attributes;
  if (!isRecord(attributes)) throw new TypeError("product.attributes must be an object");
  validateAttributes(attributes, category);
  if (categoryId === "perfumes" && attributes.classification !== "Original") {
    delete attributes.commercialFamily;
  }
  if (categoryId === "perfumes" && attributes.classification === "Inspiraci\xF3n") {
    attributes.inspiredBy = text(attributes.inspiredBy, "product.attributes.inspiredBy");
    attributes.inspiredBrand = text(attributes.inspiredBrand, "product.attributes.inspiredBrand");
  }
  if (product.price !== void 0 && product.price !== null && (!isRecord(product.price) || !Number.isFinite(product.price.amount) || product.price.amount < 0 || typeof product.price.currency !== "string" || !CURRENCY.test(product.price.currency))) {
    throw new TypeError("product.price must contain a non-negative amount and an uppercase 3-letter currency code");
  }
  const images = product.images ?? [];
  if (!Array.isArray(images) || images.some((item) => !isRecord(item) || typeof item.path !== "string" || !item.path.trim())) {
    throw new TypeError("product.images must contain objects with a non-empty path");
  }
  const tags = product.tags ?? [];
  if (!Array.isArray(tags) || tags.some((item) => typeof item !== "string" || !item.trim())) {
    throw new TypeError("product.tags must be an array of non-empty strings");
  }
  if (productType === "decant") {
    const parentId = text(attributes.parentFragranceId, "product.attributes.parentFragranceId");
    const parent = products.find((item) => item?.id === parentId);
    if (!parent) throw new TypeError("product.attributes.parentFragranceId does not reference an existing catalog perfume");
    const parentCategory = getNexoraPerfumeryTemplate().categories.find((item) => item.id === parent.categoryId);
    if (parentCategory?.id !== "perfumes" || !parentCategory.productTypes.includes(parent.productType)) {
      throw new TypeError("product.attributes.parentFragranceId must reference a perfume, not another product type");
    }
    if (!ACTIVE.has(parent.status ?? "active")) {
      throw new TypeError("product.attributes.parentFragranceId must reference an active or published perfume");
    }
  }
  return {
    ...structuredClone(product),
    id,
    name,
    categoryId,
    productType,
    attributes: structuredClone(attributes),
    images: structuredClone(images),
    tags: [...tags],
    status: product.status ?? "active"
  };
}
__name(validateNexoraPerfumeryProduct, "validateNexoraPerfumeryProduct");
function projectNexoraPublicProduct(product, locale = "es") {
  const category = getNexoraPerfumeryTemplate(locale).categories.find((item) => item.id === product?.categoryId);
  if (!category || !ACTIVE.has(product?.status ?? "active")) return null;
  const publicKeys = new Set(fieldsOf(category).filter((item) => item.showPublic).map((item) => item.key));
  const attributes = isRecord(product.attributes) ? product.attributes : {};
  const projectedAttributes = Object.fromEntries(Object.entries(attributes).filter(([key]) => publicKeys.has(key)));
  if (category.id === "perfumes" && projectedAttributes.classification !== "Inspiraci\xF3n") {
    delete projectedAttributes.inspiredBy;
    delete projectedAttributes.inspiredBrand;
  }
  if (category.id === "perfumes" && projectedAttributes.classification !== "Original") {
    delete projectedAttributes.commercialFamily;
  }
  return {
    id: product.id,
    name: product.name,
    categoryId: product.categoryId,
    productType: product.productType,
    description: product.description ?? "",
    ...product.price ? { price: structuredClone(product.price) } : {},
    attributes: projectedAttributes,
    images: structuredClone(product.images ?? []),
    tags: [...product.tags ?? []],
    status: product.status ?? "active"
  };
}
__name(projectNexoraPublicProduct, "projectNexoraPublicProduct");

// src/engines/admin-engine.mjs
var PRODUCT_STATUSES = /* @__PURE__ */ new Set(["draft", "published", "inactive"]);
var SYSTEM_PRODUCT_FIELDS = Object.freeze([
  {
    key: "availability",
    label: "Disponibilidad",
    type: "select",
    options: ["available", "on_order"],
    required: false,
    showPublic: false,
    searchable: false,
    width: "half"
  }
]);
var FIELD_TYPES = /* @__PURE__ */ new Set(["text", "textarea", "number", "select", "multiselect", "boolean", "date"]);
var CURRENCY_CODE = /^[A-Z]{3}$/u;
var isObject = /* @__PURE__ */ __name((value) => value !== null && typeof value === "object" && !Array.isArray(value), "isObject");
var asText = /* @__PURE__ */ __name((value, field) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " must be a non-empty string");
  return value.trim();
}, "asText");
var active = /* @__PURE__ */ __name((item) => item?.isActive !== false && item?.is_active !== false && item?.active !== false, "active");
var valueOf = /* @__PURE__ */ __name((object, ...keys) => {
  for (const key of keys) if (object?.[key] !== void 0) return object[key];
  return void 0;
}, "valueOf");
function nexoraSlugify(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().trim().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "") || "producto";
}
__name(nexoraSlugify, "nexoraSlugify");
function templateDefinitions(categoryId) {
  const category = getNexoraPerfumeryTemplate().categories.find((item) => item.id === categoryId);
  if (!category) throw new TypeError("categoryId is not part of the NEXORA perfumery template");
  return category.groups.flatMap((group) => group.fields.map((field) => ({
    ...field,
    categoryId,
    required: Boolean(field.required)
  })));
}
__name(templateDefinitions, "templateDefinitions");
function normalizeCustomDefinition(definition) {
  const key = valueOf(definition, "key", "fieldKey", "field_key");
  const type = valueOf(definition, "type", "fieldType", "field_type") || "text";
  if (typeof key !== "string" || !key.trim()) throw new TypeError("Custom field definition requires a key");
  if (!FIELD_TYPES.has(type)) throw new TypeError("Unsupported custom field type: " + type);
  const options = Array.isArray(definition.options) ? definition.options : [];
  return {
    key,
    type,
    required: Boolean(valueOf(definition, "required", "isRequired", "is_required")),
    options,
    showPublic: valueOf(definition, "showPublic", "isPublic", "is_public") !== false,
    searchable: Boolean(valueOf(definition, "searchable", "isSearchable", "is_searchable")),
    unit: valueOf(definition, "unit", "unitCode", "unit_code") || null,
    categoryId: valueOf(definition, "categoryId", "category_id") ?? null
  };
}
__name(normalizeCustomDefinition, "normalizeCustomDefinition");
function allDefinitions(categoryId, customDefinitions = []) {
  const result2 = [
    ...templateDefinitions(categoryId),
    ...SYSTEM_PRODUCT_FIELDS.map((field) => ({ ...field, categoryId }))
  ];
  const keys = new Set(result2.map((field) => field.key));
  for (const raw of customDefinitions) {
    const field = normalizeCustomDefinition(raw);
    if (field.categoryId !== null && String(field.categoryId) !== String(categoryId)) continue;
    if (keys.has(field.key)) throw new TypeError("Duplicate field definition key: " + field.key);
    keys.add(field.key);
    result2.push(field);
  }
  return result2;
}
__name(allDefinitions, "allDefinitions");
function enabledCurrencyCodes(currencies) {
  return currencies.filter((item) => typeof item === "string" || item && item.enabled !== false && item.isEnabled !== false && item.is_enabled !== false).map((item) => typeof item === "string" ? item : item.code).filter((code) => typeof code === "string" && CURRENCY_CODE.test(code));
}
__name(enabledCurrencyCodes, "enabledCurrencyCodes");
function normalizePrices(input, currencies, primaryCurrency) {
  const raw = isObject(input.prices) ? input.prices : {};
  if (Object.keys(raw).length === 0 && isObject(input.price)) {
    raw[input.price.currency] = input.price.amount;
  }
  const allowed = new Set(currencies);
  const prices = {};
  for (const [currency, rawAmount] of Object.entries(raw)) {
    if (!allowed.has(currency)) throw new TypeError("Price currency is not enabled: " + currency);
    if (rawAmount === null || rawAmount === "") continue;
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 99999999999999e-2) {
      throw new TypeError("Price for " + currency + " must be a non-negative finite amount");
    }
    prices[currency] = amount;
  }
  if (Object.keys(prices).length === 0) throw new TypeError("At least one price in an enabled currency is required");
  const selectedCurrency = prices[primaryCurrency] !== void 0 ? primaryCurrency : Object.keys(prices)[0];
  return {
    prices,
    price: { amount: prices[selectedCurrency], currency: selectedCurrency }
  };
}
__name(normalizePrices, "normalizePrices");
function validateAttributeValue(field, value) {
  if (value === void 0 || value === null || value === "") {
    if (field.required) throw new TypeError("product.attributes." + field.key + " is required");
    return;
  }
  switch (field.type) {
    case "text":
      if (typeof value !== "string" || value.length > 255) throw new TypeError(field.key + " must be text with at most 255 characters");
      break;
    case "textarea":
      if (typeof value !== "string" || value.length > 5e3) throw new TypeError(field.key + " must be text with at most 5000 characters");
      break;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value) || value < -999999999 || value > 999999999) {
        throw new TypeError(field.key + " must be a finite number within the supported range");
      }
      break;
    case "select":
      if (typeof value !== "string" || field.options?.length && !field.options.includes(value)) {
        throw new TypeError(field.key + " is not an allowed option");
      }
      break;
    case "multiselect":
      if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || field.options?.length && !field.options.includes(item))) {
        throw new TypeError(field.key + " must be an array of allowed options");
      }
      break;
    case "boolean":
      if (typeof value !== "boolean") throw new TypeError(field.key + " must be boolean");
      break;
    case "date":
      if (typeof value !== "string" || Number.isNaN(Date.parse(value))) throw new TypeError(field.key + " must be a valid date");
      break;
    default:
      throw new TypeError("Unsupported field type: " + field.type);
  }
}
__name(validateAttributeValue, "validateAttributeValue");
function uniqueSlug(name, products, ignoreId) {
  const base = nexoraSlugify(name);
  const occupied = new Set(products.filter((product) => String(product.id) !== String(ignoreId ?? "")).map((product) => product.slug).filter(Boolean));
  let slug = base;
  let suffix = 2;
  while (occupied.has(slug)) slug = base + "-" + suffix++;
  return slug;
}
__name(uniqueSlug, "uniqueSlug");
function makeId(idFactory, prefix, slug, date) {
  if (typeof idFactory === "function") return String(idFactory());
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  return prefix + "-" + date.getTime().toString(36) + "-" + slug;
}
__name(makeId, "makeId");
function prepareAdminProduct(input, {
  products = [],
  catalogCategories = [],
  currencies = [],
  fieldDefinitions = [],
  primaryCurrency = null,
  photosEnabled = true,
  existingProduct = null,
  clock = /* @__PURE__ */ __name(() => /* @__PURE__ */ new Date(), "clock"),
  idFactory
} = {}) {
  if (!isObject(input)) throw new TypeError("Product input must be an object");
  const name = asText(input.name, "name");
  if (name.length > 120) throw new TypeError("name must contain at most 120 characters");
  const description = input.description == null ? "" : String(input.description);
  if (description.length > 5e3) throw new TypeError("description must contain at most 5000 characters");
  const categoryId = asText(input.categoryId, "categoryId");
  const category = getNexoraPerfumeryTemplate().categories.find((item) => item.id === categoryId);
  if (!category) throw new TypeError("Unsupported Perfumer\xEDa JB catalog category: " + categoryId);
  const catalogCategoryId = input.catalogCategoryId == null || input.catalogCategoryId === "" ? null : String(input.catalogCategoryId);
  if (catalogCategories.length > 0) {
    const catalogCategory = catalogCategories.find((item) => String(item.id) === catalogCategoryId && (active(item) || String(existingProduct?.catalogCategoryId) === catalogCategoryId));
    if (!catalogCategory) throw new TypeError("catalogCategoryId must reference an active catalog category");
  }
  const status = input.status ?? "draft";
  if (!PRODUCT_STATUSES.has(status)) throw new TypeError("status must be draft, published or inactive");
  if (input.isFeatured !== void 0 && typeof input.isFeatured !== "boolean") {
    throw new TypeError("isFeatured must be boolean");
  }
  const attributes = isObject(input.attributes) ? { ...input.attributes } : isObject(input.fields) ? { ...input.fields } : {};
  if (categoryId === "perfumes" && attributes.classification !== "Inspiraci\xF3n") {
    delete attributes.inspiredBy;
    delete attributes.inspiredBrand;
  } else if (categoryId === "perfumes") {
    attributes.inspiredBy = asText(attributes.inspiredBy, "product.attributes.inspiredBy");
    attributes.inspiredBrand = asText(attributes.inspiredBrand, "product.attributes.inspiredBrand");
  }
  if (categoryId === "perfumes" && attributes.classification !== "Original") {
    delete attributes.commercialFamily;
  }
  if (categoryId === "perfumes" && attributes.olfactoryNotes) {
    if (!attributes.topNotes && !attributes.heartNotes && !attributes.baseNotes) {
      attributes.topNotes = attributes.olfactoryNotes;
    }
    delete attributes.olfactoryNotes;
  }
  const definitions = allDefinitions(categoryId, fieldDefinitions);
  const allowedKeys = new Set(definitions.map((field) => field.key));
  for (const key of Object.keys(attributes)) {
    if (!allowedKeys.has(key)) throw new TypeError("Unknown product field: " + key);
  }
  for (const field of definitions) validateAttributeValue(field, attributes[field.key]);
  const engineProduct = validateNexoraPerfumeryProduct({
    id: String(input.id ?? existingProduct?.id ?? "pending-product"),
    name,
    categoryId,
    productType: input.productType,
    status,
    attributes,
    price: input.price,
    images: [],
    tags: Array.isArray(input.tags) ? input.tags : []
  }, { products });
  const currencyCodes = enabledCurrencyCodes(currencies);
  if (currencyCodes.length === 0) throw new TypeError("Enable at least one currency before registering products");
  const priceData = normalizePrices(input, currencyCodes, primaryCurrency);
  const purchaseCostCurrencyCode = String(
    input.purchaseCostCurrencyCode ?? existingProduct?.purchaseCostCurrencyCode ?? priceData.price.currency
  ).toUpperCase();
  if (!currencyCodes.includes(purchaseCostCurrencyCode)) {
    throw new TypeError("Purchase cost currency must be enabled");
  }
  if (purchaseCostCurrencyCode !== priceData.price.currency) {
    throw new TypeError("Purchase cost and catalog sale price must use the same currency");
  }
  const currencyDefinition = currencies.find(
    (item) => (typeof item === "string" ? item : item?.code) === purchaseCostCurrencyCode
  );
  const minorUnit = Number.isInteger(currencyDefinition?.minorUnit) ? currencyDefinition.minorUnit : 2;
  const precision = 10 ** minorUnit;
  const purchaseCost = Number(input.purchaseCost ?? existingProduct?.purchaseCost);
  if (!Number.isFinite(purchaseCost) || purchaseCost <= 0 || purchaseCost > 999999999) {
    throw new TypeError("Purchase cost must be a positive finite amount");
  }
  if (Math.abs(Math.round(purchaseCost * precision) / precision - purchaseCost) > 1e-8) {
    throw new TypeError("Purchase cost has too many decimal places for " + purchaseCostCurrencyCode);
  }
  const stockQuantity = Number(input.stockQuantity ?? existingProduct?.stockQuantity ?? 0);
  if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1e6) {
    throw new TypeError("Stock quantity must be an integer between 0 and 1000000");
  }
  if (input.stockMovementReason != null && typeof input.stockMovementReason !== "string") {
    throw new TypeError("Stock movement reason must be text");
  }
  const stockMovementReason = String(input.stockMovementReason ?? "").trim();
  if (stockMovementReason.length > 180) {
    throw new TypeError("Stock movement reason must contain at most 180 characters");
  }
  const rawImages = Array.isArray(input.images) ? input.images : [];
  if (rawImages.length > 6) throw new TypeError("A product may have at most 6 images");
  if (!photosEnabled && rawImages.length > 0) throw new TypeError("Product images are disabled for this catalog");
  const images = rawImages.map((image) => {
    const path = typeof image === "string" ? image : image?.path;
    if (typeof path !== "string" || !path.trim()) throw new TypeError("Each product image requires a non-empty path");
    return typeof image === "string" ? { path: path.trim() } : { ...image, path: path.trim() };
  });
  const nowValue = clock();
  const now = nowValue instanceof Date ? nowValue : new Date(nowValue);
  if (Number.isNaN(now.getTime())) throw new TypeError("clock must return a valid date");
  const id = String(input.id ?? existingProduct?.id ?? makeId(idFactory, "product", nexoraSlugify(name), now));
  const slug = uniqueSlug(name, products, id);
  const timestamps = {
    createdAt: existingProduct?.createdAt ?? input.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString()
  };
  return {
    ...engineProduct,
    id,
    slug,
    catalogCategoryId,
    description,
    status,
    isFeatured: Boolean(input.isFeatured),
    sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0 ? input.sortOrder : existingProduct?.sortOrder ?? products.length,
    attributes,
    images,
    tags: [...engineProduct.tags],
    price: priceData.price,
    prices: priceData.prices,
    purchaseCost,
    purchaseCostCurrencyCode,
    stockQuantity,
    stockMovementReason,
    ...timestamps
  };
}
__name(prepareAdminProduct, "prepareAdminProduct");
function assertRepository(repository, requiredMethods) {
  if (!repository || typeof repository !== "object") throw new TypeError("A catalog repository adapter is required");
  for (const method of requiredMethods) {
    if (typeof repository[method] !== "function") throw new TypeError("Repository adapter must implement " + method + "()");
  }
}
__name(assertRepository, "assertRepository");
async function loadAdminContext(repository) {
  assertRepository(repository, ["listProducts", "listCategories", "listEnabledCurrencies", "saveProduct"]);
  const [products, catalogCategories, currencies, fieldDefinitions, settings] = await Promise.all([
    repository.listProducts(),
    repository.listCategories(),
    repository.listEnabledCurrencies(),
    typeof repository.listFieldDefinitions === "function" ? repository.listFieldDefinitions() : [],
    typeof repository.getCatalogSettings === "function" ? repository.getCatalogSettings() : {}
  ]);
  return {
    products: Array.isArray(products) ? products : [],
    catalogCategories: Array.isArray(catalogCategories) ? catalogCategories : [],
    currencies: Array.isArray(currencies) ? currencies : [],
    fieldDefinitions: Array.isArray(fieldDefinitions) ? fieldDefinitions : [],
    primaryCurrency: settings?.primaryCurrency ?? null,
    photosEnabled: settings?.photosEnabled !== false
  };
}
__name(loadAdminContext, "loadAdminContext");
async function createAdminProduct({ repository, input, clock, idFactory } = {}) {
  const context = await loadAdminContext(repository);
  const product = prepareAdminProduct(input, { ...context, clock, idFactory });
  return repository.saveProduct(product);
}
__name(createAdminProduct, "createAdminProduct");
async function updateAdminProduct({ repository, productId, input, clock } = {}) {
  assertRepository(repository, ["getProduct", "saveProduct"]);
  const existingProduct = await repository.getProduct(productId);
  if (!existingProduct) throw new TypeError("Product not found: " + productId);
  const context = await loadAdminContext(repository);
  const incomingAttributes = input.attributes || input.fields || {};
  const mergedAttributes = { ...existingProduct.attributes || {}, ...incomingAttributes };
  if (Object.keys(incomingAttributes).some((key) => ["topNotes", "heartNotes", "baseNotes"].includes(key))) {
    delete mergedAttributes.olfactoryNotes;
  }
  const mergedInput = {
    ...existingProduct,
    ...input,
    attributes: mergedAttributes,
    prices: input.prices ?? existingProduct.prices,
    images: input.images ?? existingProduct.images
  };
  const product = prepareAdminProduct(mergedInput, { ...context, existingProduct, clock });
  return repository.saveProduct(product);
}
__name(updateAdminProduct, "updateAdminProduct");
async function deleteAdminProduct({ repository, productId } = {}) {
  assertRepository(repository, ["getProduct", "deleteProduct"]);
  const existingProduct = await repository.getProduct(productId);
  if (!existingProduct) return false;
  return Boolean(await repository.deleteProduct(productId));
}
__name(deleteAdminProduct, "deleteAdminProduct");
function prepareAdminCategory(input, { categories = [], existingCategory = null, idFactory } = {}) {
  if (!isObject(input)) throw new TypeError("Category input must be an object");
  const name = asText(input.name, "name");
  if (name.length > 80) throw new TypeError("Category name must contain at most 80 characters");
  const duplicate = categories.some((category) => String(category.id) !== String(existingCategory?.id ?? "") && String(category.name).trim().toLocaleLowerCase("es") === name.toLocaleLowerCase("es"));
  if (duplicate) throw new TypeError("Category name already exists");
  const slugBase = nexoraSlugify(name);
  const occupied = new Set(categories.filter((category) => String(category.id) !== String(existingCategory?.id ?? "")).map((category) => category.slug));
  let slug = slugBase;
  let suffix = 2;
  while (occupied.has(slug)) slug = slugBase + "-" + suffix++;
  const id = String(existingCategory?.id ?? input.id ?? makeId(idFactory, "category", slug, /* @__PURE__ */ new Date()));
  return {
    id,
    name,
    slug,
    isActive: input.isActive === void 0 ? existingCategory?.isActive ?? true : Boolean(input.isActive),
    sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0 ? input.sortOrder : existingCategory?.sortOrder ?? categories.length
  };
}
__name(prepareAdminCategory, "prepareAdminCategory");
async function createAdminCategory({ repository, input, idFactory } = {}) {
  assertRepository(repository, ["listCategories", "saveCategory"]);
  const categories = await repository.listCategories();
  return repository.saveCategory(prepareAdminCategory(input, { categories, idFactory }));
}
__name(createAdminCategory, "createAdminCategory");
async function updateAdminCategoryStatus({ repository, categoryId, isActive } = {}) {
  assertRepository(repository, ["getCategory", "saveCategory"]);
  if (typeof isActive !== "boolean") throw new TypeError("isActive must be boolean");
  const category = await repository.getCategory(categoryId);
  if (!category) throw new TypeError("Category not found: " + categoryId);
  return repository.saveCategory({ ...category, isActive });
}
__name(updateAdminCategoryStatus, "updateAdminCategoryStatus");

// src/engines/site-engine.mjs
var ACTIVE_STATUSES = /* @__PURE__ */ new Set(["active", "published"]);
var isObject2 = /* @__PURE__ */ __name((value) => value !== null && typeof value === "object" && !Array.isArray(value), "isObject");
var isActiveCategory = /* @__PURE__ */ __name((category) => category?.isActive !== false && category?.is_active !== false && category?.active !== false, "isActiveCategory");
function normalizeText5(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
}
__name(normalizeText5, "normalizeText");
function slugify(value) {
  return normalizeText5(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}
__name(slugify, "slugify");
function publicCommercialSegment(product) {
  const attributes = product?.attributes || {};
  const classification = String(attributes.classification ?? "").trim();
  const commercialFamily = String(attributes.commercialFamily ?? "").trim();
  const normalizedClassification = normalizeText5(classification);
  if (normalizedClassification === "inspiracion") {
    return { id: "classification:inspiracion", label: "Inspiraciones" };
  }
  if (commercialFamily) {
    return { id: "family:" + slugify(commercialFamily), label: commercialFamily };
  }
  if (!classification) return null;
  const label = normalizedClassification === "original" ? "Originales" : normalizedClassification === "generico" ? "Gen\xE9ricos" : classification;
  return { id: "classification:" + slugify(classification), label };
}
__name(publicCommercialSegment, "publicCommercialSegment");
function categoryDefinition(categoryId, locale) {
  return getNexoraPerfumeryTemplate(locale).categories.find((item) => item.id === categoryId) ?? null;
}
__name(categoryDefinition, "categoryDefinition");
function findCatalogCategory(product, categories) {
  if (product.catalogCategoryId != null) {
    return categories.find((category) => String(category.id) === String(product.catalogCategoryId) && isActiveCategory(category)) ?? null;
  }
  return null;
}
__name(findCatalogCategory, "findCatalogCategory");
function publicAttributes(product, fieldDefinitions, templateProduct) {
  const attributes = { ...templateProduct.attributes || {} };
  const customDefinitions = fieldDefinitions.filter((definition) => {
    const key = definition.key ?? definition.fieldKey ?? definition.field_key;
    const categoryId = definition.categoryId ?? definition.category_id;
    const isPublic = definition.showPublic ?? definition.isPublic ?? definition.is_public;
    return typeof key === "string" && (categoryId == null || String(categoryId) === String(product.categoryId)) && isPublic !== false && !Object.prototype.hasOwnProperty.call(attributes, key);
  });
  for (const definition of customDefinitions) {
    const key = definition.key ?? definition.fieldKey ?? definition.field_key;
    if (Object.prototype.hasOwnProperty.call(product.attributes || {}, key)) attributes[key] = product.attributes[key];
  }
  return attributes;
}
__name(publicAttributes, "publicAttributes");
function searchableKeys(categoryId, fieldDefinitions, locale) {
  const category = categoryDefinition(categoryId, locale);
  const base = category ? category.groups.flatMap((group) => group.fields).filter((field) => field.showPublic && field.searchable).map((field) => field.key) : [];
  for (const definition of fieldDefinitions) {
    const key = definition.key ?? definition.fieldKey ?? definition.field_key;
    const categoryKey = definition.categoryId ?? definition.category_id;
    const searchable = definition.searchable ?? definition.isSearchable ?? definition.is_searchable;
    const isPublic = definition.showPublic ?? definition.isPublic ?? definition.is_public;
    if (typeof key === "string" && searchable === true && isPublic !== false && (categoryKey == null || String(categoryKey) === String(categoryId))) base.push(key);
  }
  return [...new Set(base)];
}
__name(searchableKeys, "searchableKeys");
function priceList(product) {
  const raw = product.prices;
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && typeof item.currency === "string" && Number.isFinite(Number(item.amount))).map((item) => ({ currency: item.currency, amount: Number(item.amount) }));
  }
  if (isObject2(raw)) {
    return Object.entries(raw).filter(([currency, amount]) => /^[A-Z]{3}$/u.test(currency) && amount !== null && amount !== "" && Number.isFinite(Number(amount))).map(([currency, amount]) => ({ currency, amount: Number(amount) }));
  }
  if (product.price && typeof product.price.currency === "string" && Number.isFinite(Number(product.price.amount))) {
    return [{ currency: product.price.currency, amount: Number(product.price.amount) }];
  }
  return [];
}
__name(priceList, "priceList");
function publicProduct(product, {
  categories = [],
  fieldDefinitions = [],
  photosEnabled = true,
  locale = "es"
} = {}) {
  if (!product || !ACTIVE_STATUSES.has(product.status ?? "active")) return null;
  const templateProduct = projectNexoraPublicProduct(product, locale);
  if (!templateProduct) return null;
  const catalogCategory = findCatalogCategory(product, categories);
  if (product.catalogCategoryId != null && !catalogCategory) return null;
  const templateCategory = categoryDefinition(product.categoryId, locale);
  const images = photosEnabled ? templateProduct.images || [] : [];
  const publicProduct2 = {
    id: product.id,
    slug: product.slug || slugify(product.name),
    name: templateProduct.name,
    description: templateProduct.description,
    categoryId: product.catalogCategoryId ?? product.categoryId,
    categoryName: catalogCategory?.name ?? templateCategory?.name ?? "",
    categorySlug: catalogCategory?.slug ?? slugify(catalogCategory?.name ?? templateCategory?.name ?? ""),
    productType: templateProduct.productType,
    price: templateProduct.price ?? null,
    prices: priceList(product),
    attributes: publicAttributes(product, fieldDefinitions, templateProduct),
    images,
    tags: templateProduct.tags,
    isFeatured: Boolean(product.isFeatured ?? product.is_featured),
    sortOrder: Number.isInteger(product.sortOrder ?? product.sort_order) ? product.sortOrder ?? product.sort_order : 0,
    status: "published"
  };
  return {
    ...publicProduct2,
    ...projectCatalogPublication(
      {
        ...publicProduct2,
        // Availability is a private system field: use it to calculate the
        // public badge without adding it to the customer-facing attributes.
        attributes: {
          ...publicProduct2.attributes,
          availability: product.attributes?.availability ?? product.availability
        },
        stockQuantity: product.stockQuantity ?? product.stock_quantity
      },
      { category: catalogCategory ?? templateCategory }
    )
  };
}
__name(publicProduct, "publicProduct");
function visibleContacts(contacts = []) {
  return contacts.filter((contact) => contact && (contact.showPublic ?? contact.show_public) !== false).map((contact) => {
    const phone = String(contact.phone ?? "").replace(/\D/gu, "");
    if (phone.length < 8 || phone.length > 15) return null;
    return {
      id: contact.id ?? null,
      phone,
      isPrimary: Boolean(contact.isPrimary ?? contact.is_primary),
      label: contact.label ?? (contact.isPrimary || contact.is_primary ? "Contacto principal" : "WhatsApp")
    };
  }).filter(Boolean).sort((a2, b2) => Number(b2.isPrimary) - Number(a2.isPrimary));
}
__name(visibleContacts, "visibleContacts");
function buildWhatsAppUrl(phone, message = "") {
  const digits = String(phone ?? "").replace(/\D/gu, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return "https://wa.me/" + digits + (message ? "?text=" + encodeURIComponent(String(message)) : "");
}
__name(buildWhatsAppUrl, "buildWhatsAppUrl");
function buildPublicCatalog({
  products = [],
  categories = [],
  contacts = [],
  fieldDefinitions = [],
  filters = {},
  photosEnabled = true,
  locale = "es",
  pageSize = 12
} = {}) {
  if (!Array.isArray(products) || !Array.isArray(categories) || !Array.isArray(contacts)) {
    throw new TypeError("products, categories and contacts must be arrays");
  }
  const query = String(filters.q ?? filters.search ?? "").trim();
  if (query.length > 100) throw new TypeError("Search query must contain at most 100 characters");
  const categoryFilter = String(filters.category ?? "").trim();
  const segmentFilter = String(filters.segment ?? "").trim();
  if (segmentFilter.length > 100) throw new TypeError("Segment filter must contain at most 100 characters");
  const pageSizeValue = Math.max(1, Math.min(48, Number.isInteger(pageSize) ? pageSize : 12));
  const requestedPage = Number.isInteger(Number(filters.page)) && Number(filters.page) > 0 ? Number(filters.page) : 1;
  const normalizedQuery = normalizeText5(query);
  const projected = products.map((product) => publicProduct(product, { categories, fieldDefinitions, photosEnabled, locale })).filter(Boolean);
  const availableCategories = categories.filter(isActiveCategory).filter((category) => projected.some((product) => String(product.categoryId) === String(category.id))).map((category) => ({
    id: String(category.id),
    name: String(category.name ?? ""),
    slug: category.slug || slugify(category.name),
    sortOrder: Number.isInteger(category.sortOrder ?? category.sort_order) ? category.sortOrder ?? category.sort_order : 0
  })).sort((a2, b2) => a2.sortOrder - b2.sortOrder || a2.name.localeCompare(b2.name, "es"));
  const categoryLookup = availableCategories.find((category) => category.slug === categoryFilter || category.id === categoryFilter);
  const categoryProducts = categoryFilter ? categoryLookup ? projected.filter((product) => String(product.categoryId) === categoryLookup.id) : [] : projected;
  const segmentCounts = /* @__PURE__ */ new Map();
  for (const product of categoryProducts) {
    const segment = publicCommercialSegment(product);
    if (!segment) continue;
    const existing = segmentCounts.get(segment.id);
    if (existing) existing.count += 1;
    else segmentCounts.set(segment.id, { ...segment, count: 1 });
  }
  const availableSegments = [...segmentCounts.values()].sort((a2, b2) => a2.label.localeCompare(b2.label, "es", { sensitivity: "base" }));
  const segmentLookup = availableSegments.find((segment) => segment.id === segmentFilter);
  const selectedSegment = segmentLookup?.id ?? "";
  const searchable = categoryProducts.filter((product) => {
    if (selectedSegment && publicCommercialSegment(product)?.id !== selectedSegment) return false;
    if (!normalizedQuery) return true;
    const sourceProduct = products.find((item) => String(item.id) === String(product.id));
    const keys = searchableKeys(sourceProduct?.categoryId, fieldDefinitions, locale);
    const values = [product.name, product.description, ...keys.map((key) => product.attributes[key])];
    return values.some((value) => {
      if (Array.isArray(value)) return value.some((item) => normalizeText5(item).includes(normalizedQuery));
      return typeof value === "string" && normalizeText5(value).includes(normalizedQuery);
    });
  });
  searchable.sort((a2, b2) => Number(b2.isFeatured) - Number(a2.isFeatured) || a2.sortOrder - b2.sortOrder || a2.name.localeCompare(b2.name, "es"));
  const total = searchable.length;
  const pages = Math.max(1, Math.ceil(total / pageSizeValue));
  const page = Math.min(requestedPage, pages);
  const start = (page - 1) * pageSizeValue;
  return {
    products: searchable.slice(start, start + pageSizeValue),
    total,
    page,
    pageSize: pageSizeValue,
    pages,
    categories: availableCategories,
    segments: availableSegments,
    collections: buildCatalogCollectionIndex({ categories: availableCategories, segments: availableSegments, products: projected }),
    search: query,
    selectedCategory: categoryLookup?.slug ?? "",
    selectedSegment,
    contacts: visibleContacts(contacts),
    photosEnabled: Boolean(photosEnabled)
  };
}
__name(buildPublicCatalog, "buildPublicCatalog");
function getPublicProductDetail({
  products = [],
  categories = [],
  contacts = [],
  fieldDefinitions = [],
  slug,
  photosEnabled = true,
  locale = "es"
} = {}) {
  if (typeof slug !== "string" || !slug.trim()) return null;
  const product = products.find((item) => item && (item.slug === slug || String(item.id) === slug) && ACTIVE_STATUSES.has(item.status ?? "active"));
  if (!product) return null;
  const projected = publicProduct(product, { categories, fieldDefinitions, photosEnabled, locale });
  if (!projected) return null;
  return {
    ...projected,
    contacts: visibleContacts(contacts).map((contact) => ({
      ...contact,
      url: buildWhatsAppUrl(contact.phone, "Hola, me interesa " + projected.name + ". \xBFMe pueden brindar m\xE1s informaci\xF3n?")
    }))
  };
}
__name(getPublicProductDetail, "getPublicProductDetail");

// src/application/catalog-application.mjs
var PurchaseStateConflictError = class extends Error {
  static {
    __name(this, "PurchaseStateConflictError");
  }
  constructor(message = "La compra ya fue recibida o ya no est\xE1 reservada; no se modific\xF3 el inventario.") {
    super(message);
    this.name = "PurchaseStateConflictError";
  }
};
var PurchasePaymentConflictError = class extends Error {
  static {
    __name(this, "PurchasePaymentConflictError");
  }
  constructor(message = "El saldo de la compra cambi\xF3 mientras se registraba el abono. Actualiz\xE1 el historial antes de volver a intentar.") {
    super(message);
    this.name = "PurchasePaymentConflictError";
  }
};
function assertRepository2(repository) {
  const required = [
    "listProducts",
    "listCategories",
    "listEnabledCurrencies",
    "listFieldDefinitions",
    "getCatalogSettings",
    "listBusinessContacts"
  ];
  if (!repository) throw new TypeError("Catalog repository is required");
  for (const method of required) {
    if (typeof repository[method] !== "function") {
      throw new TypeError("Catalog repository must implement " + method + "()");
    }
  }
}
__name(assertRepository2, "assertRepository");
function resolveCurrencyExchangeRate(fromCurrency, toCurrency, usdToNioRate) {
  const from = String(fromCurrency ?? "").trim().toUpperCase();
  const to2 = String(toCurrency ?? "").trim().toUpperCase();
  if (from === to2) return 1;
  const rate = Number(usdToNioRate);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (from === "USD" && to2 === "NIO") return rate;
  if (from === "NIO" && to2 === "USD") return Number((1 / rate).toFixed(10));
  return null;
}
__name(resolveCurrencyExchangeRate, "resolveCurrencyExchangeRate");
function normalizeCashRegisterAmounts(rawAmounts, currencies, label) {
  if (!rawAmounts || typeof rawAmounts !== "object" || Array.isArray(rawAmounts)) {
    throw new TypeError("Ingres\xE1 los importes de apertura o arqueo por moneda");
  }
  const supported = new Map(currencies.map((currency) => [String(currency.code).toUpperCase(), currency]));
  for (const code of Object.keys(rawAmounts)) {
    if (!supported.has(String(code).toUpperCase())) {
      throw new TypeError("La moneda " + code + " no est\xE1 habilitada para caja");
    }
  }
  if (!supported.size) throw new TypeError("No hay monedas habilitadas para abrir caja");
  return [...supported.values()].map((currency) => {
    const code = String(currency.code).toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(rawAmounts, code)) {
      throw new TypeError("Falta el importe de " + code + " en " + label);
    }
    const amount = Number(rawAmounts[code]);
    const minorUnit = Number.isInteger(currency.minorUnit) ? currency.minorUnit : 2;
    const precision = 10 ** minorUnit;
    if (!Number.isFinite(amount) || amount < 0 || amount > 999999999 || Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
      throw new TypeError("El importe de " + code + " debe ser cero o mayor y respetar sus decimales");
    }
    return { currency: code, amountMinor: Math.round(amount * precision) };
  });
}
__name(normalizeCashRegisterAmounts, "normalizeCashRegisterAmounts");
function convertCurrencyMinor(amountMinor, fromCurrency, toCurrency, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || !Number.isFinite(rate) || rate <= 0) {
    throw new TypeError("El importe o la tasa de conversi\xF3n no son v\xE1lidos");
  }
  const fromScale = 10 ** (Number.isInteger(fromCurrency?.minorUnit) ? fromCurrency.minorUnit : 2);
  const toScale = 10 ** (Number.isInteger(toCurrency?.minorUnit) ? toCurrency.minorUnit : 2);
  const converted = Math.round(amountMinor / fromScale * rate * toScale + Number.EPSILON);
  if (!Number.isSafeInteger(converted) || converted < 0) {
    throw new TypeError("El importe convertido supera el l\xEDmite permitido");
  }
  return converted;
}
__name(convertCurrencyMinor, "convertCurrencyMinor");
function createCatalogApplication({ repository, clock, idFactory } = {}) {
  assertRepository2(repository);
  return Object.freeze({
    async listAdminProducts() {
      return repository.listProducts();
    },
    async createProduct(input) {
      return createAdminProduct({ repository, input, clock, idFactory });
    },
    async updateProduct(productId, input) {
      return updateAdminProduct({ repository, productId, input, clock });
    },
    async deleteProduct(productId) {
      return deleteAdminProduct({ repository, productId });
    },
    async listCustomers() {
      if (typeof repository.listCustomers !== "function") throw new Error("Customer directory is not available in this repository");
      return repository.listCustomers();
    },
    async saveCustomer(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Customer input must be an object");
      if (typeof repository.listCustomers !== "function" || typeof repository.saveCustomer !== "function") {
        throw new Error("Customer persistence is not available in this repository");
      }
      const records = await repository.listCustomers();
      const id = String(input.id ?? "").trim();
      const existing = id ? records.find((customer2) => String(customer2.id) === id) : null;
      if (id && !existing) throw new TypeError("El cliente que intent\xE1s editar ya no existe");
      const fullName = String(input.fullName ?? "").trim().replace(/\s+/gu, " ");
      if (fullName.length < 2 || fullName.length > 120) throw new TypeError("El nombre debe contener entre 2 y 120 caracteres");
      const rawPhone = String(input.phone ?? "").trim();
      const phoneDigits = rawPhone.replace(/\D/gu, "");
      if (rawPhone && (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^\+?[0-9\s().-]+$/u.test(rawPhone))) {
        throw new TypeError("El tel\xE9fono debe contener entre 8 y 15 d\xEDgitos");
      }
      const phone = rawPhone ? (rawPhone.startsWith("+") ? "+" : "") + phoneDigits : "";
      const email = String(input.email ?? "").trim().toLowerCase();
      if (email.length > 160 || email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
        throw new TypeError("El correo electr\xF3nico no es v\xE1lido");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      if (input.isActive !== void 0 && typeof input.isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      const customer = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        fullName,
        phone,
        email,
        notes,
        isActive: input.isActive === void 0 ? existing?.isActive ?? true : input.isActive
      };
      return repository.saveCustomer(customer);
    },
    async setCustomerActive(customerId, isActive) {
      if (typeof isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      if (typeof repository.setCustomerActive !== "function" || typeof repository.listCustomers !== "function") {
        throw new Error("Customer status management is not available in this repository");
      }
      const customer = (await repository.listCustomers()).find((item) => String(item.id) === String(customerId));
      if (!customer) return null;
      return repository.setCustomerActive(customerId, isActive);
    },
    async listSales() {
      return repository.listSales();
    },
    async listStockMovements({ limit = 50 } = {}) {
      if (typeof repository.listStockMovements !== "function") {
        throw new Error("Stock movement history is not available in this repository");
      }
      return repository.listStockMovements({ limit });
    },
    async getCashRegisterState() {
      if (typeof repository.getCashRegisterState !== "function") {
        throw new Error("Cash register persistence is not available in this repository");
      }
      return repository.getCashRegisterState();
    },
    async openCashRegisterSession(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de apertura de caja no son v\xE1lidos");
      }
      if (typeof repository.openCashRegisterSession !== "function") {
        throw new Error("Cash register opening is not available in this repository");
      }
      const currencies = await repository.listEnabledCurrencies();
      const openingBalances = normalizeCashRegisterAmounts(input.openingBalances, currencies, "la apertura");
      const note = String(input.note ?? "").trim();
      if (note.length > 500) throw new TypeError("La nota de apertura admite hasta 500 caracteres");
      const created = await repository.openCashRegisterSession({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        openingBalances,
        note
      });
      if (!created) throw new TypeError("Ya existe una caja abierta. Cerr\xE1 la sesi\xF3n actual antes de abrir otra.");
      return created;
    },
    async closeCashRegisterSession(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de cierre de caja no son v\xE1lidos");
      }
      if (typeof repository.getCashRegisterState !== "function" || typeof repository.closeCashRegisterSession !== "function") {
        throw new Error("Cash register closing is not available in this repository");
      }
      const state = await repository.getCashRegisterState();
      const session = state?.session;
      if (!session || session.status !== "open") {
        throw new TypeError("No hay una sesi\xF3n de caja abierta para cerrar");
      }
      const currencies = (session.balances ?? []).map((balance) => ({
        code: balance.currency,
        minorUnit: balance.minorUnit
      }));
      const closingBalances = normalizeCashRegisterAmounts(input.closingBalances, currencies, "el arqueo");
      const note = String(input.note ?? "").trim();
      if (note.length > 500) throw new TypeError("La nota de cierre admite hasta 500 caracteres");
      const closed = await repository.closeCashRegisterSession({
        id: session.id,
        closingBalances,
        note
      });
      if (!closed) throw new TypeError("La sesi\xF3n de caja ya fue cerrada o dej\xF3 de estar disponible");
      return closed;
    },
    async recordCashRegisterMovement(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("El movimiento de caja no es v\xE1lido");
      }
      if (typeof repository.getCashRegisterState !== "function" || typeof repository.createCashRegisterMovement !== "function") {
        throw new Error("Manual cash movements are not available in this repository");
      }
      const state = await repository.getCashRegisterState();
      const session = state?.session;
      if (!session || session.status !== "open") {
        throw new TypeError("Abr\xED una sesi\xF3n de caja antes de registrar entradas o retiros");
      }
      const direction = String(input.direction ?? "").trim().toLowerCase();
      if (!["inflow", "outflow"].includes(direction)) {
        throw new TypeError("Seleccion\xE1 si el efectivo entra o sale de caja");
      }
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const currencyRow = (session.balances ?? []).find((item) => item.currency === currency);
      if (!currencyRow) throw new TypeError("Seleccion\xE1 una moneda incluida en la caja abierta");
      const amount = Number(input.amount);
      const precision = 10 ** (Number.isInteger(currencyRow.minorUnit) ? currencyRow.minorUnit : 2);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 || Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El importe del movimiento debe ser mayor que cero y v\xE1lido para " + currency);
      }
      const reason = String(input.reason ?? "").trim().replace(/\s+/gu, " ");
      if (reason.length < 2 || reason.length > 160) {
        throw new TypeError("El motivo debe contener entre 2 y 160 caracteres");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota del movimiento admite hasta 500 caracteres");
      const created = await repository.createCashRegisterMovement({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        direction,
        currency,
        amountMinor: Math.round(amount * precision),
        reason,
        notes
      });
      if (!created) throw new TypeError("La caja ya est\xE1 cerrada. Actualiz\xE1 el estado antes de continuar.");
      return created;
    },
    async getSalesSummary({ from = null, to: to2 = null } = {}) {
      return repository.getSalesSummary({ from, to: to2 });
    },
    async getFinancialReconciliation({ from = null, to: to2 = null } = {}) {
      if (typeof repository.getFinancialReconciliation !== "function") {
        throw new Error("Financial reconciliation is not available in this repository");
      }
      const validDate = /* @__PURE__ */ __name((value) => {
        if (value === null || value === void 0) return true;
        const dateValue = String(value);
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(dateValue)) return false;
        const parsed = /* @__PURE__ */ new Date(dateValue + "T12:00:00Z");
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateValue;
      }, "validDate");
      if (!validDate(from) || !validDate(to2) || from && to2 && from > to2) {
        throw new TypeError("El rango de fechas de conciliaci\xF3n no es v\xE1lido");
      }
      return repository.getFinancialReconciliation({ from, to: to2 });
    },
    async listOperatingExpenses({ from = null, to: to2 = null, limit = 100 } = {}) {
      if (typeof repository.listOperatingExpenses !== "function") throw new Error("Operating expense ledger is not available in this repository");
      const validDate = /* @__PURE__ */ __name((value) => {
        if (value === null || value === void 0) return true;
        const dateValue = String(value);
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(dateValue)) return false;
        const parsed = /* @__PURE__ */ new Date(dateValue + "T12:00:00Z");
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateValue;
      }, "validDate");
      if (!validDate(from) || !validDate(to2) || from && to2 && from > to2) throw new TypeError("El rango de fechas de los gastos no es v\xE1lido");
      const safeLimit = Number(limit);
      if (!Number.isSafeInteger(safeLimit) || safeLimit < 1 || safeLimit > 300) throw new TypeError("El l\xEDmite debe estar entre 1 y 300 gastos");
      return repository.listOperatingExpenses({ from, to: to2, limit: safeLimit });
    },
    async createOperatingExpense(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("El gasto debe ser un objeto v\xE1lido");
      if (typeof repository.createOperatingExpense !== "function") throw new Error("Operating expense persistence is not available in this repository");
      const description = String(input.description ?? "").trim().replace(/\s+/gu, " ");
      if (description.length < 2 || description.length > 160) throw new TypeError("La descripci\xF3n debe contener entre 2 y 160 caracteres");
      const category = String(input.category ?? "").trim().toLowerCase();
      const allowedCategories = ["delivery", "marketing", "rent", "utilities", "supplies", "packaging", "fees", "transport", "taxes", "other"];
      if (!allowedCategories.includes(category)) throw new TypeError("Seleccion\xE1 una categor\xEDa de gasto v\xE1lida");
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const currencyDefinition = (await repository.listEnabledCurrencies()).find((item) => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccion\xE1 una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 || Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El monto debe ser mayor que cero y v\xE1lido para " + currency);
      }
      const expenseDate = String(input.expenseDate ?? "").trim();
      const parsedExpenseDate = /* @__PURE__ */ new Date(expenseDate + "T12:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(expenseDate) || !Number.isFinite(parsedExpenseDate.getTime()) || parsedExpenseDate.toISOString().slice(0, 10) !== expenseDate) {
        throw new TypeError("La fecha del gasto no es v\xE1lida");
      }
      const paymentMethod = String(input.paymentMethod ?? "other").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) {
        throw new TypeError("Seleccion\xE1 un m\xE9todo de pago v\xE1lido");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function" ? await repository.getCurrencySettings() : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = (await repository.listEnabledCurrencies()).find((item) => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) {
        throw new TypeError("Configur\xE1 una moneda base contable habilitada (NIO o USD)");
      }
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) {
        throw new TypeError("Configur\xE1 la tasa vigente 1 USD = C$\u2026 antes de registrar gastos en una moneda distinta a la base contable");
      }
      const amountMinor = Math.round(amount * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      return repository.createOperatingExpense({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        description,
        category,
        currency,
        amountMinor,
        expenseDate,
        notes,
        paymentMethod,
        baseCurrency,
        baseAmountMinor,
        exchangeRateToBase
      });
    },
    async deleteOperatingExpense(expenseId) {
      const id = String(expenseId ?? "").trim();
      if (!id || id.length > 128) throw new TypeError("El identificador del gasto no es v\xE1lido");
      if (typeof repository.deleteOperatingExpense !== "function") throw new Error("Operating expense deletion is not available in this repository");
      return repository.deleteOperatingExpense(id);
    },
    async createSale(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sale input must be an object");
      const productId = String(input.productId ?? "").trim();
      const product = (await repository.listProducts()).find((item) => String(item.id) === productId);
      if (!product) throw new TypeError("Seleccion\xE1 un producto v\xE1lido del inventario");
      const quantity = Number(input.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e5) throw new TypeError("La cantidad debe ser un entero mayor que cero");
      const currency = String(input.currency ?? "").toUpperCase();
      const currencies = await repository.listEnabledCurrencies();
      const currencyDefinition = currencies.find((item) => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccion\xE1 una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = /* @__PURE__ */ __name((value, field) => {
        const n = Number(value);
        if (value === void 0 || value === null || value === "" || !Number.isFinite(n) || n < 0 || n > 999999999 || Math.abs(Math.round(n * precision) / precision - n) > 1e-8) throw new TypeError(field + " no es v\xE1lido para " + currency);
        return Math.round(n * precision);
      }, "amount");
      const soldAt = String(input.soldAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || (/* @__PURE__ */ new Date(soldAt + "T12:00:00Z")).toISOString().slice(0, 10) !== soldAt) throw new TypeError("La fecha de venta no es v\xE1lida");
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const saleCurrency = product.purchaseCostCurrencyCode ?? product.price?.currency;
      if (currency !== saleCurrency) {
        throw new TypeError("La venta y el costo de compra deben usar la misma moneda registrada en el producto");
      }
      const catalogPrice = product.prices?.[currency] ?? (product.price?.currency === currency ? product.price?.amount : void 0);
      const unitSalePrice = input.unitSalePrice === void 0 || input.unitSalePrice === "" ? catalogPrice : input.unitSalePrice;
      const unitCost = product.purchaseCost;
      const availableStock = Number(product.stockQuantity ?? 0);
      const isOnOrder = product.attributes?.availability === "on_order";
      const stockDeducted = availableStock >= quantity;
      if (!stockDeducted && !isOnOrder) {
        throw new TypeError("Existencias insuficientes. Actualiz\xE1 el stock o marc\xE1 el producto como bajo pedido");
      }
      const sale = {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        productId,
        productName: product.name,
        quantity,
        currency,
        unitSaleMinor: amount(unitSalePrice, "Precio de venta"),
        unitCostMinor: amount(unitCost, "Costo de compra"),
        extraExpenseMinor: amount(input.extraExpense ?? 0, "Gasto adicional"),
        stockDeducted,
        soldAt,
        notes
      };
      return repository.saveSale(sale);
    },
    async createSaleOrder(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sale order input must be an object");
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) {
        throw new TypeError("El carrito debe contener entre 1 y 30 productos");
      }
      const paymentType = String(input.paymentType ?? "cash").trim().toLowerCase();
      if (!["cash", "credit"].includes(paymentType)) throw new TypeError("El tipo de venta no es v\xE1lido");
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find((item) => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccion\xE1 una moneda habilitada");
      const savedCurrencySettings = typeof repository.getCurrencySettings === "function" ? await repository.getCurrencySettings() : { baseCurrency: currency, usdToNioRate: null };
      const baseCurrency = String(savedCurrencySettings?.baseCurrency ?? currency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find((item) => item.code === baseCurrency);
      if (!baseCurrencyDefinition) throw new TypeError("La moneda base contable ya no est\xE1 habilitada");
      const usdToNioRate = savedCurrencySettings?.usdToNioRate;
      const baseExchangeRate = resolveCurrencyExchangeRate(currency, baseCurrency, usdToNioRate);
      if (baseExchangeRate === null) {
        throw new TypeError("Configur\xE1 la tasa vigente 1 USD = C$\u2026 en Ajustes antes de registrar ventas en otra moneda");
      }
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = /* @__PURE__ */ __name((value, field, { optional = false } = {}) => {
        if (optional && (value === void 0 || value === null || value === "")) return 0;
        const numeric = Number(value);
        if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999 || Math.abs(Math.round(numeric * precision) / precision - numeric) > 1e-8) {
          throw new TypeError(field + " no es v\xE1lido para " + currency);
        }
        return Math.round(numeric * precision);
      }, "amount");
      const soldAt = String(input.soldAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || (/* @__PURE__ */ new Date(soldAt + "T12:00:00Z")).toISOString().slice(0, 10) !== soldAt) {
        throw new TypeError("La fecha de venta no es v\xE1lida");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const isHistorical = input.isHistorical === true;
      if (input.isHistorical !== void 0 && typeof input.isHistorical !== "boolean") {
        throw new TypeError("El tipo de registro hist\xF3rico no es v\xE1lido");
      }
      if (isHistorical) {
        const clockValue = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
        const today = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString().slice(0, 10);
        if (soldAt > today) throw new TypeError("Una venta hist\xF3rica no puede tener una fecha futura");
      }
      const products = await repository.listProducts();
      const customers = typeof repository.listCustomers === "function" ? await repository.listCustomers() : [];
      const seenProducts = /* @__PURE__ */ new Set();
      const items = input.items.map((raw) => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("Un producto del carrito no es v\xE1lido");
        const quantity = Number(raw.quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e5) {
          throw new TypeError("La cantidad de cada producto debe ser un entero mayor que cero");
        }
        if (isHistorical) {
          const productName = String(raw.productName ?? raw.name ?? "").trim().replace(/\s+/gu, " ");
          if (productName.length < 2 || productName.length > 120) {
            throw new TypeError("El nombre del perfume hist\xF3rico debe contener entre 2 y 120 caracteres");
          }
          const dedupeKey = productName.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es-NI");
          if (seenProducts.has(dedupeKey)) throw new TypeError("Cada perfume hist\xF3rico debe aparecer una sola vez en el detalle");
          seenProducts.add(dedupeKey);
          const unitSaleMinor2 = amount(raw.unitSalePrice, "Precio de venta");
          const unitCostMinor2 = amount(raw.unitCost, "Costo de compra");
          const baseUnitCostMinor2 = convertCurrencyMinor(unitCostMinor2, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
          return {
            id: "",
            productId: null,
            productName,
            categoryId: "",
            quantity,
            currency,
            unitSaleMinor: unitSaleMinor2,
            unitCostMinor: unitCostMinor2,
            baseCostCurrencyCode: baseCurrency,
            baseUnitCostMinor: baseUnitCostMinor2,
            stockDeducted: false
          };
        }
        const productId = String(raw.productId ?? "").trim();
        if (!productId || seenProducts.has(productId)) throw new TypeError("Cada producto debe aparecer una sola vez en el carrito");
        seenProducts.add(productId);
        const product = products.find((item) => String(item.id) === productId);
        if (!product) throw new TypeError("Uno de los productos del carrito ya no existe");
        const productCostCurrency = String(product.purchaseCostCurrencyCode ?? product.price?.currency ?? "").trim().toUpperCase();
        const productCostCurrencyDefinition = enabledCurrencies.find((item) => item.code === productCostCurrency);
        if (!productCostCurrencyDefinition) throw new TypeError("La moneda del costo de inventario no est\xE1 habilitada");
        const catalogPrice = product.prices?.[currency] ?? (product.price?.currency === currency ? product.price?.amount : void 0);
        const unitSaleMinor = amount(raw.unitSalePrice === void 0 || raw.unitSalePrice === "" ? catalogPrice : raw.unitSalePrice, "Precio de venta");
        const rawPurchaseCost = Number(product.purchaseCost);
        const purchaseCostPrecision = 10 ** (Number.isInteger(productCostCurrencyDefinition.minorUnit) ? productCostCurrencyDefinition.minorUnit : 2);
        if (!Number.isFinite(rawPurchaseCost) || rawPurchaseCost < 0 || rawPurchaseCost > 999999999 || Math.abs(Math.round(rawPurchaseCost * purchaseCostPrecision) / purchaseCostPrecision - rawPurchaseCost) > 1e-8) {
          throw new TypeError("El costo de inventario no es v\xE1lido para " + productCostCurrency);
        }
        const purchaseCostMinor = Math.round(rawPurchaseCost * purchaseCostPrecision);
        const costRateToSale = resolveCurrencyExchangeRate(productCostCurrency, currency, usdToNioRate);
        if (costRateToSale === null) throw new TypeError("Configur\xE1 la tasa para convertir el costo de " + productCostCurrency + " a " + currency);
        const unitCostMinor = convertCurrencyMinor(purchaseCostMinor, productCostCurrencyDefinition, currencyDefinition, costRateToSale);
        const costRateToBase = resolveCurrencyExchangeRate(productCostCurrency, baseCurrency, usdToNioRate);
        if (costRateToBase === null) throw new TypeError("Configur\xE1 la tasa para convertir el costo de " + productCostCurrency + " a " + baseCurrency);
        const baseUnitCostMinor = convertCurrencyMinor(purchaseCostMinor, productCostCurrencyDefinition, baseCurrencyDefinition, costRateToBase);
        const stockQuantity = Number(product.stockQuantity ?? 0);
        const isOnOrder = product.attributes?.availability === "on_order";
        const stockDeducted = stockQuantity >= quantity;
        if (!stockDeducted && !isOnOrder) {
          throw new TypeError("Existencias insuficientes para " + product.name + ". Actualiz\xE1 el inventario o marc\xE1 el producto como bajo pedido");
        }
        return {
          id: "",
          productId,
          productName: String(product.name),
          categoryId: String(product.categoryId ?? ""),
          quantity,
          currency,
          unitSaleMinor,
          unitCostMinor,
          baseCostCurrencyCode: baseCurrency,
          baseUnitCostMinor,
          stockDeducted
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + item.unitSaleMinor * item.quantity, 0);
      if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor > 999999999999999) throw new TypeError("El subtotal supera el l\xEDmite permitido");
      const perfumeSubtotalMinor = isHistorical ? 0 : items.filter((item) => item.categoryId === "perfumes").reduce((sum, item) => sum + item.unitSaleMinor * item.quantity, 0);
      const perfumeUnits = isHistorical ? 0 : items.filter((item) => item.categoryId === "perfumes").reduce((sum, item) => sum + item.quantity, 0);
      const defaultComboDiscountMinor = currency === "NIO" ? Math.floor(perfumeUnits / 3) * 2e4 + (perfumeUnits % 3 === 2 ? 1e4 : 0) : 0;
      const discountMinor = Math.min(perfumeSubtotalMinor, defaultComboDiscountMinor);
      const totalMinor = subtotalMinor - discountMinor;
      const extraExpenseMinor = amount(input.extraExpense ?? 0, "Gasto adicional", { optional: true });
      const customerId = String(input.customerId ?? "").trim() || null;
      let customer = null;
      if (customerId) {
        customer = customers.find((item) => String(item.id) === customerId);
        if (!customer || customer.isActive === false) throw new TypeError("Seleccion\xE1 un cliente activo");
      }
      if (paymentType === "credit" && !customerId) throw new TypeError("Las ventas al cr\xE9dito requieren un cliente registrado y activo");
      if (isHistorical && !customerId) throw new TypeError("Las ventas hist\xF3ricas requieren asociar un cliente registrado y activo");
      if (input.initialPayments !== void 0 && !Array.isArray(input.initialPayments)) throw new TypeError("Las formas de pago iniciales deben enviarse en una lista");
      const suppliedInitialPayments = Array.isArray(input.initialPayments);
      const legacyInitialPaymentMinor = paymentType === "cash" ? totalMinor : amount(input.initialPayment ?? 0, "Prima o abono inicial", { optional: true });
      const paymentMethodSet = /* @__PURE__ */ new Set(["cash", "transfer", "card", "other"]);
      const rawInitialPayments = suppliedInitialPayments ? input.initialPayments : legacyInitialPaymentMinor > 0 ? [{ amount: legacyInitialPaymentMinor / precision, paymentMethod: input.paymentMethod ?? "cash" }] : [];
      if (!Array.isArray(rawInitialPayments) || rawInitialPayments.length > 5) {
        throw new TypeError("Una venta admite hasta 5 formas de pago iniciales");
      }
      const initialPayments = rawInitialPayments.map((rawPayment, index) => {
        if (!rawPayment || typeof rawPayment !== "object" || Array.isArray(rawPayment)) {
          throw new TypeError("La forma de pago inicial " + (index + 1) + " no es v\xE1lida");
        }
        const tenderCurrency = String(rawPayment.currency ?? rawPayment.currencyCode ?? currency).trim().toUpperCase();
        const tenderCurrencyDefinition = enabledCurrencies.find((item) => item.code === tenderCurrency);
        if (!tenderCurrencyDefinition) throw new TypeError("Seleccion\xE1 una moneda habilitada para cada cobro");
        const tenderScale = 10 ** (Number.isInteger(tenderCurrencyDefinition.minorUnit) ? tenderCurrencyDefinition.minorUnit : 2);
        const numericAmount = Number(rawPayment.amount);
        if (rawPayment.amount === void 0 || rawPayment.amount === null || rawPayment.amount === "" || !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 999999999 || Math.abs(Math.round(numericAmount * tenderScale) / tenderScale - numericAmount) > 1e-8) {
          throw new TypeError("Cada importe recibido debe ser mayor que cero y v\xE1lido para " + tenderCurrency);
        }
        const tenderAmountMinor = Math.round(numericAmount * tenderScale);
        const exchangeRateToOrder = resolveCurrencyExchangeRate(tenderCurrency, currency, usdToNioRate);
        if (exchangeRateToOrder === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + currency);
        }
        const appliedAmountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, currencyDefinition, exchangeRateToOrder);
        if (appliedAmountMinor <= 0) throw new TypeError("El importe recibido no cubre ninguna unidad m\xEDnima de " + currency);
        const exchangeRateToBase = resolveCurrencyExchangeRate(tenderCurrency, baseCurrency, usdToNioRate);
        if (exchangeRateToBase === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + baseCurrency);
        }
        const baseAmountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
        const method = String(rawPayment.paymentMethod ?? rawPayment.method ?? "cash").trim().toLowerCase();
        if (!paymentMethodSet.has(method)) throw new TypeError("Seleccion\xE1 una forma de pago v\xE1lida para cada importe");
        return {
          amountMinor: appliedAmountMinor,
          tenderAmountMinor,
          tenderCurrency,
          exchangeRateToOrder,
          baseCurrency,
          baseAmountMinor,
          exchangeRateToBase,
          method,
          paymentKind: "initial",
          paidAt: soldAt
        };
      });
      const initialPaymentMinor = initialPayments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      const baseReceivedMinor = initialPayments.reduce((sum, payment) => sum + payment.baseAmountMinor, 0);
      if (!Number.isSafeInteger(initialPaymentMinor) || !Number.isSafeInteger(baseReceivedMinor)) {
        throw new TypeError("La suma de los pagos iniciales supera el l\xEDmite permitido");
      }
      if (initialPaymentMinor > totalMinor) throw new TypeError("La suma de los pagos iniciales convertida no puede superar el total de la venta");
      if (paymentType === "cash" && initialPaymentMinor !== totalMinor) {
        throw new TypeError("En una venta de contado, los pagos convertidos deben cubrir el total de la venta");
      }
      const balanceMinor = totalMinor - initialPaymentMinor;
      const baseSubtotalMinor = convertCurrencyMinor(subtotalMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseDiscountMinor = convertCurrencyMinor(discountMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseTotalMinor = baseSubtotalMinor - baseDiscountMinor;
      const baseExtraExpenseMinor = convertCurrencyMinor(extraExpenseMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseCostMinor = items.reduce((sum, item) => sum + item.baseUnitCostMinor * item.quantity, 0);
      if (!Number.isSafeInteger(baseCostMinor) || baseCostMinor < 0) throw new TypeError("El costo base de la venta supera el l\xEDmite permitido");
      const dueDate = String(input.dueDate ?? "").trim() || null;
      if (paymentType === "credit" && balanceMinor > 0) {
        if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/u.test(dueDate) || (/* @__PURE__ */ new Date(dueDate + "T12:00:00Z")).toISOString().slice(0, 10) !== dueDate || dueDate < soldAt) {
          throw new TypeError("La fecha de vencimiento debe ser v\xE1lida y no anterior a la fecha de venta");
        }
      }
      const orderId = String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const createdAtValue = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
      const createdAt = (createdAtValue instanceof Date ? createdAtValue : new Date(createdAtValue)).toISOString();
      for (const [index, item] of items.entries()) item.id = orderId + "-item-" + (index + 1);
      const recordedInitialPayments = initialPayments.map((payment, index) => ({
        id: initialPayments.length === 1 ? orderId + "-initial-payment" : orderId + "-initial-payment-" + (index + 1),
        ...payment
      }));
      const initialPayment = recordedInitialPayments.length === 1 ? recordedInitialPayments[0] : null;
      const order = {
        id: orderId,
        customerId,
        customerName: customer?.fullName ?? null,
        currency,
        paymentType,
        isHistorical,
        subtotalMinor,
        discountMinor,
        totalMinor,
        paidMinor: initialPaymentMinor,
        balanceMinor,
        baseCurrency,
        baseExchangeRate,
        baseSubtotalMinor,
        baseDiscountMinor,
        baseTotalMinor,
        baseExtraExpenseMinor,
        baseReceivedMinor,
        baseCostMinor,
        extraExpenseMinor,
        dueDate: balanceMinor > 0 ? dueDate : null,
        soldAt,
        notes,
        createdAt,
        items,
        initialPayment,
        initialPayments: recordedInitialPayments
      };
      if (typeof repository.saveSaleOrder !== "function") throw new Error("Sale order persistence is not available in this repository");
      return repository.saveSaleOrder(order);
    },
    async listSaleOrders(options = {}) {
      if (typeof repository.listSaleOrders !== "function") throw new Error("Sale order listing is not available in this repository");
      return repository.listSaleOrders(options);
    },
    async getCreditSummary() {
      if (typeof repository.getCreditSummary !== "function") throw new Error("Credit portfolio summary is not available in this repository");
      return repository.getCreditSummary();
    },
    async listSaleOrderPayments(orderId) {
      if (typeof repository.listSaleOrderPayments !== "function") throw new Error("Payment history is not available in this repository");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es v\xE1lida");
      const order = typeof repository.getSaleOrder === "function" ? await repository.getSaleOrder(normalizedId) : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de cr\xE9dito no existe");
      return repository.listSaleOrderPayments(normalizedId);
    },
    async registerCreditPayment(orderId, input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Los datos del abono no son v\xE1lidos");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es v\xE1lida");
      const order = typeof repository.getSaleOrder === "function" ? await repository.getSaleOrder(normalizedId) : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de cr\xE9dito no existe");
      if (order.paymentType !== "credit") throw new TypeError("Solo se pueden registrar abonos en ventas al cr\xE9dito");
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currency = String(order.currency ?? "").toUpperCase();
      const currencyDefinition = enabledCurrencies.find((item) => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda de la cuenta ya no est\xE1 habilitada");
      const savedCurrencySettings = typeof repository.getCurrencySettings === "function" ? await repository.getCurrencySettings() : { baseCurrency: order.baseCurrency || currency, usdToNioRate: null };
      const baseCurrency = String(order.baseCurrency ?? savedCurrencySettings?.baseCurrency ?? currency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find((item) => item.code === baseCurrency);
      if (!baseCurrencyDefinition) throw new TypeError("La moneda base contable de la cuenta ya no est\xE1 habilitada");
      const usdToNioRate = savedCurrencySettings?.usdToNioRate;
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const rawPayments = Array.isArray(input.payments) ? input.payments : [{ amount: input.amount, paymentMethod: input.paymentMethod }];
      if (rawPayments.length < 1 || rawPayments.length > 5) {
        throw new TypeError("Un abono admite entre 1 y 5 formas de pago");
      }
      const payments = rawPayments.map((rawPayment, index) => {
        if (!rawPayment || typeof rawPayment !== "object" || Array.isArray(rawPayment)) {
          throw new TypeError("La forma de pago " + (index + 1) + " no es v\xE1lida");
        }
        const tenderCurrency = String(rawPayment.currency ?? rawPayment.currencyCode ?? currency).trim().toUpperCase();
        const tenderCurrencyDefinition = enabledCurrencies.find((item) => item.code === tenderCurrency);
        if (!tenderCurrencyDefinition) throw new TypeError("Seleccion\xE1 una moneda habilitada para cada cobro");
        const tenderScale = 10 ** (Number.isInteger(tenderCurrencyDefinition.minorUnit) ? tenderCurrencyDefinition.minorUnit : 2);
        const numericAmount = Number(rawPayment.amount);
        if (rawPayment.amount === void 0 || rawPayment.amount === null || rawPayment.amount === "" || !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 999999999 || Math.abs(Math.round(numericAmount * tenderScale) / tenderScale - numericAmount) > 1e-8) {
          throw new TypeError("Cada importe del abono debe ser mayor que cero y v\xE1lido para " + tenderCurrency);
        }
        const tenderAmountMinor = Math.round(numericAmount * tenderScale);
        const exchangeRateToOrder = resolveCurrencyExchangeRate(tenderCurrency, currency, usdToNioRate);
        if (exchangeRateToOrder === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + currency);
        }
        const amountMinor2 = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, currencyDefinition, exchangeRateToOrder);
        if (amountMinor2 <= 0) throw new TypeError("El importe recibido no cubre ninguna unidad m\xEDnima de " + currency);
        const exchangeRateToBase = resolveCurrencyExchangeRate(tenderCurrency, baseCurrency, usdToNioRate);
        if (exchangeRateToBase === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + baseCurrency);
        }
        const baseAmountMinor2 = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
        const method = String(rawPayment.paymentMethod ?? rawPayment.method ?? "cash").trim().toLowerCase();
        if (!["cash", "transfer", "card", "other"].includes(method)) {
          throw new TypeError("Seleccion\xE1 una forma de pago v\xE1lida para cada importe");
        }
        return { amountMinor: amountMinor2, tenderAmountMinor, tenderCurrency, exchangeRateToOrder, baseAmountMinor: baseAmountMinor2, baseCurrency, exchangeRateToBase, method };
      });
      const amountMinor = payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      const baseAmountMinor = payments.reduce((sum, payment) => sum + payment.baseAmountMinor, 0);
      if (!Number.isSafeInteger(amountMinor) || !Number.isSafeInteger(baseAmountMinor)) {
        throw new TypeError("La suma del abono convertido supera el l\xEDmite permitido");
      }
      const balanceMinor = Number.isSafeInteger(order.balanceMinor) ? order.balanceMinor : Math.round(Number(order.balance ?? 0) * precision);
      if (balanceMinor <= 0) throw new TypeError("Esta cuenta ya est\xE1 liquidada; no admite m\xE1s abonos");
      if (amountMinor > balanceMinor) throw new TypeError("El abono convertido no puede superar el saldo pendiente de " + balanceMinor / precision + " " + currency);
      const paidAt = String(input.paidAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) || (/* @__PURE__ */ new Date(paidAt + "T12:00:00Z")).toISOString().slice(0, 10) !== paidAt || paidAt < String(order.soldAt ?? "")) {
        throw new TypeError("La fecha del abono debe ser v\xE1lida y no anterior a la venta");
      }
      const createdAtValue = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
      const createdAt = (createdAtValue instanceof Date ? createdAtValue : new Date(createdAtValue)).toISOString();
      const paymentRows = payments.map((payment) => ({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        orderId: normalizedId,
        amountMinor: payment.amountMinor,
        tenderAmountMinor: payment.tenderAmountMinor,
        tenderCurrency: payment.tenderCurrency,
        exchangeRateToOrder: payment.exchangeRateToOrder,
        baseAmountMinor: payment.baseAmountMinor,
        baseCurrency: payment.baseCurrency,
        exchangeRateToBase: payment.exchangeRateToBase,
        method: payment.method,
        paymentKind: "installment",
        paidAt,
        createdAt
      }));
      let updatedOrder;
      if (paymentRows.length === 1) {
        if (typeof repository.saveCreditPayment !== "function") throw new Error("Credit payment persistence is not available in this repository");
        updatedOrder = await repository.saveCreditPayment(paymentRows[0]);
      } else {
        if (typeof repository.saveCreditPayments !== "function") {
          throw new Error("Split credit payment persistence is not available in this repository");
        }
        updatedOrder = await repository.saveCreditPayments(paymentRows);
      }
      if (!updatedOrder) throw new TypeError("El saldo cambi\xF3 durante el registro. Actualiz\xE1 la cartera e intent\xE1 de nuevo");
      return updatedOrder;
    },
    async deleteSale(saleId) {
      return repository.deleteSale(saleId);
    },
    async listCategories() {
      return repository.listCategories();
    },
    async createCategory(input) {
      return createAdminCategory({ repository, input, idFactory });
    },
    async setCategoryActive(categoryId, isActive) {
      return updateAdminCategoryStatus({ repository, categoryId, isActive });
    },
    async getPublicCatalog({ filters = {}, locale = "es", pageSize = 12 } = {}) {
      const currentTime = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
      if (typeof repository.getPublicCatalogPage === "function") {
        const [categories2, contacts2, fieldDefinitions2, settings2] = await Promise.all([
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings()
        ]);
        const templateCategories = ["perfumes", "body-mist", "sets", "decants"];
        const searchableKeysByCategory = Object.fromEntries(templateCategories.map((categoryId) => [
          categoryId,
          searchableKeys(categoryId, fieldDefinitions2, locale)
        ]));
        const page = await repository.getPublicCatalogPage({
          filters,
          locale,
          pageSize,
          searchableKeysByCategory
        });
        const categoryIdSet = new Set(page.categoryIds || []);
        const availableCategories = categories2.filter((category) => category.isActive !== false && categoryIdSet.has(String(category.id))).map((category) => ({
          id: String(category.id),
          name: String(category.name ?? ""),
          slug: category.slug || String(category.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""),
          sortOrder: Number.isInteger(category.sortOrder) ? category.sortOrder : 0
        })).sort((a2, b2) => a2.sortOrder - b2.sortOrder || a2.name.localeCompare(b2.name, "es"));
        const categoryFilter = String(filters.category ?? "").trim();
        const categoryLookup = availableCategories.find((category) => category.slug === categoryFilter || category.id === categoryFilter);
        const projectedProducts = page.products.map((product) => getPublicProductDetail({
          products: [product],
          categories: categories2,
          fieldDefinitions: fieldDefinitions2,
          slug: product.slug || String(product.id),
          photosEnabled: settings2.photosEnabled,
          locale
        })).filter(Boolean).map(({ contacts: _contacts, ...product }) => product);
        const contactProjection = buildPublicCatalog({
          products: [],
          categories: [],
          contacts: contacts2,
          fieldDefinitions: fieldDefinitions2,
          photosEnabled: settings2.photosEnabled,
          locale,
          pageSize: 1
        });
        return {
          products: projectedProducts,
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
          pages: page.pages,
          categories: availableCategories,
          segments: page.segments,
          collections: buildCatalogCollectionIndex({ categories: availableCategories, segments: page.segments, products: projectedProducts }),
          search: String(filters.q ?? filters.search ?? "").trim(),
          selectedCategory: categoryLookup?.slug ?? "",
          selectedSegment: page.selectedSegment ?? "",
          contacts: contactProjection.contacts,
          photosEnabled: Boolean(settings2.photosEnabled),
          storefront: resolvePublicStorefrontSettings(settings2.storefront, currentTime)
        };
      }
      const [products, categories, contacts, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings()
      ]);
      return {
        ...buildPublicCatalog({
          products,
          categories,
          contacts,
          fieldDefinitions,
          filters,
          photosEnabled: settings.photosEnabled,
          locale,
          pageSize
        }),
        storefront: resolvePublicStorefrontSettings(settings.storefront, currentTime)
      };
    },
    async getPublicProduct(slug, { locale = "es" } = {}) {
      if (typeof repository.getPublicProductBySlug === "function") {
        const [product, categories2, contacts2, fieldDefinitions2, settings2] = await Promise.all([
          repository.getPublicProductBySlug(slug),
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings()
        ]);
        return getPublicProductDetail({
          products: product ? [product] : [],
          categories: categories2,
          contacts: contacts2,
          fieldDefinitions: fieldDefinitions2,
          slug,
          photosEnabled: settings2.photosEnabled,
          locale
        });
      }
      const [products, categories, contacts, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings()
      ]);
      return getPublicProductDetail({
        products,
        categories,
        contacts,
        fieldDefinitions,
        slug,
        photosEnabled: settings.photosEnabled,
        locale
      });
    },
    async saveBusinessContact(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Contact input must be an object");
      const contacts = await repository.listBusinessContacts();
      const existing = input.id ? contacts.find((item) => String(item.id) === String(input.id)) : null;
      if (input.id && !existing) throw new TypeError("Business contact not found");
      if (!existing && contacts.length >= 5) throw new TypeError("A maximum of 5 WhatsApp contacts is allowed");
      const label = String(input.label ?? "").trim();
      const phone = String(input.phone ?? "").replace(/\D/gu, "");
      if (!label || label.length > 60) throw new TypeError("Contact label must contain 1 to 60 characters");
      if (phone.length < 8 || phone.length > 15) throw new TypeError("WhatsApp phone must contain 8 to 15 digits including country code");
      if (input.isPrimary !== void 0 && typeof input.isPrimary !== "boolean") throw new TypeError("isPrimary must be boolean");
      if (input.showPublic !== void 0 && typeof input.showPublic !== "boolean") throw new TypeError("showPublic must be boolean");
      const contact = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        label,
        phone,
        isPrimary: input.isPrimary === true,
        showPublic: input.showPublic !== false,
        sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0 ? input.sortOrder : contacts.length
      };
      return repository.saveBusinessContact(contact);
    },
    async deleteBusinessContact(contactId) {
      const existing = (await repository.listBusinessContacts()).find((item) => String(item.id) === String(contactId));
      if (!existing) return false;
      return repository.deleteBusinessContact(contactId);
    },
    async adviseFragrance(request) {
      const productsPromise = typeof repository.listPublicAdvisorProducts === "function" ? repository.listPublicAdvisorProducts() : repository.listProducts();
      const [products, categories, fieldDefinitions, settings] = await Promise.all([
        productsPromise,
        repository.listCategories(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings()
      ]);
      const publicProducts = products.flatMap((product) => {
        const slug = typeof product.slug === "string" && product.slug.trim() ? product.slug : String(product.id);
        const projected = getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug,
          photosEnabled: settings?.photosEnabled !== false,
          locale: settings?.locale ?? "es"
        });
        if (!projected) return [];
        return [{
          ...projected,
          categoryId: product.categoryId,
          catalogCategoryId: projected.categoryId
        }];
      });
      return buildFragranceAdvice({
        products: publicProducts,
        categories,
        message: request?.message,
        primaryCurrency: settings?.primaryCurrency ?? "USD"
      });
    },
    async updateStorefrontSettings(input) {
      if (typeof repository.saveStorefrontSettings !== "function") {
        throw new Error("Storefront settings persistence is not available");
      }
      const settings = normalizeStorefrontSettings(input);
      return repository.saveStorefrontSettings(settings);
    },
    async updateCatalogSettings(input) {
      if (typeof repository.saveCatalogSettings !== "function") {
        throw new Error("Catalog settings persistence is not available");
      }
      const currencies = await repository.listEnabledCurrencies();
      const settings = normalizeCatalogSettings(input, { enabledCurrencies: currencies });
      return repository.saveCatalogSettings(settings);
    },
    async updateCurrencySettings(input) {
      if (typeof repository.saveCurrencySettings !== "function") throw new Error("Currency settings persistence is not available");
      const currencies = await repository.listEnabledCurrencies();
      return repository.saveCurrencySettings(normalizeCurrencySettings(input, { enabledCurrencies: currencies }));
    },
    async listSuppliers() {
      if (typeof repository.listSuppliers !== "function") throw new Error("Supplier directory is not available in this repository");
      return repository.listSuppliers();
    },
    async saveSupplier(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Supplier input must be an object");
      if (typeof repository.listSuppliers !== "function" || typeof repository.saveSupplier !== "function") {
        throw new Error("Supplier persistence is not available in this repository");
      }
      const records = await repository.listSuppliers();
      const id = String(input.id ?? "").trim();
      const existing = id ? records.find((item) => String(item.id) === id) : null;
      if (id && !existing) throw new TypeError("El proveedor que intent\xE1s editar ya no existe");
      const name = String(input.name ?? "").trim().replace(/\s+/gu, " ");
      if (name.length < 2 || name.length > 140) throw new TypeError("El nombre del proveedor debe contener entre 2 y 140 caracteres");
      const contactName = String(input.contactName ?? "").trim().replace(/\s+/gu, " ");
      if (contactName.length > 120) throw new TypeError("El nombre del contacto admite hasta 120 caracteres");
      const rawPhone = String(input.phone ?? "").trim();
      const phoneDigits = rawPhone.replace(/\D/gu, "");
      if (rawPhone && (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^\+?[0-9\s().-]+$/u.test(rawPhone))) {
        throw new TypeError("El tel\xE9fono debe contener entre 8 y 15 d\xEDgitos");
      }
      const phone = rawPhone ? (rawPhone.startsWith("+") ? "+" : "") + phoneDigits : "";
      const email = String(input.email ?? "").trim().toLowerCase();
      if (email.length > 160 || email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
        throw new TypeError("El correo electr\xF3nico no es v\xE1lido");
      }
      const country = String(input.country ?? "Nicaragua").trim();
      const city = String(input.city ?? "").trim();
      const supplierType = String(input.supplierType ?? "other").trim().toLowerCase();
      if (!country || country.length > 80 || city.length > 80) throw new TypeError("Revis\xE1 el pa\xEDs y la ciudad del proveedor");
      if (!["inspired", "arabic", "designer", "niche", "wholesale", "other"].includes(supplierType)) {
        throw new TypeError("El tipo de proveedor no es v\xE1lido");
      }
      const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
      if (!(await repository.listEnabledCurrencies()).some((item) => item.code === currencyCode)) {
        throw new TypeError("Seleccion\xE1 una moneda habilitada");
      }
      const paymentTerms = String(input.paymentTerms ?? "").trim();
      const notes = String(input.notes ?? "").trim();
      if (paymentTerms.length > 120 || notes.length > 500) throw new TypeError("Los t\xE9rminos o las notas superan el l\xEDmite permitido");
      if (input.isActive !== void 0 && typeof input.isActive !== "boolean") throw new TypeError("El estado del proveedor no es v\xE1lido");
      return repository.saveSupplier({
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        name,
        contactName,
        phone,
        email,
        country,
        city,
        supplierType,
        currencyCode,
        paymentTerms,
        notes,
        isActive: input.isActive === void 0 ? existing?.isActive ?? true : input.isActive
      });
    },
    async setSupplierActive(supplierId, isActive) {
      if (typeof isActive !== "boolean") throw new TypeError("El estado del proveedor debe ser verdadero o falso");
      const supplier = (await repository.listSuppliers()).find((item) => String(item.id) === String(supplierId));
      if (!supplier) return null;
      return repository.setSupplierActive(supplierId, isActive);
    },
    async getSupplierProfile(supplierId) {
      if (typeof repository.getSupplierProfile !== "function") throw new Error("Supplier profiles are not available in this repository");
      return repository.getSupplierProfile(supplierId);
    },
    async listPurchases({ supplierId = null, limit = 100 } = {}) {
      if (typeof repository.listPurchases !== "function") throw new Error("Purchase history is not available in this repository");
      return repository.listPurchases({ supplierId, limit });
    },
    async listPurchasePayments(orderId) {
      if (typeof repository.listPurchasePayments !== "function") throw new Error("Purchase payment history is not available in this repository");
      const payments = await repository.listPurchasePayments(orderId);
      if (payments === null) throw new TypeError("La compra no existe");
      return payments;
    },
    async createPurchaseOrder(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Purchase order input must be an object");
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) {
        throw new TypeError("La compra debe contener entre 1 y 30 productos");
      }
      const suppliers = await repository.listSuppliers();
      const supplierId = String(input.supplierId ?? "").trim();
      const supplier = suppliers.find((item) => item.id === supplierId && item.isActive);
      if (!supplier) throw new TypeError("Seleccion\xE1 un proveedor activo");
      const currency = String(input.currency ?? supplier.currencyCode).trim().toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find((item) => item.code === currency);
      if (!currencyDefinition || currency !== supplier.currencyCode) {
        throw new TypeError("La moneda de la compra debe coincidir con la moneda habitual del proveedor");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function" ? await repository.getCurrencySettings() : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find((item) => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["USD", "NIO"].includes(baseCurrency)) {
        throw new TypeError("Configur\xE1 una moneda base contable habilitada (USD o NIO)");
      }
      let exchangeRate = 1;
      if (currency !== baseCurrency) {
        const usdToNioRate = Number(currencySettings?.usdToNioRate);
        if (!Number.isFinite(usdToNioRate) || usdToNioRate <= 0) {
          throw new TypeError("Configur\xE1 la tasa vigente 1 USD = C$\u2026 en Ajustes \u2192 Monedas y tasa de cambio antes de registrar compras en otra moneda");
        }
        if (baseCurrency === "NIO" && currency === "USD") exchangeRate = usdToNioRate;
        else if (baseCurrency === "USD" && currency === "NIO") exchangeRate = 1 / usdToNioRate;
        else throw new TypeError("No existe una conversi\xF3n habilitada entre " + currency + " y " + baseCurrency);
      }
      exchangeRate = Number(exchangeRate.toFixed(10));
      if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) throw new TypeError("La tasa de cambio calculada no es v\xE1lida");
      const transactionScale = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const baseScale = 10 ** (Number.isInteger(baseCurrencyDefinition.minorUnit) ? baseCurrencyDefinition.minorUnit : 2);
      const amount = /* @__PURE__ */ __name((value, field, { optional = false } = {}) => {
        if (optional && (value === void 0 || value === null || value === "")) return 0;
        const numeric = Number(value);
        if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999 || Math.abs(Math.round(numeric * transactionScale) / transactionScale - numeric) > 1e-8) {
          throw new TypeError(field + " no es v\xE1lido para " + currency);
        }
        return Math.round(numeric * transactionScale);
      }, "amount");
      const toBaseMinor = /* @__PURE__ */ __name((transactionMinor) => {
        const converted = Math.round(transactionMinor / transactionScale * exchangeRate * baseScale + Number.EPSILON);
        if (!Number.isSafeInteger(converted) || converted < 0) throw new TypeError("El costo convertido supera el l\xEDmite permitido");
        return converted;
      }, "toBaseMinor");
      const products = await repository.listProducts();
      const seen = /* @__PURE__ */ new Set();
      const items = input.items.map((raw) => {
        const productId = String(raw?.productId ?? "").trim();
        if (!productId || seen.has(productId)) throw new TypeError("Cada producto debe aparecer una sola vez en la compra");
        seen.add(productId);
        const product = products.find((item) => String(item.id) === productId);
        if (!product) throw new TypeError("Uno de los productos de la compra ya no existe");
        const quantity = Number(raw.quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e5) {
          throw new TypeError("La cantidad de cada producto debe ser un entero entre 1 y 100000");
        }
        const unitCostMinor = amount(raw.unitCost, "Costo unitario");
        const unitCostBaseMinor = toBaseMinor(unitCostMinor);
        const lineTotalMinor = unitCostMinor * quantity;
        const lineTotalBaseMinor = unitCostBaseMinor * quantity;
        if (!Number.isSafeInteger(lineTotalMinor) || !Number.isSafeInteger(lineTotalBaseMinor)) {
          throw new TypeError("El total de una l\xEDnea de compra supera el l\xEDmite permitido");
        }
        return {
          id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
          movementId: "stock-purchase-" + String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
          productId,
          productName: product.name,
          quantity,
          unitCostMinor,
          lineTotalMinor,
          unitCostBaseMinor,
          lineTotalBaseMinor
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
      const baseSubtotalMinor = items.reduce((sum, item) => sum + item.lineTotalBaseMinor, 0);
      if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor > 999999999999999 || !Number.isSafeInteger(baseSubtotalMinor) || baseSubtotalMinor > 999999999999999) {
        throw new TypeError("El subtotal convertido de la compra supera el l\xEDmite permitido");
      }
      const discountMinor = amount(input.discount ?? 0, "Descuento");
      if (discountMinor > subtotalMinor) throw new TypeError("El descuento no puede superar el subtotal");
      const totalMinor = subtotalMinor - discountMinor;
      const baseDiscountMinor = Math.min(baseSubtotalMinor, toBaseMinor(discountMinor));
      const baseTotalMinor = baseSubtotalMinor - baseDiscountMinor;
      const paidMinor = amount(input.initialPayment ?? 0, "Abono inicial");
      if (paidMinor > totalMinor) throw new TypeError("El abono inicial no puede superar el total de la compra");
      const status = String(input.status ?? "received").trim().toLowerCase();
      if (!["reserved", "received"].includes(status)) {
        throw new TypeError("El estado de la compra no es v\xE1lido. Seleccion\xE1 si queda apartada o ya fue recibida.");
      }
      const initialPaymentKind = String(input.initialPaymentKind ?? (status === "reserved" ? "reservation" : "installment")).trim().toLowerCase();
      if (!["reservation", "pickup", "installment"].includes(initialPaymentKind)) {
        throw new TypeError("El concepto del pago inicial no es v\xE1lido");
      }
      const purchasedAt = String(input.purchasedAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(purchasedAt) || (/* @__PURE__ */ new Date(purchasedAt + "T12:00:00Z")).toISOString().slice(0, 10) !== purchasedAt) {
        throw new TypeError("La fecha de compra no es v\xE1lida");
      }
      const dueDate = String(input.dueDate ?? "").trim();
      if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/u.test(dueDate) || (/* @__PURE__ */ new Date(dueDate + "T12:00:00Z")).toISOString().slice(0, 10) !== dueDate || dueDate < purchasedAt)) {
        throw new TypeError("La fecha de vencimiento no puede ser anterior a la compra");
      }
      const invoiceNumber = String(input.invoiceNumber ?? "").trim();
      const notes = String(input.notes ?? "").trim();
      if (invoiceNumber.length > 80 || notes.length > 500) throw new TypeError("La factura o las notas superan el l\xEDmite permitido");
      const paymentMethod = String(input.paymentMethod ?? "cash").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es v\xE1lida");
      const id = String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const paymentId = "purchase-payment-" + String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const timestampValue = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
      const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
      return repository.createPurchaseOrder({
        id,
        supplierId,
        currency,
        baseCurrency,
        exchangeRate,
        invoiceNumber,
        subtotalMinor,
        discountMinor,
        totalMinor,
        baseSubtotalMinor,
        baseDiscountMinor,
        baseTotalMinor,
        paidMinor,
        balanceMinor: totalMinor - paidMinor,
        dueDate: dueDate || null,
        status,
        purchasedAt,
        notes,
        items,
        initialPaymentId: paymentId,
        paymentMethod,
        initialPaymentKind,
        createdAt,
        initialPaymentBaseCurrency: baseCurrency,
        initialPaymentBaseAmountMinor: toBaseMinor(paidMinor),
        initialPaymentExchangeRateToBase: exchangeRate,
        movementReason: invoiceNumber ? "Entrada por compra \xB7 Factura " + invoiceNumber : "Entrada por compra"
      });
    },
    async receivePurchaseOrder(orderId, input = {}) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de recepci\xF3n no son v\xE1lidos");
      }
      const id = String(orderId ?? "").trim();
      if (!id) throw new TypeError("El identificador de la compra no es v\xE1lido");
      const order = (await repository.listPurchases({ limit: 200 })).find((item) => String(item.id) === id);
      if (!order) return null;
      if (order.status !== "reserved") throw new PurchaseStateConflictError();
      const timestampValue = typeof clock === "function" ? clock() : /* @__PURE__ */ new Date();
      const clockDate = timestampValue instanceof Date ? timestampValue : new Date(timestampValue);
      if (!Number.isFinite(clockDate.getTime())) throw new Error("The application clock returned an invalid date");
      const receivedAt = String(input.receivedAt ?? clockDate.toISOString().slice(0, 10)).trim();
      const receivedDate = /^\d{4}-\d{2}-\d{2}$/u.test(receivedAt) ? /* @__PURE__ */ new Date(receivedAt + "T12:00:00Z") : null;
      if (!receivedDate || !Number.isFinite(receivedDate.getTime()) || receivedDate.toISOString().slice(0, 10) !== receivedAt) {
        throw new TypeError("La fecha de recepci\xF3n no es v\xE1lida");
      }
      if (receivedAt < String(order.purchasedAt ?? "")) {
        throw new TypeError("La fecha de recepci\xF3n no puede ser anterior a la fecha de compra");
      }
      if (!Array.isArray(order.items) || order.items.length === 0 || order.items.some((item) => !item.id || !item.productId || !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
        throw new TypeError("La compra no tiene un detalle de productos v\xE1lido para recibir");
      }
      if (typeof repository.receivePurchaseOrder !== "function") {
        throw new Error("Purchase receiving is not available in this repository");
      }
      const movements = order.items.map((item) => ({
        purchaseItemId: String(item.id),
        movementId: "stock-purchase-receipt-" + String(
          typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()
        )
      }));
      const received = await repository.receivePurchaseOrder(id, {
        receivedAt,
        movements,
        movementReason: order.invoiceNumber ? "Recepci\xF3n de apartado \xB7 Factura " + order.invoiceNumber : "Recepci\xF3n de apartado"
      });
      if (!received) throw new PurchaseStateConflictError();
      return received;
    },
    async registerPurchasePayment(orderId, input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Purchase payment input must be an object");
      const order = (await repository.listPurchases({ limit: 200 })).find((item) => String(item.id) === String(orderId));
      if (!order) throw new TypeError("La compra no existe");
      if (Number(order.balance) <= 0) throw new TypeError("La compra ya est\xE1 pagada");
      const currency = String(order.currency).toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find((item) => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda de la compra ya no est\xE1 habilitada");
      const precision = 10 ** (currencyDefinition.minorUnit ?? 2);
      const numeric = Number(input.amount);
      if (!Number.isFinite(numeric) || numeric <= 0 || numeric > order.balance || Math.abs(Math.round(numeric * precision) / precision - numeric) > 1e-8) {
        throw new TypeError("El abono debe ser mayor que cero y no superar el saldo de " + currency);
      }
      const paymentMethod = String(input.paymentMethod ?? "cash").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es v\xE1lida");
      const paymentKind = String(input.paymentKind ?? "installment").trim().toLowerCase();
      if (!["reservation", "pickup", "installment"].includes(paymentKind)) throw new TypeError("El concepto del abono no es v\xE1lido");
      const paidAt = String(input.paidAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) || (/* @__PURE__ */ new Date(paidAt + "T12:00:00Z")).toISOString().slice(0, 10) !== paidAt) {
        throw new TypeError("La fecha del abono no es v\xE1lida");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function" ? await repository.getCurrencySettings() : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find((item) => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) {
        throw new TypeError("Configur\xE1 una moneda base contable habilitada (NIO o USD)");
      }
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) {
        throw new TypeError("Configur\xE1 la tasa vigente 1 USD = C$\u2026 antes de registrar pagos a proveedores en otra moneda");
      }
      const amountMinor = Math.round(numeric * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      const result2 = await repository.registerPurchasePayment(orderId, {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        amountMinor,
        paymentMethod,
        paymentKind,
        paidAt,
        baseCurrency,
        baseAmountMinor,
        exchangeRateToBase
      });
      if (!result2) throw new PurchasePaymentConflictError();
      return result2;
    },
    async getInventoryIntelligence() {
      if (typeof repository.getInventoryIntelligence !== "function") throw new Error("Inventory intelligence is not available in this repository");
      const settings = await repository.getCatalogSettings();
      return repository.getInventoryIntelligence({ lowStockThreshold: settings?.stockLowThreshold ?? 3 });
    },
    async getInventoryRotation({ days = 30 } = {}) {
      const period = Number(days);
      if (![30, 60, 90].includes(period)) throw new TypeError("El per\xEDodo debe ser de 30, 60 o 90 d\xEDas");
      if (typeof repository.getInventoryRotation !== "function") throw new Error("Inventory rotation is not available in this repository");
      return repository.getInventoryRotation({ days: period });
    },
    async getAdminBootstrapData() {
      const [products, categories, currencies, fieldDefinitions, settings, contacts, currencySettings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listEnabledCurrencies(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
        repository.listBusinessContacts(),
        typeof repository.getCurrencySettings === "function" ? repository.getCurrencySettings() : Promise.resolve({ ...DEFAULT_CURRENCY_SETTINGS })
      ]);
      return { products, categories, currencies, fieldDefinitions, settings, contacts, currencySettings };
    }
  });
}
__name(createCatalogApplication, "createCatalogApplication");

// src/domain/inventory-rotation.mjs
function calculateInventoryRotationMetrics({ unitsSold = 0, averageStockUnits = 0, periodDays = 30 } = {}) {
  const soldValue = Number(unitsSold), stockValue = Number(averageStockUnits), daysValue = Number(periodDays);
  const sold = Number.isFinite(soldValue) && soldValue >= 0 ? soldValue : 0;
  const stock = Number.isFinite(stockValue) && stockValue >= 0 ? stockValue : 0;
  const days = Number.isFinite(daysValue) && daysValue > 0 ? daysValue : 0;
  if (!days) return { rotationRate: null, daysPerTurn: null, status: "insufficient_history" };
  if (!stock) return { rotationRate: null, daysPerTurn: null, status: sold ? "unavailable" : "no_stock" };
  if (!sold) return { rotationRate: 0, daysPerTurn: null, status: "no_sales" };
  const rate = sold / stock;
  return {
    rotationRate: Math.round(rate * 100) / 100,
    daysPerTurn: Math.round(days / rate * 10) / 10,
    status: rate >= 1 ? "high" : rate >= 0.5 ? "moderate" : "low"
  };
}
__name(calculateInventoryRotationMetrics, "calculateInventoryRotationMetrics");

// src/domain/inventory-replenishment.mjs
var DEFAULT_REPLENISHMENT_COVERAGE_DAYS = 14;
var REPLENISHMENT_SALES_PERIOD_DAYS = 30;
function calculateInventoryReplenishment({
  stock = 0,
  unitsSold = 0,
  salesPeriodDays = REPLENISHMENT_SALES_PERIOD_DAYS,
  targetCoverageDays = DEFAULT_REPLENISHMENT_COVERAGE_DAYS
} = {}) {
  const stockValue = Number(stock);
  const soldValue = Number(unitsSold);
  const periodValue = Number(salesPeriodDays);
  const coverageValue = Number(targetCoverageDays);
  const currentStock = Number.isFinite(stockValue) && stockValue > 0 ? Math.floor(stockValue) : 0;
  const recentSales = Number.isFinite(soldValue) && soldValue > 0 ? Math.floor(soldValue) : 0;
  const periodDays = Number.isFinite(periodValue) && periodValue > 0 ? periodValue : 0;
  const coverageDays = Number.isFinite(coverageValue) && coverageValue > 0 ? Math.floor(coverageValue) : DEFAULT_REPLENISHMENT_COVERAGE_DAYS;
  if (!recentSales || !periodDays) {
    return { targetStock: 0, suggestedReorder: 0, targetCoverageDays: coverageDays };
  }
  const averageDailySales = recentSales / periodDays;
  const targetStock = Math.ceil(averageDailySales * coverageDays);
  return {
    targetStock,
    suggestedReorder: Math.max(0, targetStock - currentStock),
    targetCoverageDays: coverageDays
  };
}
__name(calculateInventoryReplenishment, "calculateInventoryReplenishment");

// src/platform/postgres-catalog-repository.mjs
var PRODUCT_SELECT = `
  SELECT
    p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id,
    p.product_type, p.description, p.status, p.is_featured, p.sort_order,
    p.attributes_json, p.images_json, p.tags_json, p.created_at, p.updated_at,
    p.stock_quantity, p.purchase_cost_minor, p.purchase_cost_currency_code,
    purchase_currency.minor_unit AS purchase_cost_minor_unit,
    pp.currency_code, pp.amount_minor, c.minor_unit
  FROM products p
  LEFT JOIN currencies purchase_currency ON purchase_currency.code = p.purchase_cost_currency_code
  LEFT JOIN product_prices pp ON pp.product_id = p.id
  LEFT JOIN currencies c ON c.code = pp.currency_code
  WHERE /*FILTER*/
  ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC
`;
function parseJson(value, fallback, label) {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("Stored " + label + " JSON is invalid");
  }
}
__name(parseJson, "parseJson");
function asBoolean(value) {
  return value === true || value === 1;
}
__name(asBoolean, "asBoolean");
function normalizeCatalogText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
}
__name(normalizeCatalogText, "normalizeCatalogText");
function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/gu, (match) => "\\" + match);
}
__name(escapeLikePattern, "escapeLikePattern");
function slugifyCatalogSegment(value) {
  return normalizeCatalogText(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}
__name(slugifyCatalogSegment, "slugifyCatalogSegment");
function publicSegmentFromRows(row) {
  const classification = String(row.classification ?? "").trim();
  const family = String(row.commercial_family ?? "").trim();
  const normalizedClassification = normalizeCatalogText(classification);
  if (normalizedClassification === "inspiracion") {
    return { id: "classification:inspiracion", label: "Inspiraciones" };
  }
  if (family) return { id: "family:" + slugifyCatalogSegment(family), label: family };
  if (!classification) return null;
  const label = normalizedClassification === "original" ? "Originales" : normalizedClassification === "generico" ? "Gen\xE9ricos" : classification;
  return { id: "classification:" + slugifyCatalogSegment(classification), label };
}
__name(publicSegmentFromRows, "publicSegmentFromRows");
var PUBLIC_SEGMENT_SQL = (() => {
  const normalize = /* @__PURE__ */ __name((expression) => `translate(lower(trim(${expression})), '\xE1\xE9\xED\xF3\xFA\xFC\xF1', 'aeiouun')`, "normalize");
  const slug = /* @__PURE__ */ __name((expression) => `trim(both '-' from regexp_replace(${normalize(expression)}, '[^a-z0-9]+', '-', 'g'))`, "slug");
  const classification = "COALESCE(p.attributes_json::jsonb ->> 'classification', '')";
  const family = "COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '')";
  return `CASE
    WHEN ${normalize(classification)} = 'inspiracion' THEN 'classification:inspiracion'
    WHEN trim(${family}) <> '' THEN 'family:' || ${slug(family)}
    WHEN trim(${classification}) <> '' THEN 'classification:' || ${slug(classification)}
    ELSE ''
  END`;
})();
function groupProductRows(rows, primaryCurrency = "USD") {
  const grouped = /* @__PURE__ */ new Map();
  for (const row of rows) {
    let product = grouped.get(row.id);
    if (!product) {
      product = {
        id: row.id,
        sku: row.sku ?? void 0,
        name: row.name,
        slug: row.slug,
        categoryId: row.template_category_id,
        catalogCategoryId: row.catalog_category_id ?? null,
        productType: row.product_type,
        description: row.description ?? "",
        status: row.status,
        isFeatured: asBoolean(row.is_featured),
        sortOrder: Number(row.sort_order ?? 0),
        attributes: parseJson(row.attributes_json, {}, "product attributes"),
        images: parseJson(row.images_json, [], "product images"),
        tags: parseJson(row.tags_json, [], "product tags"),
        prices: {},
        purchaseCost: Number(row.purchase_cost_minor ?? 0) / 10 ** (Number.isInteger(row.purchase_cost_minor_unit) ? row.purchase_cost_minor_unit : 2),
        purchaseCostCurrencyCode: row.purchase_cost_currency_code ?? "USD",
        stockQuantity: Number(row.stock_quantity ?? 0),
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
      grouped.set(row.id, product);
    }
    if (row.currency_code && row.amount_minor !== null && row.amount_minor !== void 0) {
      const minorUnit = Number.isInteger(row.minor_unit) ? row.minor_unit : 2;
      product.prices[row.currency_code] = Number(row.amount_minor) / 10 ** minorUnit;
    }
  }
  for (const product of grouped.values()) {
    const currency = product.prices[primaryCurrency] !== void 0 ? primaryCurrency : Object.keys(product.prices)[0];
    if (currency) product.price = { currency, amount: product.prices[currency] };
  }
  return [...grouped.values()];
}
__name(groupProductRows, "groupProductRows");
var PostgresCatalogRepository = class {
  static {
    __name(this, "PostgresCatalogRepository");
  }
  constructor(database, { clock = /* @__PURE__ */ __name(() => /* @__PURE__ */ new Date(), "clock") } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
  }
  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result2 = await bound.all();
    if (result2?.success === false) throw new Error("PostgreSQL query failed");
    return Array.isArray(result2?.results) ? result2.results : [];
  }
  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result2 = await bound.first();
    return result2 ?? null;
  }
  async queryRun(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result2 = await bound.run();
    if (result2?.success === false) throw new Error("PostgreSQL write failed");
    return result2;
  }
  async getCatalogSettings() {
    const rows = await this.queryAll("SELECT setting_key, setting_value FROM business_settings");
    const values = Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
    let storefront = normalizeStorefrontSettings();
    if (values.storefront) {
      try {
        storefront = normalizeStorefrontSettings(JSON.parse(values.storefront));
      } catch {
      }
    }
    let stockLowThreshold = DEFAULT_CATALOG_SETTINGS.stockLowThreshold;
    try {
      stockLowThreshold = normalizeStockLowThreshold(values.stockLowThreshold ?? stockLowThreshold);
    } catch {
    }
    return {
      primaryCurrency: values.primaryCurrency || "USD",
      photosEnabled: values.photosEnabled !== "false",
      stockLowThreshold,
      businessName: values.businessName || "Perfumer\xEDa JB",
      locale: values.locale || "es",
      storefront
    };
  }
  async getCurrencySettings() {
    const [rows, enabledCurrencies] = await Promise.all([this.queryAll("SELECT setting_key, setting_value FROM business_settings"), this.listEnabledCurrencies()]);
    const values = Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
    try {
      return normalizeCurrencySettings(values.currencySettings ? JSON.parse(values.currencySettings) : DEFAULT_CURRENCY_SETTINGS, { enabledCurrencies });
    } catch {
      return normalizeCurrencySettings(DEFAULT_CURRENCY_SETTINGS, { enabledCurrencies });
    }
  }
  async saveCurrencySettings(settings) {
    const enabledCurrencies = await this.listEnabledCurrencies();
    const normalized = normalizeCurrencySettings(settings, { enabledCurrencies });
    await this.queryRun("INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value", ["currencySettings", JSON.stringify(normalized)]);
    return normalized;
  }
  async saveStorefrontSettings(settings) {
    const normalized = normalizeStorefrontSettings(settings);
    await this.queryRun(
      "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ["storefront", JSON.stringify(normalized)]
    );
    return normalized;
  }
  async saveCatalogSettings(settings) {
    const enabledCurrencies = await this.listEnabledCurrencies();
    const normalized = normalizeCatalogSettings(settings, { enabledCurrencies });
    await this.db.batch([
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value"
      ).bind("primaryCurrency", normalized.primaryCurrency),
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value"
      ).bind("photosEnabled", String(normalized.photosEnabled)),
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value"
      ).bind("stockLowThreshold", String(normalized.stockLowThreshold))
    ]);
    return normalized;
  }
  async listEnabledCurrencies() {
    const rows = await this.queryAll(
      "SELECT code, name, minor_unit FROM currencies WHERE is_enabled = 1 ORDER BY sort_order ASC, code ASC"
    );
    return rows.map((row) => ({ code: row.code, name: row.name, minorUnit: Number(row.minor_unit ?? 2), enabled: true }));
  }
  async listCategories() {
    const rows = await this.queryAll(
      "SELECT id, name, slug, is_active, sort_order FROM catalog_categories ORDER BY sort_order ASC, lower(name) ASC"
    );
    return rows.map((row) => ({
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0)
    }));
  }
  async listFieldDefinitions() {
    const rows = await this.queryAll(
      `SELECT id, field_key, label, field_type, options_json, category_id,
              is_required, is_public, is_searchable, unit_code, sort_order
       FROM product_field_definitions
       ORDER BY sort_order ASC, lower(label) ASC`
    );
    return rows.map((row) => ({
      id: String(row.id),
      key: row.field_key,
      label: row.label,
      type: row.field_type,
      options: parseJson(row.options_json, [], "field options"),
      categoryId: row.category_id,
      required: asBoolean(row.is_required),
      showPublic: asBoolean(row.is_public),
      searchable: asBoolean(row.is_searchable),
      unit: row.unit_code,
      sortOrder: Number(row.sort_order ?? 0)
    }));
  }
  async getProductRows(filter, values = []) {
    const sql = PRODUCT_SELECT.replace("/*FILTER*/", filter);
    const [rows, settings] = await Promise.all([
      this.queryAll(sql, values),
      this.getCatalogSettings()
    ]);
    return groupProductRows(rows, settings.primaryCurrency);
  }
  /**
   * Public catalogue query: filter, count and paginate in PostgreSQL so the
   * Worker does not hydrate the complete inventory for a storefront page.
   */
  async getPublicCatalogPage({ filters = {}, pageSize = 12, searchableKeysByCategory = {} } = {}) {
    const query = String(filters.q ?? filters.search ?? "").trim();
    const categoryFilter = String(filters.category ?? "").trim();
    const segmentFilter = String(filters.segment ?? "").trim();
    if (query.length > 100) throw new TypeError("Search query must contain at most 100 characters");
    if (categoryFilter.length > 100) throw new TypeError("Category filter must contain at most 100 characters");
    if (segmentFilter.length > 100) throw new TypeError("Segment filter must contain at most 100 characters");
    const safePageSize = Math.max(1, Math.min(48, Number.isInteger(pageSize) ? pageSize : 12));
    const requestedPage = Number.isInteger(Number(filters.page)) && Number(filters.page) > 0 ? Number(filters.page) : 1;
    const baseScope = `p.status IN ('active', 'published')
      AND (p.catalog_category_id IS NULL OR EXISTS (
        SELECT 1 FROM catalog_categories active_category
        WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
      ))`;
    const categoryRows = await this.queryAll(`
      SELECT DISTINCT p.catalog_category_id AS id
      FROM products p
      WHERE p.status IN ('active', 'published')
        AND p.catalog_category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM catalog_categories active_category
          WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
        )
    `);
    const categoryIds = categoryRows.map((row) => String(row.id));
    let categoryScope = baseScope;
    const categoryValues = [];
    if (categoryFilter) {
      const category = await this.queryFirst(
        "SELECT id FROM catalog_categories WHERE is_active = 1 AND (id = ? OR slug = ?) LIMIT 1",
        [categoryFilter, categoryFilter]
      );
      if (category?.id && categoryIds.includes(String(category.id))) {
        categoryScope += " AND p.catalog_category_id = ?";
        categoryValues.push(String(category.id));
      } else {
        categoryScope += " AND 1 = 0";
      }
    }
    const segmentRows = await this.queryAll(`
      SELECT
        COALESCE(p.attributes_json::jsonb ->> 'classification', '') AS classification,
        COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '') AS commercial_family,
        COUNT(DISTINCT p.id)::integer AS count
      FROM products p
      WHERE ${categoryScope}
      GROUP BY 1, 2
    `, categoryValues);
    const segmentMap = /* @__PURE__ */ new Map();
    for (const row of segmentRows) {
      const segment = publicSegmentFromRows(row);
      if (!segment) continue;
      const current = segmentMap.get(segment.id);
      if (current) current.count += Number(row.count ?? 0);
      else segmentMap.set(segment.id, { ...segment, count: Number(row.count ?? 0) });
    }
    const segments = [...segmentMap.values()].sort((a2, b2) => a2.label.localeCompare(b2.label, "es", { sensitivity: "base" }));
    const selectedSegment = segments.find((item) => item.id === segmentFilter)?.id ?? "";
    let where = categoryScope;
    const values = [...categoryValues];
    if (selectedSegment) {
      where += " AND " + PUBLIC_SEGMENT_SQL + " = ?";
      values.push(selectedSegment);
    }
    const normalizedQuery = normalizeCatalogText(query);
    if (normalizedQuery) {
      const pattern = "%" + escapeLikePattern(normalizedQuery) + "%";
      const searchable = [
        "translate(lower(COALESCE(p.name, '')), '\xE1\xE9\xED\xF3\xFA\xFC\xF1', 'aeiouun') LIKE ? ESCAPE E'\\\\'",
        "translate(lower(COALESCE(p.description, '')), '\xE1\xE9\xED\xF3\xFA\xFC\xF1', 'aeiouun') LIKE ? ESCAPE E'\\\\'"
      ];
      const searchValues = [pattern, pattern];
      for (const [templateCategory, rawKeys] of Object.entries(searchableKeysByCategory)) {
        const keys = Array.isArray(rawKeys) ? [...new Set(rawKeys.filter((key) => typeof key === "string" && key.length <= 100))] : [];
        for (const key of keys) {
          searchable.push("(p.template_category_id = ? AND translate(lower(COALESCE(p.attributes_json::jsonb ->> ?, '')), '\xE1\xE9\xED\xF3\xFA\xFC\xF1', 'aeiouun') LIKE ? ESCAPE E'\\\\')");
          searchValues.push(templateCategory, key, pattern);
        }
      }
      where += " AND (" + searchable.join(" OR ") + ")";
      values.push(...searchValues);
    }
    const totalRow = await this.queryFirst(
      "SELECT COUNT(*)::integer AS total FROM products p WHERE " + where,
      values
    );
    const total = Number(totalRow?.total ?? 0);
    const pages = Math.max(1, Math.ceil(total / safePageSize));
    const page = Math.min(requestedPage, pages);
    const offset = (page - 1) * safePageSize;
    const pageRowsSql = `
      WITH page_ids AS (
        SELECT p.id
        FROM products p
        WHERE ${where}
        ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC
        LIMIT ? OFFSET ?
      )
      SELECT
        p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id,
        p.product_type, p.description, p.status, p.is_featured, p.sort_order, p.stock_quantity,
        p.attributes_json, p.images_json, p.tags_json, p.created_at, p.updated_at,
        pp.currency_code, pp.amount_minor, c.minor_unit
      FROM page_ids page
      INNER JOIN products p ON p.id = page.id
      LEFT JOIN product_prices pp ON pp.product_id = p.id
      LEFT JOIN currencies c ON c.code = pp.currency_code
      ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC
    `;
    const [rows, settings] = await Promise.all([
      this.queryAll(pageRowsSql, [...values, safePageSize, offset]),
      this.getCatalogSettings()
    ]);
    return {
      products: groupProductRows(rows, settings.primaryCurrency),
      total,
      page,
      pageSize: safePageSize,
      pages,
      categoryIds,
      segments,
      selectedSegment,
      search: query
    };
  }
  /**
   * Advisor reads only visible, non-set inventory. This preserves advisor
   * matching semantics while avoiding drafts and products in disabled categories.
   */
  async listPublicAdvisorProducts() {
    return this.getProductRows(`p.status IN ('active', 'published')
      AND COALESCE(p.product_type, '') <> 'perfume_set'
      AND (p.catalog_category_id IS NULL OR EXISTS (
        SELECT 1 FROM catalog_categories active_category
        WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
      ))`);
  }
  async getPublicProductBySlug(slug) {
    if (typeof slug !== "string" || !slug.trim() || slug.length > 160) return null;
    const rows = await this.getProductRows(
      `p.slug = ? AND p.status IN ('active', 'published')
       AND (p.catalog_category_id IS NULL OR EXISTS (
         SELECT 1 FROM catalog_categories active_category
         WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
       ))`,
      [slug]
    );
    return rows[0] ?? null;
  }
  async listProducts() {
    return this.getProductRows("1 = 1");
  }
  async getProduct(productId) {
    const rows = await this.getProductRows("p.id = ?", [String(productId)]);
    return rows[0] ?? null;
  }
  async saveProduct(product) {
    if (!product || typeof product !== "object" || !product.id) {
      throw new TypeError("A validated product with an ID is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const prices = product.prices && typeof product.prices === "object" ? product.prices : product.price ? { [product.price.currency]: product.price.amount } : {};
    const enabledCurrencies = await this.listEnabledCurrencies();
    const currencyMap = new Map(enabledCurrencies.map((item) => [item.code, item]));
    const amountMinor = /* @__PURE__ */ __name((currency, amount) => {
      const definition = currencyMap.get(currency);
      if (!definition) throw new TypeError("Price currency is not enabled: " + currency);
      const minorUnit = Number.isInteger(definition.minorUnit) ? definition.minorUnit : 2;
      const scale = 10 ** minorUnit;
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 0 || !Number.isSafeInteger(Math.round(numericAmount * scale))) {
        throw new TypeError("Price amount is outside the supported precision for " + currency);
      }
      const scaled = Math.round(numericAmount * scale);
      if (Math.abs(scaled / scale - numericAmount) > 1e-8) {
        throw new TypeError("Price amount has too many decimal places for " + currency);
      }
      return scaled;
    }, "amountMinor");
    const purchaseCostCurrencyCode = String(product.purchaseCostCurrencyCode ?? product.price?.currency ?? Object.keys(prices)[0] ?? "");
    const purchaseCostMinor = amountMinor(purchaseCostCurrencyCode, product.purchaseCost);
    const stockQuantity = Number(product.stockQuantity ?? 0);
    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1e6) {
      throw new TypeError("Stock quantity must be an integer between 0 and 1000000");
    }
    const movementId = "stock-" + globalThis.crypto.randomUUID();
    const movementReason = String(product.stockMovementReason ?? "").trim();
    if (movementReason.length > 180) {
      throw new TypeError("Stock movement reason must contain at most 180 characters");
    }
    const statements = [
      this.db.prepare(`
        WITH previous AS MATERIALIZED (
          SELECT id, stock_quantity FROM products WHERE id = ?
        ),
        upserted AS (
          INSERT INTO products (
          id, sku, name, slug, template_category_id, catalog_category_id,
          product_type, description, status, is_featured, sort_order,
          attributes_json, images_json, tags_json, purchase_cost_minor,
          purchase_cost_currency_code, stock_quantity, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          sku = excluded.sku,
          name = excluded.name,
          slug = excluded.slug,
          template_category_id = excluded.template_category_id,
          catalog_category_id = excluded.catalog_category_id,
          product_type = excluded.product_type,
          description = excluded.description,
          status = excluded.status,
          is_featured = excluded.is_featured,
          sort_order = excluded.sort_order,
          attributes_json = excluded.attributes_json,
          images_json = excluded.images_json,
          tags_json = excluded.tags_json,
          purchase_cost_minor = excluded.purchase_cost_minor,
          purchase_cost_currency_code = excluded.purchase_cost_currency_code,
          stock_quantity = excluded.stock_quantity,
          updated_at = excluded.updated_at
          RETURNING id, name, stock_quantity
        ),
        movement AS (
          INSERT INTO inventory_stock_movements
            (id, product_id, product_name, movement_type, quantity_change,
             quantity_before, quantity_after, reason, reference_id, created_at)
          SELECT ?, upserted.id, upserted.name,
            CASE WHEN previous.id IS NULL THEN 'initial' ELSE 'adjustment' END,
            upserted.stock_quantity - COALESCE(previous.stock_quantity, 0),
            COALESCE(previous.stock_quantity, 0), upserted.stock_quantity,
            CASE WHEN previous.id IS NULL
              THEN COALESCE(NULLIF(?, ''), 'Stock inicial registrado')
              ELSE COALESCE(NULLIF(?, ''), 'Ajuste manual desde la ficha del producto')
            END,
            upserted.id, ?
          FROM upserted
          LEFT JOIN previous ON previous.id = upserted.id
          WHERE upserted.stock_quantity <> COALESCE(previous.stock_quantity, 0)
          RETURNING id
        )
        SELECT id FROM upserted
      `).bind(
        String(product.id),
        String(product.id),
        product.sku ?? null,
        String(product.name),
        String(product.slug),
        String(product.categoryId),
        product.catalogCategoryId == null ? null : String(product.catalogCategoryId),
        String(product.productType),
        String(product.description ?? ""),
        String(product.status ?? "draft"),
        product.isFeatured ? 1 : 0,
        Number.isInteger(product.sortOrder) ? product.sortOrder : 0,
        JSON.stringify(product.attributes ?? {}),
        JSON.stringify(product.images ?? []),
        JSON.stringify(product.tags ?? []),
        purchaseCostMinor,
        purchaseCostCurrencyCode,
        stockQuantity,
        product.createdAt ?? now,
        now,
        movementId,
        movementReason,
        movementReason,
        now
      ),
      this.db.prepare("DELETE FROM product_prices WHERE product_id = ?").bind(String(product.id))
    ];
    for (const [currency, amount] of Object.entries(prices)) {
      statements.push(
        this.db.prepare(
          "INSERT INTO product_prices (product_id, currency_code, amount_minor) VALUES (?, ?, ?)"
        ).bind(String(product.id), currency, amountMinor(currency, amount))
      );
    }
    await this.db.batch(statements);
    return this.getProduct(product.id);
  }
  async saveSale(sale) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const values = [
      sale.id,
      sale.productId,
      sale.productName,
      sale.quantity,
      sale.currency,
      sale.unitSaleMinor,
      sale.unitCostMinor,
      sale.extraExpenseMinor,
      sale.soldAt,
      sale.notes,
      now
    ];
    if (sale.stockDeducted) {
      const inserted = await this.db.prepare(`
        WITH updated AS (
          UPDATE products
          SET stock_quantity = stock_quantity - ?
          WHERE id = ? AND stock_quantity >= ?
          RETURNING id, name, stock_quantity
        ),
        inserted AS (
          INSERT INTO sales
            (id, product_id, product_name, quantity, currency_code, unit_sale_minor,
             unit_cost_minor, extra_expense_minor, sold_at, notes, created_at, stock_deducted)
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1
          FROM updated
          RETURNING id, product_id, quantity
        ),
        movement AS (
          INSERT INTO inventory_stock_movements
            (id, product_id, product_name, movement_type, quantity_change,
             quantity_before, quantity_after, reason, reference_id, created_at)
          SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
            updated.stock_quantity + inserted.quantity, updated.stock_quantity,
            'Salida por venta registrada', inserted.id, ?
          FROM updated
          JOIN inserted ON inserted.product_id = updated.id
          RETURNING id
        )
        SELECT id FROM inserted
      `).bind(
        sale.quantity,
        sale.productId,
        sale.quantity,
        ...values,
        "stock-sale-" + sale.id,
        now
      ).first();
      if (!inserted) throw new Error("Las existencias cambiaron durante el registro. Actualiz\xE1 el inventario e intent\xE1 nuevamente");
    } else {
      await this.queryRun(`INSERT INTO sales
        (id, product_id, product_name, quantity, currency_code, unit_sale_minor, unit_cost_minor,
         extra_expense_minor, sold_at, notes, created_at, stock_deducted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`, values);
    }
    return (await this.listSales()).find((item) => item.id === sale.id) ?? null;
  }
  async saveSaleOrder(order) {
    if (!order || !order.id || !Array.isArray(order.items) || order.items.length < 1) {
      throw new TypeError("A validated sale order is required");
    }
    const statements = [this.db.prepare(`
      INSERT INTO sales_orders
        (id, customer_id, currency_code, payment_type, subtotal_minor, discount_minor,
         total_minor, paid_minor, balance_minor, extra_expense_minor, due_date, sold_at, notes,
         is_historical, created_at, base_currency_code, base_exchange_rate,
         base_subtotal_minor, base_discount_minor, base_total_minor, base_extra_expense_minor, base_received_minor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      order.id,
      order.customerId,
      order.currency,
      order.paymentType,
      order.subtotalMinor,
      order.discountMinor,
      order.totalMinor,
      order.paidMinor,
      order.balanceMinor,
      order.extraExpenseMinor,
      order.dueDate,
      order.soldAt,
      order.notes,
      order.isHistorical ? 1 : 0,
      order.createdAt,
      order.baseCurrency ?? null,
      order.baseExchangeRate ?? null,
      order.baseSubtotalMinor ?? null,
      order.baseDiscountMinor ?? null,
      order.baseTotalMinor ?? null,
      order.baseExtraExpenseMinor ?? null,
      order.baseReceivedMinor ?? null
    )];
    for (const item of order.items) {
      if (item.stockDeducted) {
        statements.push(this.db.prepare(`
          WITH updated AS (
            UPDATE products SET stock_quantity = stock_quantity - ?
            WHERE id = ? AND stock_quantity >= ?
            RETURNING id, name, stock_quantity
          ),
          inserted AS (
            INSERT INTO sales_order_items
              (id, order_id, product_id, product_name, quantity, currency_code,
               unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
               base_cost_currency_code, base_unit_cost_minor)
            SELECT CASE WHEN EXISTS (SELECT 1 FROM updated) THEN ? ELSE NULL END,
              ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?
            FROM (SELECT 1) AS guard
            RETURNING id, product_id, quantity
          ),
          movement AS (
            INSERT INTO inventory_stock_movements
              (id, product_id, product_name, movement_type, quantity_change,
               quantity_before, quantity_after, reason, reference_id, created_at)
            SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
              updated.stock_quantity + inserted.quantity, updated.stock_quantity,
              'Salida por venta registrada', inserted.id, ?
            FROM updated JOIN inserted ON inserted.product_id = updated.id
            RETURNING id
          )
          SELECT id FROM inserted
        `).bind(
          item.quantity,
          item.productId,
          item.quantity,
          item.id,
          order.id,
          item.productId,
          item.productName,
          item.quantity,
          order.currency,
          item.unitSaleMinor,
          item.unitCostMinor,
          order.createdAt,
          item.baseCostCurrencyCode ?? null,
          item.baseUnitCostMinor ?? null,
          "stock-sale-order-" + item.id,
          order.createdAt
        ));
      } else {
        statements.push(this.db.prepare(`
          INSERT INTO sales_order_items
            (id, order_id, product_id, product_name, quantity, currency_code,
             unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
             base_cost_currency_code, base_unit_cost_minor)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
        `).bind(
          item.id,
          order.id,
          item.productId,
          item.productName,
          item.quantity,
          order.currency,
          item.unitSaleMinor,
          item.unitCostMinor,
          order.createdAt,
          item.baseCostCurrencyCode ?? null,
          item.baseUnitCostMinor ?? null
        ));
      }
    }
    const initialPayments = Array.isArray(order.initialPayments) ? order.initialPayments : order.initialPayment ? [order.initialPayment] : [];
    for (const payment of initialPayments) {
      statements.push(this.db.prepare(`
        INSERT INTO sales_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
           tender_currency_code, tender_amount_minor, exchange_rate_to_order,
           base_currency_code, base_amount_minor, exchange_rate_to_base)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        payment.id,
        order.id,
        payment.amountMinor,
        payment.method,
        payment.paymentKind,
        payment.paidAt,
        order.createdAt,
        payment.tenderCurrency ?? order.currency,
        payment.tenderAmountMinor ?? payment.amountMinor,
        String(payment.exchangeRateToOrder ?? 1),
        payment.baseCurrency ?? null,
        payment.baseAmountMinor ?? null,
        payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase)
      ));
    }
    await this.db.batch(statements);
    return this.getSaleOrder(order.id);
  }
  async saveCreditPayment(payment) {
    if (!payment || !payment.id || !payment.orderId || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0) {
      throw new TypeError("A validated credit payment is required");
    }
    const existingOrder = await this.getSaleOrder(payment.orderId);
    const tenderCurrency = String(payment.tenderCurrency ?? existingOrder?.currency ?? "NIO").toUpperCase();
    const baseCurrency = payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase();
    const tenderAmountMinor = payment.tenderAmountMinor ?? payment.amountMinor;
    const exchangeRateToOrder = Number(payment.exchangeRateToOrder ?? 1);
    const baseAmountMinor = payment.baseAmountMinor ?? null;
    const exchangeRateToBase = payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase);
    if (!Number.isSafeInteger(tenderAmountMinor) || tenderAmountMinor <= 0 || !Number.isFinite(exchangeRateToOrder) || exchangeRateToOrder <= 0 || baseAmountMinor !== null && (!Number.isSafeInteger(baseAmountMinor) || baseAmountMinor < 0) || exchangeRateToBase !== null && (!Number.isFinite(exchangeRateToBase) || exchangeRateToBase <= 0)) {
      throw new TypeError("A validated tender currency snapshot is required");
    }
    const results = await this.db.batch([this.db.prepare(`
      WITH updated AS (
        UPDATE sales_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
            base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
              THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
        WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
        RETURNING id
      )
      INSERT INTO sales_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
         tender_currency_code, tender_amount_minor, exchange_rate_to_order,
         base_currency_code, base_amount_minor, exchange_rate_to_base)
      SELECT ?, updated.id, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?
      FROM updated
      RETURNING id
    `).bind(
      payment.amountMinor,
      payment.amountMinor,
      baseCurrency,
      baseAmountMinor,
      baseAmountMinor,
      payment.orderId,
      payment.amountMinor,
      payment.id,
      payment.amountMinor,
      payment.method,
      payment.paidAt,
      payment.createdAt,
      tenderCurrency,
      tenderAmountMinor,
      String(exchangeRateToOrder),
      baseCurrency,
      baseAmountMinor,
      exchangeRateToBase == null ? null : String(exchangeRateToBase)
    )]);
    if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return null;
    return this.getSaleOrder(payment.orderId);
  }
  async saveCreditPayments(payments) {
    if (!Array.isArray(payments) || payments.length < 2 || payments.length > 5) {
      throw new TypeError("Between two and five validated credit payments are required");
    }
    const orderId = String(payments[0]?.orderId ?? "");
    const existingOrder = await this.getSaleOrder(orderId);
    const fallbackCurrency = String(existingOrder?.currency ?? "NIO").toUpperCase();
    const normalized = payments.map((payment) => ({
      ...payment,
      tenderCurrency: String(payment.tenderCurrency ?? fallbackCurrency).toUpperCase(),
      tenderAmountMinor: payment.tenderAmountMinor ?? payment.amountMinor,
      exchangeRateToOrder: Number(payment.exchangeRateToOrder ?? 1),
      baseCurrency: payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase(),
      baseAmountMinor: payment.baseAmountMinor ?? null,
      exchangeRateToBase: payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase)
    }));
    const totalMinor = normalized.reduce((sum, payment) => sum + Number(payment?.amountMinor ?? 0), 0);
    const baseCurrency = normalized[0]?.baseCurrency ?? null;
    if (!orderId || !Number.isSafeInteger(totalMinor) || totalMinor <= 0 || normalized.some((payment) => !payment?.id || String(payment.orderId) !== orderId || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 || !Number.isSafeInteger(payment.tenderAmountMinor) || payment.tenderAmountMinor <= 0 || !Number.isFinite(payment.exchangeRateToOrder) || payment.exchangeRateToOrder <= 0 || payment.baseCurrency !== baseCurrency || payment.baseAmountMinor !== null && (!Number.isSafeInteger(payment.baseAmountMinor) || payment.baseAmountMinor < 0) || payment.exchangeRateToBase !== null && (!Number.isFinite(payment.exchangeRateToBase) || payment.exchangeRateToBase <= 0) || !["cash", "transfer", "card", "other"].includes(payment.method) || !payment.paidAt || !payment.createdAt)) {
      throw new TypeError("Validated split credit payments are required");
    }
    const baseTotalMinor = normalized.every((payment) => payment.baseAmountMinor !== null) ? normalized.reduce((sum, payment) => sum + payment.baseAmountMinor, 0) : null;
    if (baseTotalMinor !== null && !Number.isSafeInteger(baseTotalMinor)) {
      throw new TypeError("The base-currency payment total is outside the supported range");
    }
    const paymentRows = normalized.map(() => "(?, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const values = normalized.flatMap((payment) => [
      payment.id,
      payment.amountMinor,
      payment.method,
      payment.paidAt,
      payment.createdAt,
      payment.tenderCurrency,
      payment.tenderAmountMinor,
      String(payment.exchangeRateToOrder),
      payment.baseCurrency,
      payment.baseAmountMinor,
      payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase)
    ]);
    const results = await this.db.batch([this.db.prepare(`
      WITH updated AS (
        UPDATE sales_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
            base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
              THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
        WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
        RETURNING id
      ),
      payment_rows (id, amount_minor, payment_method, payment_kind, paid_at, created_at,
        tender_currency_code, tender_amount_minor, exchange_rate_to_order,
        base_currency_code, base_amount_minor, exchange_rate_to_base) AS (
        VALUES ${paymentRows}
      )
      INSERT INTO sales_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
         tender_currency_code, tender_amount_minor, exchange_rate_to_order,
         base_currency_code, base_amount_minor, exchange_rate_to_base)
      SELECT p.id, updated.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at, p.created_at,
        p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
        p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base
      FROM payment_rows p CROSS JOIN updated
      RETURNING id
    `).bind(
      totalMinor,
      totalMinor,
      baseCurrency,
      baseTotalMinor,
      baseTotalMinor,
      orderId,
      totalMinor,
      ...values
    )]);
    if (Number(results?.[0]?.meta?.changes ?? 0) !== normalized.length) return null;
    return this.getSaleOrder(orderId);
  }
  async listSaleOrderPayments(orderId) {
    const rows = await this.queryAll(`
      SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at,
        p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
        p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base,
        o.currency_code AS order_currency_code, order_currency.minor_unit AS order_minor_unit,
        tender_currency.minor_unit AS tender_minor_unit,
        base_currency.minor_unit AS base_minor_unit
      FROM sales_order_payments p
      JOIN sales_orders o ON o.id = p.order_id
      JOIN currencies order_currency ON order_currency.code = o.currency_code
      JOIN currencies tender_currency ON tender_currency.code = p.tender_currency_code
      LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
      WHERE p.order_id = ?
      ORDER BY p.paid_at DESC, p.created_at DESC
    `, [String(orderId)]);
    return rows.map((row) => ({
      id: String(row.id),
      amount: Number(row.tender_amount_minor) / 10 ** (Number.isInteger(row.tender_minor_unit) ? row.tender_minor_unit : 2),
      currency: row.tender_currency_code,
      appliedAmount: Number(row.amount_minor) / 10 ** (Number.isInteger(row.order_minor_unit) ? row.order_minor_unit : 2),
      appliedCurrency: row.order_currency_code,
      exchangeRateToOrder: Number(row.exchange_rate_to_order),
      baseAmount: row.base_amount_minor == null ? null : Number(row.base_amount_minor) / 10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2),
      baseCurrency: row.base_currency_code == null ? null : row.base_currency_code,
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      paymentMethod: row.payment_method,
      paymentKind: row.payment_kind,
      paidAt: String(row.paid_at)
    }));
  }
  async getSaleOrder(orderId) {
    const orders = await this.listSaleOrders({ orderId, limit: 1 });
    return orders[0] ?? null;
  }
  async listSaleOrders({ paymentType = null, orderId = null, customerId = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 500) : 100;
    const clauses = [];
    const values = [];
    if (paymentType) {
      if (!["cash", "credit"].includes(paymentType)) throw new TypeError("Invalid sale order payment type");
      clauses.push("o.payment_type = ?");
      values.push(paymentType);
    }
    if (orderId) {
      clauses.push("o.id = ?");
      values.push(String(orderId));
    }
    if (customerId) {
      clauses.push("o.customer_id = ?");
      values.push(String(customerId));
    }
    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    values.push(safeLimit);
    const rows = await this.queryAll(`
      SELECT o.id, o.customer_id, c.full_name AS customer_name, o.currency_code,
        o.payment_type, o.subtotal_minor, o.discount_minor, o.total_minor, o.paid_minor,
        o.balance_minor, o.extra_expense_minor, o.due_date, o.sold_at, o.notes, o.is_historical, o.created_at,
        o.base_currency_code, o.base_exchange_rate, o.base_subtotal_minor, o.base_discount_minor,
        o.base_total_minor, o.base_extra_expense_minor, o.base_received_minor,
        COUNT(DISTINCT i.id) AS item_count, COUNT(i.base_unit_cost_minor) AS base_cost_item_count,
        COALESCE(SUM(i.quantity * i.base_unit_cost_minor),0) AS base_cost_minor,
        COALESCE(SUM(i.quantity),0) AS units,
        COALESCE(STRING_AGG(i.product_name || ' \xD7 ' || i.quantity::text, ', ' ORDER BY i.product_name), '') AS products,
        COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor
      FROM sales_orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      LEFT JOIN sales_order_items i ON i.order_id = o.id
      ${where}
      GROUP BY o.id, c.full_name
      ORDER BY o.sold_at DESC, o.created_at DESC
      LIMIT ?
    `, values);
    const currencies = new Map((await this.listEnabledCurrencies()).map((item) => [item.code, item]));
    return rows.map((row) => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      const baseScale = 10 ** (currencies.get(row.base_currency_code)?.minorUnit ?? 2);
      const total = Number(row.total_minor) / scale;
      const cost = Number(row.cost_minor) / scale;
      const expenses = Number(row.extra_expense_minor) / scale;
      return {
        id: String(row.id),
        orderId: String(row.id),
        customerId: row.customer_id == null ? null : String(row.customer_id),
        customerName: row.customer_name == null ? "" : String(row.customer_name),
        currency: row.currency_code,
        paymentType: row.payment_type,
        isHistorical: row.is_historical === true || Number(row.is_historical) === 1,
        subtotal: Number(row.subtotal_minor) / scale,
        discount: Number(row.discount_minor) / scale,
        total,
        paid: Number(row.paid_minor) / scale,
        balance: Number(row.balance_minor) / scale,
        baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
        baseExchangeRate: row.base_exchange_rate == null ? null : Number(row.base_exchange_rate),
        baseSubtotal: row.base_subtotal_minor == null ? null : Number(row.base_subtotal_minor) / baseScale,
        baseDiscount: row.base_discount_minor == null ? null : Number(row.base_discount_minor) / baseScale,
        baseTotal: row.base_total_minor == null ? null : Number(row.base_total_minor) / baseScale,
        baseExtraExpense: row.base_extra_expense_minor == null ? null : Number(row.base_extra_expense_minor) / baseScale,
        baseReceived: row.base_received_minor == null ? null : Number(row.base_received_minor) / baseScale,
        baseCost: row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count) ? null : Number(row.base_cost_minor) / baseScale,
        baseNetProfit: row.base_total_minor == null || row.base_extra_expense_minor == null || row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count) ? null : (Number(row.base_total_minor) - Number(row.base_cost_minor) - Number(row.base_extra_expense_minor)) / baseScale,
        totalRevenue: total,
        totalCost: cost,
        extraExpense: expenses,
        netProfit: total - cost - expenses,
        dueDate: row.due_date == null ? null : String(row.due_date),
        soldAt: String(row.sold_at),
        notes: String(row.notes ?? ""),
        itemCount: Number(row.item_count),
        quantity: Number(row.units),
        productName: String(row.products || "Venta sin art\xEDculos"),
        stockDeducted: false,
        isCredit: row.payment_type === "credit"
      };
    });
  }
  async getCreditSummary() {
    const rows = await this.queryAll(`
      SELECT currency_code, COUNT(*) AS order_count,
        COALESCE(SUM(total_minor),0) AS credit_sold_minor,
        COALESCE(SUM(paid_minor),0) AS collected_minor,
        COALESCE(SUM(balance_minor),0) AS outstanding_minor,
        COUNT(*) FILTER (WHERE balance_minor > 0) AS open_orders,
        COUNT(*) FILTER (WHERE balance_minor > 0 AND due_date < CURRENT_DATE::text) AS overdue_orders
      FROM sales_orders
      WHERE payment_type = 'credit'
      GROUP BY currency_code
      ORDER BY currency_code
    `);
    const currencies = new Map((await this.listEnabledCurrencies()).map((item) => [item.code, item]));
    return rows.map((row) => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        currency: row.currency_code,
        orderCount: Number(row.order_count),
        creditSold: Number(row.credit_sold_minor) / scale,
        collected: Number(row.collected_minor) / scale,
        outstanding: Number(row.outstanding_minor) / scale,
        openOrders: Number(row.open_orders),
        overdueOrders: Number(row.overdue_orders)
      };
    });
  }
  async listSales() {
    const [legacyRows, orderRows] = await Promise.all([
      this.queryAll(`SELECT id, product_id, product_name, quantity, currency_code,
        unit_sale_minor, unit_cost_minor, extra_expense_minor, sold_at, notes, stock_deducted
        FROM sales ORDER BY sold_at DESC, created_at DESC`),
      this.listSaleOrders({ limit: 500 })
    ]);
    const currencies = new Map((await this.listEnabledCurrencies()).map((item) => [item.code, item]));
    const legacy = legacyRows.map((row) => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        id: String(row.id),
        productId: row.product_id == null ? null : String(row.product_id),
        productName: row.product_name,
        quantity: Number(row.quantity),
        currency: row.currency_code,
        unitSalePrice: Number(row.unit_sale_minor) / scale,
        unitCost: Number(row.unit_cost_minor) / scale,
        totalRevenue: Number(row.unit_sale_minor) * Number(row.quantity) / scale,
        totalCost: Number(row.unit_cost_minor) * Number(row.quantity) / scale,
        extraExpense: Number(row.extra_expense_minor) / scale,
        stockDeducted: row.stock_deducted === true || row.stock_deducted === 1,
        soldAt: row.sold_at,
        notes: row.notes ?? "",
        isCredit: false
      };
    });
    return [...legacy, ...orderRows].sort((a2, b2) => String(b2.soldAt).localeCompare(String(a2.soldAt)));
  }
  async getSalesSummary({ from = null, to: to2 = null } = {}) {
    const filters = [], values = [];
    if (from) {
      filters.push("sold_at >= ?");
      values.push(from);
    }
    if (to2) {
      filters.push("sold_at <= ?");
      values.push(to2);
    }
    const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
    const rows = await this.queryAll(`
      WITH ledger AS (
        SELECT currency_code, sold_at, quantity AS units,
          quantity * unit_sale_minor AS revenue_minor,
          quantity * unit_cost_minor AS cost_minor,
          extra_expense_minor AS expense_minor,
          quantity * unit_sale_minor AS collected_minor,
          0::bigint AS outstanding_minor
        FROM sales
        UNION ALL
        SELECT o.currency_code, o.sold_at,
          COALESCE(SUM(i.quantity),0) AS units,
          o.total_minor AS revenue_minor,
          COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor,
          o.extra_expense_minor AS expense_minor,
          o.paid_minor AS collected_minor,
          o.balance_minor AS outstanding_minor
        FROM sales_orders o
        LEFT JOIN sales_order_items i ON i.order_id = o.id
        GROUP BY o.id
      )
      SELECT currency_code, COUNT(*) AS sale_count, COALESCE(SUM(units),0) AS units,
        COALESCE(SUM(revenue_minor),0) AS revenue_minor,
        COALESCE(SUM(cost_minor),0) AS cost_minor,
        COALESCE(SUM(expense_minor),0) AS expense_minor,
        COALESCE(SUM(collected_minor),0) AS collected_minor,
        COALESCE(SUM(outstanding_minor),0) AS outstanding_minor
      FROM ledger ${where}
      GROUP BY currency_code ORDER BY currency_code
    `, values);
    const expenseFilters = [], expenseValues = [];
    if (from) {
      expenseFilters.push("expense_date >= ?");
      expenseValues.push(from);
    }
    if (to2) {
      expenseFilters.push("expense_date <= ?");
      expenseValues.push(to2);
    }
    const expenseWhere = expenseFilters.length ? "WHERE " + expenseFilters.join(" AND ") : "";
    const expenseRows = await this.queryAll(`
      SELECT currency_code, COALESCE(SUM(amount_minor),0) AS operating_expense_minor
      FROM operating_expenses ${expenseWhere}
      GROUP BY currency_code ORDER BY currency_code
    `, expenseValues);
    const salesByCurrency = new Map(rows.map((row) => [row.currency_code, row]));
    const expensesByCurrency = new Map(expenseRows.map((row) => [row.currency_code, row]));
    const currencies = new Map((await this.listEnabledCurrencies()).map((item) => [item.code, item]));
    const codes = [.../* @__PURE__ */ new Set([...salesByCurrency.keys(), ...expensesByCurrency.keys()])];
    return codes.map((code) => {
      const row = salesByCurrency.get(code) ?? {};
      const scale = 10 ** (currencies.get(code)?.minorUnit ?? 2);
      const revenue = Number(row.revenue_minor ?? 0) / scale;
      const cost = Number(row.cost_minor ?? 0) / scale;
      const expenses = Number(row.expense_minor ?? 0) / scale;
      const operatingExpenses = Number(expensesByCurrency.get(code)?.operating_expense_minor ?? 0) / scale;
      const collected = Number(row.collected_minor ?? 0) / scale;
      const outstanding = Number(row.outstanding_minor ?? 0) / scale;
      return {
        currency: code,
        saleCount: Number(row.sale_count ?? 0),
        units: Number(row.units ?? 0),
        revenue,
        cost,
        expenses,
        operatingExpenses,
        totalExpenses: expenses + operatingExpenses,
        collected,
        outstanding,
        grossProfit: revenue - cost,
        netProfit: revenue - cost - expenses - operatingExpenses
      };
    });
  }
  async getCashRegisterState() {
    const currencies = await this.listEnabledCurrencies();
    const session = await this.queryFirst(`
      SELECT id, status, opened_at, closed_at, opening_note, closing_note
      FROM cash_register_sessions
      ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, opened_at DESC
      LIMIT 1
    `);
    if (!session) return { currencies, session: null, cashMovements: [] };
    const balanceRows = await this.queryAll(`
      SELECT b.currency_code, b.opening_minor, b.closing_minor,
        b.expected_minor, b.difference_minor, c.minor_unit, c.name AS currency_name
      FROM cash_register_session_balances b
      JOIN currencies c ON c.code = b.currency_code
      WHERE b.session_id = ?
      ORDER BY b.currency_code
    `, [String(session.id)]);
    const nowValue = this.clock();
    const until = session.closed_at ?? (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const eventRows = await this.queryAll(`
      WITH cash_events AS (
        SELECT 'sale'::text AS source, 'inflow'::text AS direction,
          p.tender_currency_code AS currency_code, p.tender_amount_minor AS amount_minor
        FROM sales_order_payments p
        WHERE p.payment_method = 'cash'
          AND p.created_at::timestamptz > ?::timestamptz
          AND p.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'purchase', 'outflow', po.currency_code, pp.amount_minor
        FROM purchase_order_payments pp
        JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.payment_method = 'cash'
          AND pp.created_at::timestamptz > ?::timestamptz
          AND pp.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'operating_expense', 'outflow', e.currency_code, e.amount_minor
        FROM operating_expenses e
        WHERE e.payment_method = 'cash'
          AND e.created_at::timestamptz > ?::timestamptz
          AND e.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'manual', m.direction, m.currency_code, m.amount_minor
        FROM cash_register_movements m
        WHERE m.session_id = ?
          AND m.created_at::timestamptz > ?::timestamptz
          AND m.created_at::timestamptz <= ?::timestamptz
      )
      SELECT source, direction, currency_code,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor
      FROM cash_events
      GROUP BY source, direction, currency_code
      ORDER BY currency_code, source, direction
    `, [
      String(session.opened_at),
      until,
      String(session.opened_at),
      until,
      String(session.opened_at),
      until,
      String(session.id),
      String(session.opened_at),
      until
    ]);
    const currencyMap = new Map(currencies.map((item) => [item.code, item]));
    const balances = balanceRows.map((row) => {
      const minorUnit = Number.isInteger(row.minor_unit) ? row.minor_unit : 2;
      const scale = 10 ** minorUnit;
      const openingMinor = Number(row.opening_minor);
      const events = eventRows.filter((event) => event.currency_code === row.currency_code);
      const inflowMinor = events.filter((event) => event.direction === "inflow").reduce((sum, event) => sum + Number(event.amount_minor), 0);
      const outflowMinor = events.filter((event) => event.direction === "outflow").reduce((sum, event) => sum + Number(event.amount_minor), 0);
      const calculatedExpected = openingMinor + inflowMinor - outflowMinor;
      const expectedMinor = row.expected_minor == null ? calculatedExpected : Number(row.expected_minor);
      return {
        currency: String(row.currency_code),
        currencyName: String(row.currency_name),
        minorUnit,
        opening: openingMinor / scale,
        cashIn: inflowMinor / scale,
        cashOut: outflowMinor / scale,
        expected: expectedMinor / scale,
        closing: row.closing_minor == null ? null : Number(row.closing_minor) / scale,
        difference: row.difference_minor == null ? null : Number(row.difference_minor) / scale,
        openingMinor,
        expectedMinor,
        closingMinor: row.closing_minor == null ? null : Number(row.closing_minor),
        differenceMinor: row.difference_minor == null ? null : Number(row.difference_minor)
      };
    });
    return {
      currencies,
      session: {
        id: String(session.id),
        status: String(session.status),
        openedAt: String(session.opened_at),
        closedAt: session.closed_at == null ? null : String(session.closed_at),
        openingNote: String(session.opening_note ?? ""),
        closingNote: String(session.closing_note ?? ""),
        balances
      },
      cashMovements: eventRows.map((row) => {
        const currency = currencyMap.get(row.currency_code);
        const scale = 10 ** (currency?.minorUnit ?? 2);
        return {
          source: String(row.source),
          direction: String(row.direction),
          currency: String(row.currency_code),
          eventCount: Number(row.event_count ?? 0),
          amount: Number(row.amount_minor ?? 0) / scale
        };
      })
    };
  }
  async openCashRegisterSession(session) {
    if (!session?.id || !Array.isArray(session.openingBalances) || session.openingBalances.length === 0) {
      throw new TypeError("A validated cash register opening is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH opened AS (
        INSERT INTO cash_register_sessions
          (id, status, opened_at, closed_at, opening_note, closing_note, created_at, updated_at)
        VALUES (?, 'open', ?::timestamptz, NULL, ?, '', ?, ?)
        ON CONFLICT DO NOTHING
        RETURNING id
      ), balances AS (
        INSERT INTO cash_register_session_balances (session_id, currency_code, opening_minor)
        SELECT opened.id, balance.currency_code, balance.opening_minor
        FROM opened
        CROSS JOIN jsonb_to_recordset(?::jsonb) AS balance(currency_code text, opening_minor bigint)
        RETURNING session_id
      )
      SELECT id FROM opened
    `, [
      String(session.id),
      now,
      String(session.note ?? ""),
      now,
      now,
      JSON.stringify(session.openingBalances.map((item) => ({
        currency_code: String(item.currency),
        opening_minor: item.amountMinor
      })))
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }
  async closeCashRegisterSession({ id, closingBalances, note = "" } = {}) {
    if (!id || !Array.isArray(closingBalances) || closingBalances.length === 0) {
      throw new TypeError("A validated cash register closing is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH closed AS (
        UPDATE cash_register_sessions
        SET status = 'closed', closed_at = ?::timestamptz,
            closing_note = ?, updated_at = ?
        WHERE id = ? AND status = 'open'
        RETURNING id, opened_at, closed_at
      ), counted AS (
        SELECT currency_code, closing_minor
        FROM jsonb_to_recordset(?::jsonb) AS counts(currency_code text, closing_minor bigint)
      ), cash_events AS (
        SELECT 'inflow'::text AS direction, p.tender_currency_code AS currency_code,
          p.tender_amount_minor AS amount_minor
        FROM closed c
        JOIN sales_order_payments p
          ON p.created_at::timestamptz > c.opened_at
         AND p.created_at::timestamptz <= c.closed_at
        WHERE p.payment_method = 'cash'
        UNION ALL
        SELECT 'outflow', po.currency_code, pp.amount_minor
        FROM closed c
        JOIN purchase_order_payments pp
          ON pp.created_at::timestamptz > c.opened_at
         AND pp.created_at::timestamptz <= c.closed_at
        JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.payment_method = 'cash'
        UNION ALL
        SELECT 'outflow', e.currency_code, e.amount_minor
        FROM closed c
        JOIN operating_expenses e
          ON e.created_at::timestamptz > c.opened_at
         AND e.created_at::timestamptz <= c.closed_at
        WHERE e.payment_method = 'cash'
        UNION ALL
        SELECT m.direction, m.currency_code, m.amount_minor
        FROM closed c
        JOIN cash_register_movements m
          ON m.session_id = c.id
         AND m.created_at::timestamptz > c.opened_at
         AND m.created_at::timestamptz <= c.closed_at
      ), totals AS (
        SELECT currency_code,
          COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount_minor ELSE -amount_minor END),0)::bigint AS net_minor
        FROM cash_events
        GROUP BY currency_code
      ), calculated AS (
        SELECT b.session_id, b.currency_code, b.opening_minor,
          counted.closing_minor,
          (b.opening_minor + COALESCE(totals.net_minor,0))::bigint AS expected_minor
        FROM cash_register_session_balances b
        JOIN closed c ON c.id = b.session_id
        JOIN counted ON counted.currency_code = b.currency_code
        LEFT JOIN totals ON totals.currency_code = b.currency_code
      ), updated AS (
        UPDATE cash_register_session_balances b
        SET closing_minor = calculated.closing_minor,
            expected_minor = calculated.expected_minor,
            difference_minor = calculated.closing_minor - calculated.expected_minor
        FROM calculated
        WHERE b.session_id = calculated.session_id
          AND b.currency_code = calculated.currency_code
        RETURNING b.session_id
      )
      SELECT id FROM closed
    `, [
      now,
      String(note),
      now,
      String(id),
      JSON.stringify(closingBalances.map((item) => ({
        currency_code: String(item.currency),
        closing_minor: item.amountMinor
      })))
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }
  async createCashRegisterMovement(movement) {
    if (!movement?.id || !["inflow", "outflow"].includes(movement.direction) || !movement.currency || !Number.isSafeInteger(movement.amountMinor) || movement.amountMinor <= 0 || !movement.reason) {
      throw new TypeError("A validated manual cash movement is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH opened AS (
        SELECT id FROM cash_register_sessions WHERE status = 'open'
      ), inserted AS (
        INSERT INTO cash_register_movements
          (id, session_id, direction, currency_code, amount_minor, reason, notes, created_at)
        SELECT ?, opened.id, ?, ?, ?, ?, ?, ?
        FROM opened
        RETURNING id
      )
      SELECT id FROM inserted
    `, [
      String(movement.id),
      String(movement.direction),
      String(movement.currency),
      movement.amountMinor,
      String(movement.reason),
      String(movement.notes ?? ""),
      now
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }
  async getFinancialReconciliation({ from = null, to: to2 = null } = {}) {
    const settings = await this.getCurrencySettings();
    const baseCurrency = String(settings?.baseCurrency ?? "NIO");
    const enabled = await this.listEnabledCurrencies();
    const currencyMap = new Map(enabled.map((item) => [item.code, item]));
    const baseScale = 10 ** (currencyMap.get(baseCurrency)?.minorUnit ?? 2);
    const dateFilters = /* @__PURE__ */ __name((column, values = []) => {
      const clauses = [];
      if (from) {
        clauses.push(column + " >= ?");
        values.push(from);
      }
      if (to2) {
        clauses.push(column + " <= ?");
        values.push(to2);
      }
      return { sql: clauses.length ? " AND " + clauses.join(" AND ") : "", values };
    }, "dateFilters");
    const salesRange = dateFilters("o.sold_at");
    const salesRows = await this.queryAll(`
      WITH item_totals AS (
        SELECT i.order_id, COUNT(*)::integer AS item_count,
          COUNT(*) FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL)::integer AS base_cost_count,
          COALESCE(SUM(i.quantity * i.base_unit_cost_minor)
            FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL), 0)::bigint AS cost_minor
        FROM sales_order_items i GROUP BY i.order_id
      ),
      payment_totals AS (
        SELECT p.order_id, COUNT(*)::integer AS payment_count,
          COUNT(*) FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL)::integer AS base_payment_count,
          COALESCE(SUM(p.base_amount_minor)
            FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL), 0)::bigint AS collected_minor
        FROM sales_order_payments p GROUP BY p.order_id
      )
      SELECT COUNT(*)::integer AS order_count,
        COALESCE(SUM(o.base_total_minor),0)::bigint AS revenue_minor,
        COALESCE(SUM(i.cost_minor),0)::bigint AS cost_minor,
        COALESCE(SUM(o.base_extra_expense_minor),0)::bigint AS selling_expense_minor,
        COALESCE(SUM(COALESCE(p.collected_minor,0)),0)::bigint AS collected_minor,
        COALESCE(SUM(o.base_total_minor - COALESCE(p.collected_minor,0)),0)::bigint AS outstanding_minor
      FROM sales_orders o
      JOIN item_totals i ON i.order_id = o.id
      LEFT JOIN payment_totals p ON p.order_id = o.id
      WHERE o.base_currency_code = ? AND o.base_total_minor IS NOT NULL
        AND o.base_extra_expense_minor IS NOT NULL
        AND i.item_count > 0 AND i.item_count = i.base_cost_count
        AND COALESCE(p.payment_count,0) = COALESCE(p.base_payment_count,0)
        ${salesRange.sql}
    `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...salesRange.values]);
    const expenseRange = dateFilters("expense_date", [baseCurrency]);
    const expenseRows = await this.queryAll(`
      SELECT COALESCE(SUM(base_amount_minor),0)::bigint AS operating_expense_minor,
        COUNT(*)::integer AS included_count
      FROM operating_expenses
      WHERE base_currency_code = ? AND base_amount_minor IS NOT NULL
        ${expenseRange.sql}
    `, expenseRange.values);
    const cashDate = dateFilters("event_date");
    const cashRows = await this.queryAll(`
      WITH cash_events AS (
        SELECT 'inflow'::text AS direction, 'sale'::text AS source,
          p.payment_method, p.tender_currency_code AS currency_code,
          p.tender_amount_minor AS amount_minor,
          CASE WHEN p.base_currency_code = ? THEN p.base_amount_minor ELSE NULL END AS base_amount_minor,
          CASE WHEN p.base_currency_code = ? THEN p.base_currency_code ELSE NULL END AS base_currency_code,
          p.paid_at::date AS event_date
        FROM sales_order_payments p
        UNION ALL
        SELECT 'outflow', 'purchase', pp.payment_method, po.currency_code,
          pp.amount_minor,
          CASE WHEN pp.base_currency_code = ? THEN pp.base_amount_minor ELSE NULL END,
          CASE WHEN pp.base_currency_code = ? THEN pp.base_currency_code ELSE NULL END,
          pp.paid_at::date
        FROM purchase_order_payments pp
        JOIN purchase_orders po ON po.id = pp.order_id
        UNION ALL
        SELECT 'outflow', 'operating_expense', e.payment_method, e.currency_code,
          e.amount_minor,
          CASE WHEN e.base_currency_code = ? THEN e.base_amount_minor ELSE NULL END,
          CASE WHEN e.base_currency_code = ? THEN e.base_currency_code ELSE NULL END,
          e.expense_date::date
        FROM operating_expenses e
      )
      SELECT direction, source, payment_method, currency_code, base_currency_code,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
        SUM(base_amount_minor)::bigint AS base_amount_minor,
        COUNT(*) FILTER (WHERE base_amount_minor IS NULL)::integer AS unconverted_count
      FROM cash_events
      WHERE 1=1 ${cashDate.sql}
      GROUP BY direction, source, payment_method, currency_code, base_currency_code
      ORDER BY direction, source, currency_code, payment_method
    `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...cashDate.values]);
    const reconciliationRangeSales = dateFilters("o.sold_at", [baseCurrency]);
    const reconciliationSales = await this.queryAll(`
      WITH payment_totals AS (
        SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
        FROM sales_order_payments GROUP BY order_id
      )
      SELECT 'sales'::text AS source, o.currency_code,
        COUNT(*)::integer AS order_count,
        COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> o.paid_minor)::integer AS mismatch_count,
        COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - o.paid_minor)),0)::bigint AS difference_minor
      FROM sales_orders o LEFT JOIN payment_totals p ON p.order_id = o.id
      WHERE o.base_currency_code = ? ${reconciliationRangeSales.sql}
      GROUP BY o.currency_code
    `, reconciliationRangeSales.values);
    const reconciliationRangePurchases = dateFilters("po.purchased_at", [baseCurrency]);
    const reconciliationPurchases = await this.queryAll(`
      WITH payment_totals AS (
        SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
        FROM purchase_order_payments GROUP BY order_id
      )
      SELECT 'purchases'::text AS source, po.currency_code,
        COUNT(*)::integer AS order_count,
        COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> po.paid_minor)::integer AS mismatch_count,
        COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - po.paid_minor)),0)::bigint AS difference_minor
      FROM purchase_orders po LEFT JOIN payment_totals p ON p.order_id = po.id
      WHERE po.base_currency_code = ? ${reconciliationRangePurchases.sql}
      GROUP BY po.currency_code
    `, reconciliationRangePurchases.values);
    const unconvertedRangeSales = dateFilters("sold_at");
    const unconvertedRangePurchases = dateFilters("purchased_at");
    const unconvertedRangeExpenses = dateFilters("expense_date");
    const unconvertedRows = await this.queryAll(`
      SELECT
        (SELECT COUNT(*) FROM sales WHERE 1=1 ${unconvertedRangeSales.sql})::integer AS legacy_sales,
        (SELECT COUNT(*) FROM sales_orders o WHERE (o.base_currency_code IS NULL OR o.base_currency_code <> ?)
          ${dateFilters("o.sold_at").sql})::integer AS sales_orders,
        (SELECT COUNT(*) FROM purchase_orders po WHERE (po.base_currency_code IS NULL OR po.base_currency_code <> ?)
          ${unconvertedRangePurchases.sql})::integer AS purchases,
        (SELECT COUNT(*) FROM operating_expenses e WHERE (e.base_currency_code IS NULL OR e.base_currency_code <> ?)
          ${unconvertedRangeExpenses.sql})::integer AS operating_expenses,
        (SELECT COUNT(*) FROM sales_order_payments p WHERE
          (p.base_currency_code IS NULL OR p.base_currency_code <> ?)
          ${dateFilters("p.paid_at").sql})::integer AS sales_payments,
        (SELECT COUNT(*) FROM purchase_order_payments pp WHERE
          (pp.base_currency_code IS NULL OR pp.base_currency_code <> ?)
          ${dateFilters("pp.paid_at").sql})::integer AS purchase_payments
    `, [
      ...unconvertedRangeSales.values,
      baseCurrency,
      ...dateFilters("o.sold_at").values,
      baseCurrency,
      ...unconvertedRangePurchases.values,
      baseCurrency,
      ...unconvertedRangeExpenses.values,
      baseCurrency,
      ...dateFilters("p.paid_at").values,
      baseCurrency,
      ...dateFilters("pp.paid_at").values
    ]);
    const rateRows = await this.queryAll(`
      SELECT source, event_date, currency_code, base_currency_code, exchange_rate,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
        COALESCE(SUM(base_amount_minor),0)::bigint AS base_amount_minor
      FROM (
        SELECT 'sale invoice'::text AS source, o.sold_at::date AS event_date,
          o.currency_code, o.base_currency_code, o.base_exchange_rate AS exchange_rate,
          o.total_minor AS amount_minor, o.base_total_minor AS base_amount_minor
        FROM sales_orders o
        WHERE o.base_currency_code IS NOT NULL AND o.base_exchange_rate IS NOT NULL
          AND o.base_total_minor IS NOT NULL
        UNION ALL
        SELECT 'sale collection', p.paid_at::date, p.tender_currency_code, p.base_currency_code,
          p.exchange_rate_to_base, p.tender_amount_minor, p.base_amount_minor
        FROM sales_order_payments p
        WHERE p.base_currency_code IS NOT NULL AND p.exchange_rate_to_base IS NOT NULL
          AND p.base_amount_minor IS NOT NULL
        UNION ALL
        SELECT 'purchase invoice', po.purchased_at::date, po.currency_code, po.base_currency_code,
          po.exchange_rate, po.total_minor, po.base_total_minor
        FROM purchase_orders po
        WHERE po.base_currency_code IS NOT NULL AND po.exchange_rate IS NOT NULL
          AND po.base_total_minor IS NOT NULL
        UNION ALL
        SELECT 'purchase payment', pp.paid_at::date, po.currency_code, pp.base_currency_code,
          pp.exchange_rate_to_base, pp.amount_minor, pp.base_amount_minor
        FROM purchase_order_payments pp JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.base_currency_code IS NOT NULL AND pp.exchange_rate_to_base IS NOT NULL
          AND pp.base_amount_minor IS NOT NULL
        UNION ALL
        SELECT 'operating expense', e.expense_date::date, e.currency_code, e.base_currency_code,
          e.exchange_rate_to_base, e.amount_minor, e.base_amount_minor
        FROM operating_expenses e
        WHERE e.base_currency_code IS NOT NULL AND e.exchange_rate_to_base IS NOT NULL
          AND e.base_amount_minor IS NOT NULL
      ) snapshots
      WHERE 1=1 ${dateFilters("event_date").sql}
      GROUP BY source, event_date, currency_code, base_currency_code, exchange_rate
      ORDER BY event_date DESC, source, currency_code
      LIMIT 100
    `, dateFilters("event_date").values);
    const summary = salesRows[0] ?? {};
    const expenses = Number(expenseRows[0]?.operating_expense_minor ?? 0);
    const reconciliation = [...reconciliationSales, ...reconciliationPurchases].map((row) => {
      const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
      return {
        source: row.source,
        currency: row.currency_code,
        orderCount: Number(row.order_count ?? 0),
        mismatchCount: Number(row.mismatch_count ?? 0),
        difference: Number(row.difference_minor ?? 0) / scale
      };
    });
    const cashMovements = cashRows.map((row) => {
      const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
      return {
        direction: row.direction,
        source: row.source,
        paymentMethod: row.payment_method,
        currency: row.currency_code,
        eventCount: Number(row.event_count ?? 0),
        amount: Number(row.amount_minor ?? 0) / scale,
        baseCurrency: row.base_currency_code ?? null,
        baseAmount: row.base_amount_minor == null ? null : Number(row.base_amount_minor) / baseScale,
        unconvertedCount: Number(row.unconverted_count ?? 0)
      };
    });
    const rateAudit = rateRows.map((row) => ({
      source: String(row.source),
      date: String(row.event_date),
      currency: String(row.currency_code),
      baseCurrency: String(row.base_currency_code),
      exchangeRate: Number(row.exchange_rate),
      amount: Number(row.amount_minor ?? 0) / 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2),
      baseAmount: Number(row.base_amount_minor ?? 0) / 10 ** (currencyMap.get(row.base_currency_code)?.minorUnit ?? 2),
      eventCount: Number(row.event_count ?? 0)
    }));
    const missing = unconvertedRows[0] ?? {};
    const unconverted = {
      legacySales: Number(missing.legacy_sales ?? 0),
      salesOrders: Number(missing.sales_orders ?? 0),
      purchases: Number(missing.purchases ?? 0),
      operatingExpenses: Number(missing.operating_expenses ?? 0),
      salesPayments: Number(missing.sales_payments ?? 0),
      purchasePayments: Number(missing.purchase_payments ?? 0)
    };
    return {
      baseCurrency,
      exchangeRate: settings?.usdToNioRate ?? null,
      summary: {
        saleOrderCount: Number(summary.order_count ?? 0),
        revenue: Number(summary.revenue_minor ?? 0) / baseScale,
        collected: Number(summary.collected_minor ?? 0) / baseScale,
        outstanding: Number(summary.outstanding_minor ?? 0) / baseScale,
        cost: Number(summary.cost_minor ?? 0) / baseScale,
        sellingExpenses: Number(summary.selling_expense_minor ?? 0) / baseScale,
        operatingExpenses: expenses / baseScale,
        grossProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0)) / baseScale,
        netProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0) - Number(summary.selling_expense_minor ?? 0)) / baseScale - expenses / baseScale
      },
      cashMovements,
      reconciliation,
      rateAudit,
      unconverted
    };
  }
  async deleteSale(saleId) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH removed AS (
        DELETE FROM sales WHERE id = ?
        RETURNING product_id, product_name, quantity, stock_deducted
      ),
      restored AS (
        UPDATE products
        SET stock_quantity = products.stock_quantity + removed.quantity
        FROM removed
        WHERE products.id = removed.product_id AND removed.stock_deducted = 1
        RETURNING products.id, products.name, products.stock_quantity
      ),
      movement AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT ?, restored.id, restored.name, 'sale_reversal', removed.quantity,
          restored.stock_quantity - removed.quantity, restored.stock_quantity,
          'Reintegro por anulaci\xF3n de venta', ?, ?
        FROM restored
        JOIN removed ON removed.product_id = restored.id
        RETURNING id
      )
      SELECT COUNT(*)::integer AS deleted_count FROM removed
    `, [
      String(saleId),
      "stock-sale-reversal-" + globalThis.crypto.randomUUID(),
      String(saleId),
      now
    ]);
    return Number(row?.deleted_count ?? 0) > 0;
  }
  async listOperatingExpenses({ from = null, to: to2 = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
    const filters = [], values = [];
    if (from) {
      filters.push("e.expense_date >= ?");
      values.push(from);
    }
    if (to2) {
      filters.push("e.expense_date <= ?");
      values.push(to2);
    }
    const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
    const rows = await this.queryAll(`
      SELECT e.id, e.description, e.category, e.currency_code, e.amount_minor,
        e.payment_method, e.base_currency_code, e.base_amount_minor, e.exchange_rate_to_base,
        e.expense_date, e.notes, e.created_at, c.minor_unit,
        base_currency.minor_unit AS base_minor_unit
      FROM operating_expenses e
      JOIN currencies c ON c.code = e.currency_code
      LEFT JOIN currencies base_currency ON base_currency.code = e.base_currency_code
      ${where}
      ORDER BY e.expense_date DESC, e.created_at DESC, e.id DESC
      LIMIT ?
    `, [...values, safeLimit]);
    return rows.map((row) => ({
      id: String(row.id),
      description: String(row.description),
      category: String(row.category),
      currency: String(row.currency_code),
      amount: Number(row.amount_minor) / 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2),
      paymentMethod: String(row.payment_method ?? "other"),
      baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
      baseAmount: row.base_amount_minor == null ? null : Number(row.base_amount_minor) / 10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2),
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      expenseDate: String(row.expense_date),
      notes: String(row.notes ?? ""),
      createdAt: String(row.created_at ?? "")
    }));
  }
  async createOperatingExpense(expense) {
    if (!expense?.id || !expense?.description || !expense?.currency || !Number.isSafeInteger(expense.amountMinor) || expense.amountMinor <= 0 || !["cash", "transfer", "card", "other"].includes(expense.paymentMethod) || !expense.baseCurrency || !Number.isSafeInteger(expense.baseAmountMinor) || expense.baseAmountMinor < 0 || !Number.isFinite(expense.exchangeRateToBase) || expense.exchangeRateToBase <= 0) {
      throw new TypeError("A validated operating expense with accounting snapshot is required");
    }
    const timestampValue = this.clock();
    const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
    await this.queryRun(`
      INSERT INTO operating_expenses
        (id, description, category, currency_code, amount_minor, payment_method,
         base_currency_code, base_amount_minor, exchange_rate_to_base,
         expense_date, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      String(expense.id),
      String(expense.description),
      String(expense.category),
      String(expense.currency),
      expense.amountMinor,
      String(expense.paymentMethod),
      String(expense.baseCurrency),
      expense.baseAmountMinor,
      String(expense.exchangeRateToBase),
      String(expense.expenseDate),
      String(expense.notes ?? ""),
      createdAt
    ]);
    return (await this.listOperatingExpenses({ limit: 300 })).find((item) => item.id === String(expense.id)) ?? null;
  }
  async deleteOperatingExpense(expenseId) {
    const row = await this.queryFirst("DELETE FROM operating_expenses WHERE id = ? RETURNING id", [String(expenseId)]);
    return Boolean(row?.id);
  }
  async listSuppliers() {
    const rows = await this.queryAll(`
      SELECT s.id, s.name, s.contact_name, s.phone, s.email, s.country, s.city,
        s.supplier_type, s.currency_code, s.payment_terms, s.notes, s.is_active,
        s.created_at, s.updated_at,
        COUNT(DISTINCT po.id)::integer AS purchase_count
      FROM suppliers s
      LEFT JOIN purchase_orders po ON po.supplier_id = s.id
      GROUP BY s.id
      ORDER BY s.is_active DESC, lower(s.name) ASC, s.id ASC
    `);
    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      contactName: String(row.contact_name ?? ""),
      phone: String(row.phone ?? ""),
      email: String(row.email ?? ""),
      country: String(row.country ?? ""),
      city: String(row.city ?? ""),
      supplierType: String(row.supplier_type ?? "other"),
      currencyCode: String(row.currency_code),
      paymentTerms: String(row.payment_terms ?? ""),
      notes: String(row.notes ?? ""),
      isActive: asBoolean(row.is_active),
      purchaseCount: Number(row.purchase_count ?? 0),
      createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? "")
    }));
  }
  async saveSupplier(supplier) {
    if (!supplier?.id || !supplier?.name || !supplier?.currencyCode) {
      throw new TypeError("A validated supplier record is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(`
      INSERT INTO suppliers
        (id, name, contact_name, phone, email, country, city, supplier_type,
         currency_code, payment_terms, notes, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, contact_name = excluded.contact_name, phone = excluded.phone,
        email = excluded.email, country = excluded.country, city = excluded.city,
        supplier_type = excluded.supplier_type, currency_code = excluded.currency_code,
        payment_terms = excluded.payment_terms, notes = excluded.notes,
        is_active = excluded.is_active, updated_at = excluded.updated_at
    `, [
      String(supplier.id),
      String(supplier.name),
      String(supplier.contactName ?? ""),
      String(supplier.phone ?? ""),
      String(supplier.email ?? ""),
      String(supplier.country ?? "Nicaragua"),
      String(supplier.city ?? ""),
      String(supplier.supplierType ?? "other"),
      String(supplier.currencyCode),
      String(supplier.paymentTerms ?? ""),
      String(supplier.notes ?? ""),
      supplier.isActive === false ? 0 : 1,
      now,
      now
    ]);
    return (await this.listSuppliers()).find((item) => item.id === String(supplier.id)) ?? null;
  }
  async setSupplierActive(supplierId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("Supplier active state must be boolean");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun("UPDATE suppliers SET is_active = ?, updated_at = ? WHERE id = ?", [
      isActive ? 1 : 0,
      now,
      String(supplierId)
    ]);
    return (await this.listSuppliers()).find((item) => item.id === String(supplierId)) ?? null;
  }
  async listPurchases({ supplierId = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 200) : 100;
    const where = supplierId ? "WHERE po.supplier_id = ?" : "";
    const rows = await this.queryAll(`
      SELECT po.id, po.supplier_id, s.name AS supplier_name, po.currency_code,
        po.base_currency_code, po.exchange_rate, po.base_subtotal_minor, po.base_discount_minor,
        po.base_total_minor, po.invoice_number, po.status, po.received_at, po.subtotal_minor, po.discount_minor, po.total_minor,
        po.paid_minor, po.balance_minor, po.due_date, po.purchased_at, po.notes,
        po.created_at, po.updated_at, c.minor_unit, bc.minor_unit AS base_minor_unit,
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', i.id, 'productId', i.product_id, 'productName', i.product_name,
            'quantity', i.quantity, 'unitCostMinor', i.unit_cost_minor,
            'lineTotalMinor', i.line_total_minor, 'unitCostBaseMinor', i.unit_cost_base_minor,
            'lineTotalBaseMinor', i.line_total_base_minor
          ) ORDER BY i.product_name)
          FROM purchase_order_items i WHERE i.order_id = po.id
        ), '[]'::json) AS items_json
      FROM purchase_orders po
      JOIN suppliers s ON s.id = po.supplier_id
      JOIN currencies c ON c.code = po.currency_code
      JOIN currencies bc ON bc.code = po.base_currency_code
      ${where}
      ORDER BY po.purchased_at DESC, po.created_at DESC
      LIMIT ?
    `, supplierId ? [String(supplierId), safeLimit] : [safeLimit]);
    return rows.map((row) => {
      const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
      const baseScale = 10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2);
      const items = Array.isArray(row.items_json) ? row.items_json : parseJson(row.items_json, [], "purchase items");
      return {
        id: String(row.id),
        supplierId: String(row.supplier_id),
        supplierName: String(row.supplier_name),
        currency: String(row.currency_code),
        baseCurrency: String(row.base_currency_code),
        exchangeRate: Number(row.exchange_rate),
        invoiceNumber: String(row.invoice_number ?? ""),
        status: String(row.status),
        receivedAt: row.received_at ?? null,
        subtotal: Number(row.subtotal_minor) / scale,
        discount: Number(row.discount_minor) / scale,
        total: Number(row.total_minor) / scale,
        baseSubtotal: Number(row.base_subtotal_minor) / baseScale,
        baseDiscount: Number(row.base_discount_minor) / baseScale,
        baseTotal: Number(row.base_total_minor) / baseScale,
        paid: Number(row.paid_minor) / scale,
        balance: Number(row.balance_minor) / scale,
        dueDate: row.due_date ?? null,
        purchasedAt: String(row.purchased_at),
        notes: String(row.notes ?? ""),
        items: items.map((item) => ({
          id: String(item.id),
          productId: item.productId == null ? null : String(item.productId),
          productName: String(item.productName ?? ""),
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCostMinor) / scale,
          lineTotal: Number(item.lineTotalMinor) / scale,
          unitCostBase: Number(item.unitCostBaseMinor) / baseScale,
          lineTotalBase: Number(item.lineTotalBaseMinor) / baseScale
        }))
      };
    });
  }
  async listPurchasePayments(orderId) {
    const row = await this.queryFirst(
      "SELECT currency_code FROM purchase_orders WHERE id = ?",
      [String(orderId)]
    );
    if (!row) return null;
    const currency = (await this.listEnabledCurrencies()).find((item) => item.code === row.currency_code);
    const scale = 10 ** (currency?.minorUnit ?? 2);
    const rows = await this.queryAll(`
      SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.base_currency_code,
        p.base_amount_minor, p.exchange_rate_to_base, p.paid_at, p.created_at,
        base_currency.minor_unit AS base_minor_unit
      FROM purchase_order_payments p
      LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
      WHERE p.order_id = ?
      ORDER BY p.paid_at DESC, p.created_at DESC
    `, [String(orderId)]);
    return rows.map((payment) => ({
      id: String(payment.id),
      amount: Number(payment.amount_minor) / scale,
      currency: row.currency_code,
      paymentMethod: String(payment.payment_method),
      paymentKind: String(payment.payment_kind ?? "installment"),
      baseCurrency: payment.base_currency_code == null ? null : String(payment.base_currency_code),
      baseAmount: payment.base_amount_minor == null ? null : Number(payment.base_amount_minor) / 10 ** (Number.isInteger(payment.base_minor_unit) ? payment.base_minor_unit : 2),
      exchangeRateToBase: payment.exchange_rate_to_base == null ? null : Number(payment.exchange_rate_to_base),
      paidAt: String(payment.paid_at),
      createdAt: String(payment.created_at)
    }));
  }
  async getSupplierProfile(supplierId) {
    const supplier = (await this.listSuppliers()).find((item) => item.id === String(supplierId));
    if (!supplier) return null;
    const summaryRows = await this.queryAll(`
      SELECT currency_code, COUNT(*)::integer AS order_count,
        COALESCE(SUM(total_minor), 0) AS purchased_minor,
        COALESCE(SUM(paid_minor), 0) AS paid_minor,
        COALESCE(SUM(balance_minor), 0) AS balance_minor,
        MAX(purchased_at) AS last_purchase_at
      FROM purchase_orders WHERE supplier_id = ?
      GROUP BY currency_code ORDER BY currency_code
    `, [String(supplierId)]);
    const currencies = new Map((await this.listEnabledCurrencies()).map((item) => [item.code, item]));
    const summary = summaryRows.map((row) => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        currency: row.currency_code,
        orderCount: Number(row.order_count),
        purchased: Number(row.purchased_minor) / scale,
        paid: Number(row.paid_minor) / scale,
        outstanding: Number(row.balance_minor) / scale,
        lastPurchaseAt: row.last_purchase_at ?? null
      };
    });
    const purchases = await this.listPurchases({ supplierId, limit: 200 });
    const purchaseHistory = await Promise.all(purchases.map(async (purchase) => ({
      ...purchase,
      payments: await this.listPurchasePayments(purchase.id)
    })));
    return { supplier, summary, purchases: purchaseHistory };
  }
  async createPurchaseOrder(order) {
    if (!order?.id || !Array.isArray(order.items) || order.items.length === 0) {
      throw new TypeError("A validated purchase order is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const itemPayload = order.items.map((item) => ({
      id: item.id,
      movement_id: item.movementId,
      product_id: item.productId,
      product_name: item.productName,
      quantity: item.quantity,
      unit_cost_minor: item.unitCostMinor,
      line_total_minor: item.lineTotalMinor,
      unit_cost_base_minor: item.unitCostBaseMinor,
      line_total_base_minor: item.lineTotalBaseMinor
    }));
    const inserted = await this.queryFirst(`
      WITH order_row AS (
        INSERT INTO purchase_orders
          (id, supplier_id, currency_code, base_currency_code, exchange_rate, invoice_number, status, received_at,
           subtotal_minor, discount_minor, total_minor, base_subtotal_minor, base_discount_minor,
           base_total_minor, paid_minor, balance_minor, due_date, purchased_at, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING id, base_currency_code, status
      ),
      input_rows AS (
        SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
          id text, movement_id text, product_id text, product_name text,
          quantity integer, unit_cost_minor bigint, line_total_minor bigint,
          unit_cost_base_minor bigint, line_total_base_minor bigint
        )
      ),
      inserted_items AS (
        INSERT INTO purchase_order_items
          (id, order_id, product_id, product_name, quantity, unit_cost_minor,
           line_total_minor, unit_cost_base_minor, line_total_base_minor, created_at)
        SELECT x.id, o.id, x.product_id, x.product_name, x.quantity,
          x.unit_cost_minor, x.line_total_minor, x.unit_cost_base_minor, x.line_total_base_minor, ?
        FROM input_rows x CROSS JOIN order_row o
        RETURNING id, product_id, product_name, quantity
      ),
      updated_products AS (
        UPDATE products p
        SET stock_quantity = p.stock_quantity + i.quantity,
          purchase_cost_minor = x.unit_cost_base_minor,
          purchase_cost_currency_code = o.base_currency_code,
          updated_at = ?
        FROM inserted_items i
        JOIN input_rows x ON x.id = i.id
        CROSS JOIN order_row o
        WHERE p.id = i.product_id AND o.status = 'received'
        RETURNING p.id, p.name, p.stock_quantity, i.quantity, x.movement_id
      ),
      inserted_movements AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT u.movement_id, u.id, u.name, 'purchase', u.quantity,
          u.stock_quantity - u.quantity, u.stock_quantity,
          ?, o.id, ?
        FROM updated_products u CROSS JOIN order_row o
        RETURNING id
      ),
      inserted_payment AS (
        INSERT INTO purchase_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
           base_amount_minor, exchange_rate_to_base, paid_at, created_at)
        SELECT ?, o.id, ?, ?, ?, ?, ?, ?, ?, ?
        FROM order_row o WHERE ? > 0
        RETURNING id
      )
      SELECT id FROM order_row
    `, [
      order.id,
      order.supplierId,
      order.currency,
      order.baseCurrency,
      String(order.exchangeRate),
      order.invoiceNumber,
      order.status ?? "received",
      order.receivedAt ?? ((order.status ?? "received") === "received" ? order.purchasedAt : null),
      order.subtotalMinor,
      order.discountMinor,
      order.totalMinor,
      order.baseSubtotalMinor,
      order.baseDiscountMinor,
      order.baseTotalMinor,
      order.paidMinor,
      order.balanceMinor,
      order.dueDate,
      order.purchasedAt,
      order.notes,
      now,
      now,
      JSON.stringify(itemPayload),
      now,
      now,
      order.movementReason,
      now,
      order.initialPaymentId,
      order.paidMinor,
      order.paymentMethod,
      order.initialPaymentKind ?? "installment",
      order.initialPaymentBaseCurrency ?? order.baseCurrency,
      order.initialPaymentBaseAmountMinor ?? order.paidMinor,
      String(order.initialPaymentExchangeRateToBase ?? order.exchangeRate),
      order.purchasedAt,
      now,
      order.paidMinor
    ]);
    if (!inserted?.id) throw new Error("La compra no pudo registrarse");
    return (await this.listPurchases({ supplierId: order.supplierId, limit: 200 })).find((item) => item.id === String(order.id)) ?? null;
  }
  async receivePurchaseOrder(orderId, receipt) {
    if (!receipt?.receivedAt || !Array.isArray(receipt.movements) || receipt.movements.length === 0) {
      throw new TypeError("A validated purchase receipt is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const movementPayload = receipt.movements.map((item) => ({
      purchase_item_id: String(item.purchaseItemId),
      movement_id: String(item.movementId)
    }));
    const received = await this.queryFirst(`
      WITH received_order AS (
        UPDATE purchase_orders
        SET status = 'received', received_at = ?, updated_at = ?
        WHERE id = ? AND status = 'reserved'
        RETURNING id, base_currency_code, invoice_number
      ),
      movement_ids AS (
        SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
          purchase_item_id text, movement_id text
        )
      ),
      receipt_items AS (
        SELECT i.id, i.product_id, i.product_name, i.quantity,
          i.unit_cost_base_minor, m.movement_id
        FROM purchase_order_items i
        JOIN movement_ids m ON m.purchase_item_id = i.id
        JOIN received_order o ON o.id = i.order_id
      ),
      updated_products AS (
        UPDATE products p
        SET stock_quantity = p.stock_quantity + i.quantity,
          purchase_cost_minor = i.unit_cost_base_minor,
          purchase_cost_currency_code = o.base_currency_code,
          updated_at = ?
        FROM receipt_items i
        CROSS JOIN received_order o
        WHERE p.id = i.product_id
        RETURNING p.id, p.name, p.stock_quantity, i.quantity, i.movement_id
      ),
      inserted_movements AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT u.movement_id, u.id, u.name, 'purchase', u.quantity,
          u.stock_quantity - u.quantity, u.stock_quantity,
          ?, o.id, ?
        FROM updated_products u
        CROSS JOIN received_order o
        RETURNING id
      )
      SELECT id FROM received_order
    `, [
      receipt.receivedAt,
      now,
      String(orderId),
      JSON.stringify(movementPayload),
      now,
      receipt.movementReason,
      now
    ]);
    if (!received?.id) return null;
    return (await this.listPurchases({ limit: 200 })).find((item) => item.id === String(orderId)) ?? null;
  }
  async registerPurchasePayment(orderId, payment) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const result2 = await this.queryFirst(`
      WITH updated AS (
        UPDATE purchase_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?, updated_at = ?
        WHERE id = ? AND balance_minor >= ?
        RETURNING id
      ),
      inserted AS (
        INSERT INTO purchase_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
           base_amount_minor, exchange_rate_to_base, paid_at, created_at)
        SELECT ?, updated.id, ?, ?, ?, ?, ?, ?, ?, ? FROM updated
        RETURNING id
      )
      SELECT id FROM updated
    `, [
      payment.amountMinor,
      payment.amountMinor,
      now,
      String(orderId),
      payment.amountMinor,
      payment.id,
      payment.amountMinor,
      payment.paymentMethod,
      payment.paymentKind ?? "installment",
      payment.baseCurrency,
      payment.baseAmountMinor,
      String(payment.exchangeRateToBase),
      payment.paidAt,
      now
    ]);
    if (!result2?.id) return null;
    const payments = await this.listPurchasePayments(orderId);
    return { order: (await this.listPurchases({ limit: 200 })).find((item) => item.id === String(orderId)) ?? null, payments };
  }
  async getInventoryIntelligence({ from = null, lowStockThreshold = 3 } = {}) {
    const start = from || new Date(new Date(this.clock()).getTime() - 30 * 864e5).toISOString().slice(0, 10);
    const rows = await this.queryAll(`
      WITH sold AS (
        SELECT product_id, SUM(quantity)::integer AS units_30d
        FROM (
          SELECT product_id, quantity FROM sales
          WHERE stock_deducted = 1 AND sold_at >= ?
          UNION ALL
          SELECT i.product_id, i.quantity
          FROM sales_order_items i
          JOIN sales_orders o ON o.id = i.order_id
          WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
            AND o.is_historical = 0 AND o.sold_at >= ?
        ) all_sales
        WHERE product_id IS NOT NULL
        GROUP BY product_id
      )
      SELECT p.id, p.name, p.product_type, p.stock_quantity,
        p.purchase_cost_minor, p.purchase_cost_currency_code, c.minor_unit,
        COALESCE(s.units_30d, 0)::integer AS units_30d,
        (SELECT po.purchased_at FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_at,
        (SELECT i.unit_cost_base_minor FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_cost_base_minor,
        (SELECT po.base_currency_code FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_currency,
        (SELECT bc.minor_unit FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          JOIN currencies bc ON bc.code = po.base_currency_code
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_minor_unit,
        (SELECT sp.name FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          JOIN suppliers sp ON sp.id = po.supplier_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_supplier_name
      FROM products p
      LEFT JOIN sold s ON s.product_id = p.id
      LEFT JOIN currencies c ON c.code = p.purchase_cost_currency_code
      ORDER BY p.stock_quantity ASC, lower(p.name) ASC
    `, [start, start]);
    const threshold = Math.max(1, Number(lowStockThreshold) || 3);
    return rows.map((row) => {
      const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
      const stock = Number(row.stock_quantity ?? 0);
      const units30d = Number(row.units_30d ?? 0);
      const averageDaily = units30d / 30;
      const coverageDays = averageDaily > 0 ? Math.round(stock / averageDaily * 10) / 10 : null;
      const replenishment = calculateInventoryReplenishment({ stock, unitsSold: units30d });
      const cost = Number(row.purchase_cost_minor ?? 0) / scale;
      const lastBaseScale = 10 ** (Number.isInteger(row.last_purchase_base_minor_unit) ? row.last_purchase_base_minor_unit : 2);
      const lastCost = row.last_purchase_cost_base_minor == null ? null : Number(row.last_purchase_cost_base_minor) / lastBaseScale;
      return {
        productId: String(row.id),
        productName: String(row.name),
        productType: String(row.product_type ?? ""),
        stock,
        threshold,
        status: stock === 0 ? "out" : stock <= threshold ? "low" : "healthy",
        unitsSold30d: units30d,
        averageDailySales: Math.round(averageDaily * 100) / 100,
        coverageDays,
        suggestedReorder: replenishment.suggestedReorder,
        reorderTargetStock: replenishment.targetStock,
        reorderCoverageDays: replenishment.targetCoverageDays,
        currency: String(row.purchase_cost_currency_code),
        stockValue: cost * stock,
        currentUnitCost: cost,
        lastPurchaseCost: lastCost,
        lastPurchaseCurrency: row.last_purchase_base_currency ?? null,
        lastPurchaseAt: row.last_purchase_at ?? null,
        lastSupplierName: row.last_supplier_name ?? null
      };
    });
  }
  /**
   * Reconstructs each product's time-weighted average stock from the auditable
   * movement ledger, then divides stock-deducted units sold by that average.
   */
  async getInventoryRotation({ days = 30 } = {}) {
    const requestedDays = Number(days);
    if (![30, 60, 90].includes(requestedDays)) throw new TypeError("El per\xEDodo debe ser de 30, 60 o 90 d\xEDas");
    const clockValue = this.clock();
    const endAt = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString();
    const endMs = new Date(endAt).getTime();
    const requestedStartMs = endMs - requestedDays * 864e5;
    const history = await this.queryFirst(`
      SELECT MIN(created_at)::text AS history_start_at,
        (SELECT COUNT(*)::integer FROM products p
         WHERE p.stock_quantity > 0 AND NOT EXISTS (
           SELECT 1 FROM inventory_stock_movements m WHERE m.product_id = p.id
         )) AS untracked_products
      FROM inventory_stock_movements
    `);
    const rawHistoryStart = history?.history_start_at ?? null;
    const parsedHistoryStart = rawHistoryStart ? new Date(rawHistoryStart).getTime() : Number.NaN;
    const historyStartMs = Number.isFinite(parsedHistoryStart) && parsedHistoryStart <= endMs ? parsedHistoryStart : null;
    const startMs = historyStartMs === null ? endMs : Math.max(requestedStartMs, historyStartMs);
    const startAt = new Date(startMs).toISOString();
    const effectiveDays = Math.max(0, (endMs - startMs) / 864e5);
    const historyStartDate = historyStartMs === null ? null : new Date(historyStartMs).toISOString();
    const untrackedProducts = Number(history?.untracked_products ?? 0);
    const historyAvailable = historyStartMs !== null && effectiveDays > 0;
    const historyLimited = !historyAvailable || startMs > requestedStartMs + 6e4;
    if (!historyAvailable) {
      return {
        requestedDays,
        effectiveDays: 0,
        from: null,
        to: endAt,
        historyStartDate,
        historyAvailable: false,
        historyLimited: true,
        dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
        summary: { unitsSold: null, averageStockUnits: null, rotationRate: null, daysPerTurn: null, status: "insufficient_history" },
        items: []
      };
    }
    const startDate = startAt.slice(0, 10), endDate = endAt.slice(0, 10);
    const rows = await this.queryAll(`
      WITH movement_rows AS (
        SELECT COALESCE(product_id, reference_id) AS product_id, product_name,
          created_at::timestamptz AS point_at, quantity_after::numeric AS quantity_after, id
        FROM inventory_stock_movements
        WHERE COALESCE(product_id, reference_id) IS NOT NULL
          AND created_at::timestamptz <= ?::timestamptz
      ),
      product_ids AS (SELECT DISTINCT product_id FROM movement_rows),
      opening AS (
        SELECT DISTINCT ON (product_id) product_id, product_name, quantity_after, point_at, id
        FROM movement_rows WHERE point_at <= ?::timestamptz
        ORDER BY product_id, point_at DESC, id DESC
      ),
      latest_names AS (
        SELECT DISTINCT ON (product_id) product_id, product_name
        FROM movement_rows ORDER BY product_id, point_at DESC, id DESC
      ),
      anchors AS (
        SELECT ids.product_id,
          COALESCE(p.name, opening.product_name, latest_names.product_name, 'Producto retirado') AS product_name,
          COALESCE(opening.quantity_after, 0)::numeric AS quantity_after,
          ?::timestamptz AS point_at, '0'::text AS movement_id
        FROM product_ids ids
        LEFT JOIN products p ON p.id = ids.product_id
        LEFT JOIN opening ON opening.product_id = ids.product_id
        LEFT JOIN latest_names ON latest_names.product_id = ids.product_id
      ),
      movement_points AS (
        SELECT product_id, product_name, quantity_after, point_at, id AS movement_id
        FROM movement_rows WHERE point_at > ?::timestamptz AND point_at < ?::timestamptz
      ),
      timeline AS (
        SELECT * FROM anchors
        UNION ALL SELECT * FROM movement_points
      ),
      intervals AS (
        SELECT product_id, product_name, quantity_after, point_at,
          LEAD(point_at, 1, ?::timestamptz) OVER (
            PARTITION BY product_id ORDER BY point_at, movement_id
          ) AS next_at
        FROM timeline
      ),
      average_stock AS (
        SELECT product_id, MAX(product_name) AS product_name,
          SUM(quantity_after * GREATEST(EXTRACT(EPOCH FROM (next_at - point_at)), 0))
          / NULLIF(EXTRACT(EPOCH FROM (?::timestamptz - ?::timestamptz)), 0) AS average_stock_units
        FROM intervals GROUP BY product_id
      ),
      sold AS (
        SELECT product_id, SUM(quantity)::integer AS units_sold FROM (
          SELECT product_id, quantity FROM sales
          WHERE stock_deducted = 1 AND product_id IS NOT NULL AND sold_at >= ? AND sold_at <= ?
          UNION ALL
          SELECT i.product_id, i.quantity FROM sales_order_items i
          JOIN sales_orders o ON o.id = i.order_id
          WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
            AND o.is_historical = 0 AND o.sold_at >= ? AND o.sold_at <= ?
        ) sale_rows GROUP BY product_id
      ),
      all_product_ids AS (
        SELECT product_id FROM average_stock UNION SELECT product_id FROM sold
      )
      SELECT ids.product_id,
        COALESCE(p.name, average_stock.product_name, 'Producto retirado') AS product_name,
        COALESCE(p.stock_quantity, 0)::integer AS current_stock,
        COALESCE(average_stock.average_stock_units, 0)::numeric AS average_stock_units,
        COALESCE(sold.units_sold, 0)::integer AS units_sold
      FROM all_product_ids ids
      LEFT JOIN products p ON p.id = ids.product_id
      LEFT JOIN average_stock ON average_stock.product_id = ids.product_id
      LEFT JOIN sold ON sold.product_id = ids.product_id
      ORDER BY units_sold ASC, lower(COALESCE(p.name, average_stock.product_name, '')) ASC
    `, [endAt, startAt, startAt, startAt, endAt, endAt, endAt, startAt, startDate, endDate, startDate, endDate]);
    const round = /* @__PURE__ */ __name((value, places = 2) => {
      const numeric = Number(value), factor = 10 ** places;
      return Number.isFinite(numeric) ? Math.round(numeric * factor) / factor : 0;
    }, "round");
    const items = rows.map((row) => {
      const unitsSold2 = Number(row.units_sold ?? 0);
      const averageStockUnits2 = Number(row.average_stock_units ?? 0);
      return {
        productId: String(row.product_id),
        productName: String(row.product_name ?? "Producto sin nombre"),
        currentStock: Number(row.current_stock ?? 0),
        unitsSold: unitsSold2,
        averageStockUnits: round(averageStockUnits2),
        ...calculateInventoryRotationMetrics({ unitsSold: unitsSold2, averageStockUnits: averageStockUnits2, periodDays: effectiveDays })
      };
    });
    const unitsSold = items.reduce((sum, item) => sum + item.unitsSold, 0);
    const averageStockUnits = items.reduce((sum, item) => sum + item.averageStockUnits, 0);
    return {
      requestedDays,
      effectiveDays: round(effectiveDays),
      from: startAt,
      to: endAt,
      historyStartDate,
      historyAvailable: true,
      historyLimited,
      dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
      summary: {
        unitsSold,
        averageStockUnits: round(averageStockUnits),
        ...calculateInventoryRotationMetrics({ unitsSold, averageStockUnits, periodDays: effectiveDays })
      },
      items
    };
  }
  async listStockMovements({ limit = 50 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
    const rows = await this.queryAll(`
      SELECT id, product_id, product_name, movement_type, quantity_change,
        quantity_before, quantity_after, reason, reference_id, created_at
      FROM inventory_stock_movements
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `, [safeLimit]);
    return rows.map((row) => ({
      id: String(row.id),
      productId: row.product_id == null ? null : String(row.product_id),
      productName: String(row.product_name ?? ""),
      type: String(row.movement_type),
      quantityChange: Number(row.quantity_change),
      quantityBefore: Number(row.quantity_before),
      quantityAfter: Number(row.quantity_after),
      reason: String(row.reason ?? ""),
      referenceId: row.reference_id == null ? null : String(row.reference_id),
      createdAt: String(row.created_at)
    }));
  }
  async deleteProduct(productId) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH removed AS (
        DELETE FROM products WHERE id = ?
        RETURNING id, name, stock_quantity
      ),
      movement AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT ?, NULL, removed.name, 'product_removed', -removed.stock_quantity,
          removed.stock_quantity, 0, 'Existencias retiradas al eliminar el producto',
          removed.id, ?
        FROM removed
        WHERE removed.stock_quantity > 0
        RETURNING id
      )
      SELECT COUNT(*)::integer AS deleted_count FROM removed
    `, [
      String(productId),
      "stock-product-removed-" + globalThis.crypto.randomUUID(),
      now
    ]);
    return Number(row?.deleted_count ?? 0) > 0;
  }
  async saveCategory(category) {
    if (!category || !category.id || !category.name || !category.slug) {
      throw new TypeError("A validated category is required");
    }
    await this.queryRun(`
      INSERT INTO catalog_categories (id, name, slug, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        is_active = excluded.is_active,
        sort_order = excluded.sort_order
    `, [
      String(category.id),
      String(category.name),
      String(category.slug),
      category.isActive === false ? 0 : 1,
      Number.isInteger(category.sortOrder) ? category.sortOrder : 0
    ]);
    return this.listCategories().then((items) => items.find((item) => item.id === String(category.id)) ?? null);
  }
  async getCategory(categoryId) {
    const row = await this.queryFirst(
      "SELECT id, name, slug, is_active, sort_order FROM catalog_categories WHERE id = ?",
      [String(categoryId)]
    );
    if (!row) return null;
    return {
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0)
    };
  }
  async listCustomers() {
    const rows = await this.queryAll(
      `SELECT id, full_name, phone, email, notes, is_active, created_at, updated_at
       FROM customers
       ORDER BY is_active DESC, lower(full_name) ASC, id ASC`
    );
    return rows.map((row) => ({
      id: String(row.id),
      fullName: String(row.full_name ?? ""),
      phone: String(row.phone ?? ""),
      email: String(row.email ?? ""),
      notes: String(row.notes ?? ""),
      isActive: asBoolean(row.is_active),
      createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? "")
    }));
  }
  async saveCustomer(customer) {
    if (!customer || !customer.id || !customer.fullName) {
      throw new TypeError("A validated customer record is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(`
      INSERT INTO customers
        (id, full_name, phone, email, notes, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        full_name = excluded.full_name,
        phone = excluded.phone,
        email = excluded.email,
        notes = excluded.notes,
        is_active = excluded.is_active,
        updated_at = excluded.updated_at
    `, [
      String(customer.id),
      String(customer.fullName),
      String(customer.phone ?? ""),
      String(customer.email ?? ""),
      String(customer.notes ?? ""),
      customer.isActive === false ? 0 : 1,
      now,
      now
    ]);
    return (await this.listCustomers()).find((item) => item.id === String(customer.id)) ?? null;
  }
  async setCustomerActive(customerId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("Customer active state must be boolean");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(
      "UPDATE customers SET is_active = ?, updated_at = ? WHERE id = ?",
      [isActive ? 1 : 0, now, String(customerId)]
    );
    return (await this.listCustomers()).find((item) => item.id === String(customerId)) ?? null;
  }
  async listBusinessContacts() {
    const rows = await this.queryAll(
      `SELECT id, label, phone, is_primary, show_public, sort_order
       FROM business_contacts
       ORDER BY is_primary DESC, sort_order ASC, id ASC`
    );
    return rows.map((row) => ({
      id: String(row.id),
      label: row.label,
      phone: row.phone,
      isPrimary: asBoolean(row.is_primary),
      showPublic: asBoolean(row.show_public),
      sortOrder: Number(row.sort_order ?? 0)
    }));
  }
  async saveBusinessContact(contact) {
    if (!contact || !contact.id || !contact.label || !contact.phone) {
      throw new TypeError("A validated business contact is required");
    }
    const statements = [];
    if (contact.isPrimary) {
      statements.push(this.db.prepare(
        "UPDATE business_contacts SET is_primary = 0 WHERE id <> ?"
      ).bind(String(contact.id)));
    }
    statements.push(this.db.prepare(`
      INSERT INTO business_contacts (id, label, phone, is_primary, show_public, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        phone = excluded.phone,
        is_primary = excluded.is_primary,
        show_public = excluded.show_public,
        sort_order = excluded.sort_order
    `).bind(
      String(contact.id),
      String(contact.label),
      String(contact.phone),
      contact.isPrimary ? 1 : 0,
      contact.showPublic === false ? 0 : 1,
      Number.isInteger(contact.sortOrder) ? contact.sortOrder : 0
    ));
    await this.db.batch(statements);
    return (await this.listBusinessContacts()).find((item) => item.id === String(contact.id)) ?? null;
  }
  async deleteBusinessContact(contactId) {
    const result2 = await this.queryRun("DELETE FROM business_contacts WHERE id = ?", [String(contactId)]);
    return Number(result2?.meta?.changes ?? 0) > 0;
  }
};

// src/platform/neon-database.mjs
function toPostgresSql(statement) {
  let index = 0;
  return String(statement).replace(/\?/gu, () => "$" + ++index).replace(/\s+COLLATE\s+NOCASE/giu, "");
}
__name(toPostgresSql, "toPostgresSql");
var NeonDatabase = class {
  static {
    __name(this, "NeonDatabase");
  }
  constructor(client) {
    if (!client || typeof client.query !== "function") {
      throw new TypeError("A connected Neon PostgreSQL client is required");
    }
    this.client = client;
  }
  prepare(statement) {
    const sql = toPostgresSql(statement);
    let values = [];
    const adapter = this;
    return {
      sql,
      get values() {
        return values;
      },
      bind(...parameters) {
        values = parameters;
        return this;
      },
      async all() {
        const result2 = await adapter.client.query(sql, values);
        return { success: true, results: result2.rows || [] };
      },
      async first() {
        const result2 = await adapter.client.query(sql, values);
        return result2.rows?.[0] ?? null;
      },
      async run() {
        const result2 = await adapter.client.query(sql, values);
        return { success: true, meta: { changes: Number(result2.rowCount ?? 0) }, results: result2.rows || [] };
      }
    };
  }
  async batch(statements) {
    if (!Array.isArray(statements) || statements.length === 0) return [];
    await this.client.query("BEGIN");
    try {
      const results = [];
      for (const statement of statements) {
        const result2 = await this.client.query(statement.sql, statement.values || []);
        results.push({ success: true, meta: { changes: Number(result2.rowCount ?? 0) }, results: result2.rows || [] });
      }
      await this.client.query("COMMIT");
      return results;
    } catch (error) {
      try {
        await this.client.query("ROLLBACK");
      } catch {
      }
      throw error;
    }
  }
};

// src/security/jb-security-guard/rate-limit-contract.js
var SAFE_IDENTIFIER = /^[a-zA-Z0-9:_-]{1,96}$/;
function isRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
__name(isRecord2, "isRecord");
function normalizeRateLimitCheckInput(input = {}) {
  if (!isRecord2(input)) throw new TypeError("check input must be an object");
  const allowed = /* @__PURE__ */ new Set(["identity", "scope", "policy"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) throw new TypeError("Unknown rate-limit check input: " + key);
  }
  const identity = input.identity;
  if (typeof identity !== "string" || !identity.trim() || identity.length > 512) {
    throw new TypeError("identity must be a non-empty trusted identifier no longer than 512 characters");
  }
  const scope = input.scope ?? "request";
  if (typeof scope !== "string" || !SAFE_IDENTIFIER.test(scope)) {
    throw new TypeError("scope must contain 1-96 safe identifier characters");
  }
  const normalized = { identity: identity.trim(), scope };
  if (input.policy !== void 0) {
    if (typeof input.policy !== "string" || !SAFE_IDENTIFIER.test(input.policy)) {
      throw new TypeError("policy must contain 1-96 safe identifier characters");
    }
    normalized.policy = input.policy;
  }
  return Object.freeze(normalized);
}
__name(normalizeRateLimitCheckInput, "normalizeRateLimitCheckInput");

// src/security/jb-security-guard/cloudflare-worker-rate-limit.js
var isRecord3 = /* @__PURE__ */ __name((value) => value !== null && typeof value === "object" && !Array.isArray(value), "isRecord");
var SAFE_IDENTIFIER2 = /^[a-zA-Z0-9:_-]{1,96}$/;
function notify(callback, event) {
  if (typeof callback !== "function") return;
  try {
    const result2 = callback(Object.freeze({ ...event }));
    if (result2 && typeof result2.then === "function") Promise.resolve(result2).catch(() => {
    });
  } catch {
  }
}
__name(notify, "notify");
function normalizeIdentitySecret(value) {
  if (value === void 0 || value === null) return null;
  let bytes;
  if (typeof value === "string") {
    bytes = new TextEncoder().encode(value);
  } else if (value instanceof Uint8Array) {
    bytes = new Uint8Array(value);
  } else if (value instanceof ArrayBuffer) {
    bytes = new Uint8Array(value.slice(0));
  } else {
    throw new TypeError("identitySecret must be a string, Uint8Array, or ArrayBuffer");
  }
  if (bytes.byteLength < 32) {
    throw new TypeError("identitySecret must contain at least 32 bytes");
  }
  return bytes;
}
__name(normalizeIdentitySecret, "normalizeIdentitySecret");
async function digestKey(namespace, policy, scope, identity, identitySecret) {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle) throw new Error("Web Crypto is unavailable");
  const input = new TextEncoder().encode(
    [namespace, policy, scope, identity].join("\0")
  );
  let digest;
  if (identitySecret) {
    const key = await cryptoApi.subtle.importKey(
      "raw",
      identitySecret,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    digest = new Uint8Array(await cryptoApi.subtle.sign("HMAC", key, input));
  } else {
    digest = new Uint8Array(await cryptoApi.subtle.digest("SHA-256", input));
  }
  let hex = "";
  for (const byte of digest) hex += byte.toString(16).padStart(2, "0");
  return hex;
}
__name(digestKey, "digestKey");
function normalizePolicy(name, input, defaults) {
  if (!SAFE_IDENTIFIER2.test(name)) {
    throw new TypeError("Policy names must contain 1-96 safe identifier characters");
  }
  if (!isRecord3(input)) throw new TypeError("Each policy must be an object");
  const allowed = /* @__PURE__ */ new Set(["binding", "mode", "periodSeconds", "failureMode", "onEvent"]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) throw new TypeError("Unknown rate-limit policy option: " + key);
  }
  const binding = input.binding;
  if (!isRecord3(binding) || typeof binding.limit !== "function") {
    throw new TypeError("Policy " + name + " requires a Cloudflare Rate Limiting binding");
  }
  const mode = input.mode ?? defaults.mode ?? "monitor";
  if (!["monitor", "enforce"].includes(mode)) {
    throw new TypeError("Policy " + name + " mode must be monitor or enforce");
  }
  const periodSeconds = input.periodSeconds ?? defaults.periodSeconds ?? 60;
  if (![10, 60].includes(periodSeconds)) {
    throw new TypeError("Policy " + name + " periodSeconds must be 10 or 60");
  }
  const failureMode = input.failureMode ?? defaults.failureMode ?? (mode === "enforce" ? "closed" : "open");
  if (!["open", "closed"].includes(failureMode)) {
    throw new TypeError("Policy " + name + " failureMode must be open or closed");
  }
  const onEvent = input.onEvent ?? defaults.onEvent;
  if (onEvent !== void 0 && typeof onEvent !== "function") {
    throw new TypeError("Policy " + name + " onEvent must be a function");
  }
  return Object.freeze({ binding, mode, periodSeconds, failureMode, onEvent });
}
__name(normalizePolicy, "normalizePolicy");
function createFailureResponse(status, retryAfterSeconds, error) {
  return new Response(JSON.stringify({
    error,
    message: status === 429 ? "Too many requests. Try again later." : "Request temporarily unavailable due to a security control."
  }), {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
      "retry-after": String(retryAfterSeconds),
      "x-content-type-options": "nosniff"
    }
  });
}
__name(createFailureResponse, "createFailureResponse");
function createCloudflareWorkerRateLimit(options = {}) {
  if (!isRecord3(options)) throw new TypeError("Cloudflare rate-limit options must be an object");
  const allowed = /* @__PURE__ */ new Set([
    "binding",
    "policies",
    "namespace",
    "mode",
    "periodSeconds",
    "failureMode",
    "onEvent",
    "identitySecret"
  ]);
  for (const key of Object.keys(options)) {
    if (!allowed.has(key)) throw new TypeError("Unknown Cloudflare rate-limit option: " + key);
  }
  const namespace = options.namespace ?? "jb-security-guard";
  const identitySecret = normalizeIdentitySecret(options.identitySecret);
  if (typeof namespace !== "string" || !SAFE_IDENTIFIER2.test(namespace)) {
    throw new TypeError("namespace must contain 1-96 safe identifier characters");
  }
  const defaults = {
    mode: options.mode,
    periodSeconds: options.periodSeconds,
    failureMode: options.failureMode,
    onEvent: options.onEvent
  };
  for (const [key, value] of Object.entries(defaults)) {
    if (value === void 0) continue;
    if (key === "mode" && !["monitor", "enforce"].includes(value)) {
      throw new TypeError("mode must be monitor or enforce");
    }
    if (key === "periodSeconds" && ![10, 60].includes(value)) {
      throw new TypeError("periodSeconds must be 10 or 60");
    }
    if (key === "failureMode" && !["open", "closed"].includes(value)) {
      throw new TypeError("failureMode must be open or closed");
    }
    if (key === "onEvent" && typeof value !== "function") {
      throw new TypeError("onEvent must be a function");
    }
  }
  const hasSingleBinding = options.binding !== void 0;
  const hasPolicies = options.policies !== void 0;
  if (hasSingleBinding === hasPolicies) {
    throw new TypeError("Provide exactly one of binding or policies");
  }
  const policies = /* @__PURE__ */ new Map();
  if (hasSingleBinding) {
    policies.set("default", normalizePolicy("default", {
      binding: options.binding,
      mode: options.mode,
      periodSeconds: options.periodSeconds,
      failureMode: options.failureMode,
      onEvent: options.onEvent
    }, {}));
  } else {
    if (!isRecord3(options.policies)) throw new TypeError("policies must be an object");
    const entries = Object.entries(options.policies);
    if (entries.length === 0 || entries.length > 32) {
      throw new TypeError("policies must contain between 1 and 32 entries");
    }
    for (const [name, config] of entries) {
      policies.set(name, normalizePolicy(name, config, defaults));
    }
  }
  if (!identitySecret && [...policies.values()].some((policy) => policy.mode === "enforce")) {
    throw new TypeError("identitySecret is required for every enforce-mode policy");
  }
  async function check(input = {}) {
    const normalizedInput = normalizeRateLimitCheckInput(input);
    const policyName = normalizedInput.policy ?? (policies.has("default") ? "default" : policies.size === 1 ? policies.keys().next().value : null);
    if (typeof policyName !== "string" || !policies.has(policyName)) {
      throw new TypeError("A configured rate-limit policy must be selected");
    }
    const identity = normalizedInput.identity;
    const scope = normalizedInput.scope;
    const policy = policies.get(policyName);
    let result2;
    try {
      const key = await digestKey(namespace, policyName, scope, identity, identitySecret);
      result2 = await policy.binding.limit({ key });
      if (!isRecord3(result2) || typeof result2.success !== "boolean") {
        throw new TypeError("Cloudflare Rate Limiting binding returned an invalid result");
      }
    } catch {
      const event2 = {
        component: "jb-security-guard",
        action: "cloudflare-rate-limit-unavailable",
        severity: policy.failureMode === "closed" ? "critical" : "high",
        policy: policyName,
        scope,
        failureMode: policy.failureMode
      };
      notify(options.onEvent, event2);
      if (policy.onEvent !== options.onEvent) notify(policy.onEvent, event2);
      const closed = policy.failureMode === "closed";
      return Object.freeze({
        allowed: !closed,
        exceeded: false,
        enforced: closed,
        unavailable: true,
        policy: policyName,
        scope,
        response: closed ? createFailureResponse(503, 5, "security_rate_limit_unavailable") : null
      });
    }
    if (result2.success) {
      return Object.freeze({
        allowed: true,
        exceeded: false,
        enforced: false,
        unavailable: false,
        policy: policyName,
        scope,
        response: null
      });
    }
    const enforced = policy.mode === "enforce";
    const event = {
      component: "jb-security-guard",
      action: "cloudflare-rate-limit-exceeded",
      severity: "high",
      policy: policyName,
      scope,
      mode: policy.mode
    };
    notify(options.onEvent, event);
    if (policy.onEvent !== options.onEvent) notify(policy.onEvent, event);
    return Object.freeze({
      allowed: !enforced,
      exceeded: true,
      enforced,
      unavailable: false,
      policy: policyName,
      scope,
      response: enforced ? createFailureResponse(429, policy.periodSeconds, "rate_limit_exceeded") : null
    });
  }
  __name(check, "check");
  return Object.freeze({
    check,
    getPolicies: /* @__PURE__ */ __name(() => Object.freeze([...policies.keys()]), "getPolicies")
  });
}
__name(createCloudflareWorkerRateLimit, "createCloudflareWorkerRateLimit");

// src/worker/security-guard.mjs
var RATE_LIMIT_SECRET_NAME = "JB_RATE_LIMIT_IDENTITY_SECRET";
var RATE_LIMIT_REQUIRED_NAME = "JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED";
var TRUSTED_CLIENT_IP_PATTERN = /^[0-9a-fA-F:.]{3,64}$/u;
function unavailableResponse() {
  return new Response(JSON.stringify({
    success: false,
    error: "security_rate_limit_unavailable",
    message: "The authentication security control is temporarily unavailable."
  }), {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": "5",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
__name(unavailableResponse, "unavailableResponse");
async function checkOwnerAuthRateLimit(request, env, pathname) {
  const required = env?.[RATE_LIMIT_REQUIRED_NAME] === "true";
  const binding = env?.AUTH_RATE_LIMIT;
  if (!binding) return required ? unavailableResponse() : null;
  const identitySecret = env?.[RATE_LIMIT_SECRET_NAME];
  if (typeof identitySecret !== "string" || new TextEncoder().encode(identitySecret).byteLength < 32) {
    return unavailableResponse();
  }
  const clientIp = request.headers.get("CF-Connecting-IP")?.trim() ?? "";
  if (!TRUSTED_CLIENT_IP_PATTERN.test(clientIp)) {
    return unavailableResponse();
  }
  try {
    const limiter = createCloudflareWorkerRateLimit({
      binding,
      namespace: "perfumeria-jb-auth",
      identitySecret,
      mode: "enforce",
      periodSeconds: 60,
      failureMode: "closed"
    });
    const scope = pathname === "/api/auth/setup" ? "owner-setup" : "owner-login";
    const decision = await limiter.check({ identity: clientIp, scope });
    return decision.response ?? null;
  } catch {
    return unavailableResponse();
  }
}
__name(checkOwnerAuthRateLimit, "checkOwnerAuthRateLimit");
var PUBLIC_RATE_LIMIT_SECRET_NAME = "JB_RATE_LIMIT_IDENTITY_SECRET";
var PUBLIC_RATE_LIMIT_REQUIRED_NAME = "JB_SECURITY_GUARD_PUBLIC_RATE_LIMIT_REQUIRED";
function publicRateLimitUnavailableResponse() {
  return new Response(JSON.stringify({
    success: false,
    error: "security_rate_limit_unavailable",
    message: "The public security control is temporarily unavailable."
  }), {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": "5",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
__name(publicRateLimitUnavailableResponse, "publicRateLimitUnavailableResponse");
async function checkPublicRateLimit(request, env, { bindingName, namespace, scope }) {
  const required = env?.[PUBLIC_RATE_LIMIT_REQUIRED_NAME] === "true";
  const binding = env?.[bindingName];
  if (!binding) return required ? publicRateLimitUnavailableResponse() : null;
  const identitySecret = env?.[PUBLIC_RATE_LIMIT_SECRET_NAME];
  if (typeof identitySecret !== "string" || new TextEncoder().encode(identitySecret).byteLength < 32) {
    return publicRateLimitUnavailableResponse();
  }
  const clientIp = request.headers.get("CF-Connecting-IP")?.trim() ?? "";
  if (!TRUSTED_CLIENT_IP_PATTERN.test(clientIp)) {
    return publicRateLimitUnavailableResponse();
  }
  try {
    const limiter = createCloudflareWorkerRateLimit({
      binding,
      namespace,
      identitySecret,
      mode: "enforce",
      periodSeconds: 60,
      failureMode: "closed",
      onEvent(event) {
        console.warn(JSON.stringify({
          level: event.severity === "critical" ? "error" : "warn",
          event: "security_rate_limit",
          action: event.action,
          policy: event.policy,
          scope: event.scope,
          path: new URL(request.url).pathname,
          cfRay: request.headers.get("CF-Ray") || void 0
        }));
      }
    });
    const decision = await limiter.check({ identity: clientIp, scope });
    return decision.response ?? null;
  } catch {
    return publicRateLimitUnavailableResponse();
  }
}
__name(checkPublicRateLimit, "checkPublicRateLimit");
function checkPublicCatalogRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "CATALOG_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "catalog-read"
  });
}
__name(checkPublicCatalogRateLimit, "checkPublicCatalogRateLimit");
function checkPublicAdvisorRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "ADVISOR_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "fragrance-advisor"
  });
}
__name(checkPublicAdvisorRateLimit, "checkPublicAdvisorRateLimit");
function checkPublicMediaRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "MEDIA_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "public-media"
  });
}
__name(checkPublicMediaRateLimit, "checkPublicMediaRateLimit");

// src/security/jb-security-guard/cloudflare-worker-security-headers.js
var DEFAULT_REFERRER_POLICY = "same-origin";
var DEFAULT_PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";
var HSTS_MAX_AGE_SECONDS = 31536e3;
function setDefault(headers, name, value) {
  if (!headers.has(name)) headers.set(name, value);
}
__name(setDefault, "setDefault");
function applyCloudflareWorkerSecurityHeaders(response, request) {
  if (!(response instanceof Response)) {
    throw new TypeError("A Fetch API Response is required");
  }
  if (!request || typeof request.url !== "string") {
    throw new TypeError("A request URL is required");
  }
  const url = new URL(request.url);
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  setDefault(headers, "X-Frame-Options", "SAMEORIGIN");
  setDefault(headers, "Referrer-Policy", DEFAULT_REFERRER_POLICY);
  setDefault(headers, "Permissions-Policy", DEFAULT_PERMISSIONS_POLICY);
  headers.delete("X-Powered-By");
  if (url.protocol === "https:" && !headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=" + HSTS_MAX_AGE_SECONDS);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
__name(applyCloudflareWorkerSecurityHeaders, "applyCloudflareWorkerSecurityHeaders");

// src/security/jb-security-guard/cloudflare-worker-upload-inspector.js
var PHOTO_UPLOAD_LIMITS = Object.freeze({
  maxFileBytes: 5 * 1024 * 1024,
  maxMultipartOverheadBytes: 64 * 1024,
  get maxRequestBytes() {
    return this.maxFileBytes + this.maxMultipartOverheadBytes;
  }
});
var MIME_EXTENSIONS = Object.freeze({
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif"
});
var MIME_MISMATCH_MESSAGE = "El contenido del archivo no coincide con su tipo de imagen.";
var MULTIPART_MESSAGE = "La solicitud de fotograf\xEDa no tiene un formato multipart v\xE1lido.";
var PhotoUploadError = class extends Error {
  static {
    __name(this, "PhotoUploadError");
  }
  constructor(status, code, message) {
    super(message);
    this.name = "PhotoUploadError";
    this.status = status;
    this.code = code;
  }
};
function reject(status, code, message) {
  throw new PhotoUploadError(status, code, message);
}
__name(reject, "reject");
function matchesAscii(bytes, offset, value) {
  if (offset < 0 || offset + value.length > bytes.length) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (bytes[offset + index] !== value.charCodeAt(index)) return false;
  }
  return true;
}
__name(matchesAscii, "matchesAscii");
function readUint32BigEndian(bytes, offset) {
  return bytes[offset] * 16777216 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
}
__name(readUint32BigEndian, "readUint32BigEndian");
function detectAvif(bytes) {
  if (bytes.length < 16 || !matchesAscii(bytes, 4, "ftyp")) return false;
  const size32 = readUint32BigEndian(bytes, 0);
  let boxSize;
  let majorBrandOffset;
  let compatibleBrandsOffset;
  if (size32 === 1) {
    if (bytes.length < 24 || typeof DataView.prototype.getBigUint64 !== "function") return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const extendedSize = view.getBigUint64(8, false);
    if (extendedSize > BigInt(Number.MAX_SAFE_INTEGER)) return false;
    boxSize = Number(extendedSize);
    majorBrandOffset = 16;
    compatibleBrandsOffset = 24;
  } else {
    boxSize = size32;
    majorBrandOffset = 8;
    compatibleBrandsOffset = 16;
  }
  if (boxSize < compatibleBrandsOffset || boxSize > bytes.length) return false;
  const hasAvifBrand = /* @__PURE__ */ __name((offset) => matchesAscii(bytes, offset, "avif") || matchesAscii(bytes, offset, "avis"), "hasAvifBrand");
  if (hasAvifBrand(majorBrandOffset)) return true;
  for (let offset = compatibleBrandsOffset; offset + 4 <= boxSize; offset += 4) {
    if (hasAvifBrand(offset)) return true;
  }
  return false;
}
__name(detectAvif, "detectAvif");
function detectImageMimeType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length >= pngSignature.length && pngSignature.every((byte, index) => bytes[index] === byte)) {
    return "image/png";
  }
  if (bytes.length >= 12 && matchesAscii(bytes, 0, "RIFF") && matchesAscii(bytes, 8, "WEBP")) {
    return "image/webp";
  }
  if (detectAvif(bytes)) return "image/avif";
  return null;
}
__name(detectImageMimeType, "detectImageMimeType");
async function readBoundedBody(request, maxRequestBytes) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    if (!/^\d+$/u.test(contentLength.trim())) {
      reject(400, "invalid_photo_request", "La longitud de la solicitud no es v\xE1lida.");
    }
    if (Number(contentLength) > maxRequestBytes) {
      reject(413, "photo_request_too_large", "La solicitud supera el l\xEDmite permitido para una fotograf\xEDa de 5 MB.");
    }
  }
  if (!request.body || typeof request.body.getReader !== "function") {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }
  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > maxRequestBytes) {
        await reader.cancel().catch(() => {
        });
        reject(413, "photo_request_too_large", "La solicitud supera el l\xEDmite permitido para una fotograf\xEDa de 5 MB.");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof PhotoUploadError) throw error;
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  if (totalBytes < 1) {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
__name(readBoundedBody, "readBoundedBody");
function safeOriginalName(value) {
  if (typeof value !== "string") return "Fotograf\xEDa de producto";
  const cleaned = value.replace(/[\\/\u0000-\u001f\u007f]/gu, "_").trim().slice(0, 120);
  return cleaned || "Fotograf\xEDa de producto";
}
__name(safeOriginalName, "safeOriginalName");
function normalizeLimits(options) {
  const maxFileBytes = options.maxFileBytes ?? PHOTO_UPLOAD_LIMITS.maxFileBytes;
  const maxRequestBytes = options.maxRequestBytes ?? maxFileBytes + (options.maxMultipartOverheadBytes ?? PHOTO_UPLOAD_LIMITS.maxMultipartOverheadBytes);
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1 || maxFileBytes > PHOTO_UPLOAD_LIMITS.maxFileBytes) {
    throw new TypeError("maxFileBytes must be a positive integer no greater than 5 MiB");
  }
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < maxFileBytes || maxRequestBytes > PHOTO_UPLOAD_LIMITS.maxRequestBytes) {
    throw new TypeError("maxRequestBytes must be at least maxFileBytes and no greater than the upload boundary");
  }
  return { maxFileBytes, maxRequestBytes };
}
__name(normalizeLimits, "normalizeLimits");
async function inspectProductPhotoUpload(request, options = {}) {
  if (!request || typeof request.url !== "string" || typeof request.method !== "string" || request.method.toUpperCase() !== "POST") {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }
  const limits = normalizeLimits(options);
  const contentType = request.headers.get("Content-Type") ?? "";
  if (!/^multipart\/form-data(?:\s*;|$)/iu.test(contentType)) {
    reject(415, "multipart_required", "La fotograf\xEDa debe enviarse como formulario multipart.");
  }
  const contentEncoding = (request.headers.get("Content-Encoding") ?? "").trim().toLowerCase();
  if (contentEncoding && contentEncoding !== "identity") {
    reject(415, "unsupported_photo_encoding", "No se admiten solicitudes de fotograf\xEDa comprimidas.");
  }
  const body = await readBoundedBody(request, limits.maxRequestBytes);
  const headers = new Headers(request.headers);
  headers.delete("Content-Length");
  let form;
  try {
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers,
      body
    });
    form = await boundedRequest.formData();
  } catch {
    reject(400, "invalid_photo_multipart", MULTIPART_MESSAGE);
  }
  const fieldNames = [...form.keys()];
  const files = form.getAll("file");
  if (fieldNames.length !== 1 || fieldNames[0] !== "file" || files.length !== 1) {
    reject(400, "invalid_photo_fields", "Envi\xE1 exactamente un archivo en el campo file.");
  }
  const file = files[0];
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number" || typeof file.type !== "string") {
    reject(400, "invalid_photo", "Seleccion\xE1 una imagen v\xE1lida.");
  }
  if (file.size < 1 || file.size > limits.maxFileBytes) {
    reject(413, "photo_too_large", "Cada imagen debe pesar como m\xE1ximo 5 MB.");
  }
  const declaredMimeType = file.type.trim().toLowerCase();
  if (!Object.hasOwn(MIME_EXTENSIONS, declaredMimeType)) {
    reject(415, "unsupported_photo_type", "Us\xE1 JPG, PNG, WebP o AVIF.");
  }
  let bytes;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    reject(400, "invalid_photo", "No se pudo leer el contenido de la fotograf\xEDa.");
  }
  if (bytes.byteLength !== file.size || bytes.byteLength < 1 || bytes.byteLength > limits.maxFileBytes) {
    reject(413, "photo_too_large", "Cada imagen debe pesar como m\xE1ximo 5 MB.");
  }
  const detectedMimeType = detectImageMimeType(bytes);
  if (!detectedMimeType) {
    reject(415, "invalid_photo_content", "El archivo no contiene una firma de imagen JPG, PNG, WebP o AVIF reconocida.");
  }
  if (detectedMimeType !== declaredMimeType) {
    reject(415, "photo_mime_mismatch", MIME_MISMATCH_MESSAGE);
  }
  return {
    bytes,
    size: bytes.byteLength,
    contentType: detectedMimeType,
    extension: MIME_EXTENSIONS[detectedMimeType],
    originalName: safeOriginalName(file.name)
  };
}
__name(inspectProductPhotoUpload, "inspectProductPhotoUpload");

// src/platform/admin-auth.mjs
var encoder = new TextEncoder();
var SESSION_COOKIE = "jb_session";
var SESSION_TTL_SECONDS = 12 * 60 * 60;
var PASSWORD_ITERATIONS = 1e5;
var PASSWORD_HASH_VERSION = "pbkdf2-sha256-peppered";
var PASSWORD_MIN_LENGTH = 8;
var PASSWORD_MAX_LENGTH = 128;
function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}
__name(toBase64Url, "toBase64Url");
function constantTimeEqual(left, right) {
  const a2 = encoder.encode(String(left ?? ""));
  const b2 = encoder.encode(String(right ?? ""));
  let difference = a2.length ^ b2.length;
  const length = Math.max(a2.length, b2.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a2[index] ?? 0) ^ (b2[index] ?? 0);
  }
  return difference === 0;
}
__name(constantTimeEqual, "constantTimeEqual");
async function derivePasswordBits(password, salt, iterations, pepper) {
  if (typeof pepper !== "string" || pepper.length < 32) {
    throw new Error("AUTH_PEPPER is not configured");
  }
  const pepperKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const prehashedPassword = new Uint8Array(await crypto.subtle.sign(
    "HMAC",
    pepperKey,
    encoder.encode(password)
  ));
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    prehashedPassword,
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    passwordKey,
    256
  );
  return new Uint8Array(bits);
}
__name(derivePasswordBits, "derivePasswordBits");
function fromBase64Url(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
__name(fromBase64Url, "fromBase64Url");
async function hashPassword(password, pepper) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new TypeError("Password must contain 8 to 128 characters");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derivePasswordBits(password, salt, PASSWORD_ITERATIONS, pepper);
  return PASSWORD_HASH_VERSION + "$" + PASSWORD_ITERATIONS + "$" + toBase64Url(salt) + "$" + toBase64Url(bits);
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, encodedHash, pepper) {
  if (typeof password !== "string" || typeof encodedHash !== "string") return false;
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) return false;
  const [algorithm, iterationText, saltText, expected] = encodedHash.split("$");
  const iterations = Number(iterationText);
  if (algorithm !== PASSWORD_HASH_VERSION || iterations !== PASSWORD_ITERATIONS || !saltText || !expected || typeof pepper !== "string" || pepper.length < 32) return false;
  try {
    const salt = fromBase64Url(saltText);
    if (salt.length !== 16) return false;
    const bits = await derivePasswordBits(password, salt, iterations, pepper);
    return constantTimeEqual(toBase64Url(bits), expected);
  } catch {
    return false;
  }
}
__name(verifyPassword, "verifyPassword");
async function sha256Base64Url(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(value)));
  return toBase64Url(new Uint8Array(digest));
}
__name(sha256Base64Url, "sha256Base64Url");
function readSessionCookie(request) {
  const authorization = request.headers.get("Authorization") || "";
  const bearer = authorization.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/u);
  if (bearer) return bearer[1];
  const cookie = request.headers.get("Cookie") || "";
  for (const part of cookie.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === SESSION_COOKIE) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
__name(readSessionCookie, "readSessionCookie");
function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const maxAgeAttribute = maxAge === null ? "" : "; Max-Age=" + maxAge;
  return SESSION_COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; Secure; SameSite=Strict" + maxAgeAttribute;
}
__name(sessionCookie, "sessionCookie");
async function createAdminSession(database, userId, now = /* @__PURE__ */ new Date(), { rememberMe = false } = {}) {
  const persistent = rememberMe === true;
  const ttlSeconds = persistent ? null : SESSION_TTL_SECONDS;
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Base64Url(token);
  const createdAt = now.toISOString();
  const expiresAt = persistent ? null : new Date(now.getTime() + ttlSeconds * 1e3).toISOString();
  await database.prepare(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(tokenHash, String(userId), expiresAt, createdAt, createdAt).run();
  return { token, tokenHash, expiresAt, ttlSeconds, rememberMe: persistent };
}
__name(createAdminSession, "createAdminSession");
async function resolveAdminSession(database, request, now = /* @__PURE__ */ new Date()) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return null;
  const tokenHash = await sha256Base64Url(token);
  const row = await database.prepare(`
    SELECT u.id, u.username, u.email, u.display_name, u.is_active, s.token_hash, s.expires_at
    FROM auth_sessions s
    INNER JOIN admin_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND (s.expires_at IS NULL OR s.expires_at > ?) AND u.is_active = 1
    LIMIT 1
  `).bind(tokenHash, now.toISOString()).first();
  if (!row) return null;
  return {
    user: { id: row.id, username: row.username, email: row.email ?? null, displayName: row.display_name },
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    rememberMe: row.expires_at === null
  };
}
__name(resolveAdminSession, "resolveAdminSession");
async function updateAdminSessionPersistence(database, tokenHash, rememberMe, now = /* @__PURE__ */ new Date()) {
  const expiresAt = rememberMe === true ? null : new Date(now.getTime() + SESSION_TTL_SECONDS * 1e3).toISOString();
  const result2 = await database.prepare(
    "UPDATE auth_sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ?"
  ).bind(expiresAt, now.toISOString(), tokenHash).run();
  return Number(result2?.meta?.changes ?? 0) > 0;
}
__name(updateAdminSessionPersistence, "updateAdminSessionPersistence");
async function revokeAdminSession(database, request) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return false;
  const tokenHash = await sha256Base64Url(token);
  const result2 = await database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(tokenHash).run();
  return Number(result2?.meta?.changes ?? 0) > 0;
}
__name(revokeAdminSession, "revokeAdminSession");

// src/worker/index.mjs
var JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin"
};
var MAX_BODY_BYTES = 128 * 1024;
var DUMMY_PASSWORD_HASH = "pbkdf2-sha256-peppered$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
var LOGIN_MAX_FAILURES = 6;
var LOGIN_LOCK_MINUTES = 15;
var USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;
var DEFAULT_ALLOWED_ORIGINS = ["https://jasbh121101.github.io", "http://localhost:8788", "http://127.0.0.1:8788"];
function allowedOrigins(env = {}) {
  const values = Array.isArray(env.ALLOWED_ORIGINS) ? env.ALLOWED_ORIGINS : typeof env.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS.split(",") : [];
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...values].map((value) => String(value).trim()).filter(Boolean));
}
__name(allowedOrigins, "allowedOrigins");
function isAllowedOrigin(request, env = {}) {
  const origin = request.headers.get("Origin");
  return Boolean(origin) && (origin === new URL(request.url).origin || allowedOrigins(env).has(origin));
}
__name(isAllowedOrigin, "isAllowedOrigin");
function corsHeaders(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin || !isAllowedOrigin(request, env)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Expose-Headers": "Server-Timing, CF-Ray",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
__name(corsHeaders, "corsHeaders");
function withCors(response, request, env = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(withCors, "withCors");
function secureResponse(response, request, env = {}, startedAt = null) {
  const secured = applyCloudflareWorkerSecurityHeaders(withCors(response, request, env), request);
  if (startedAt === null) return secured;
  const headers = new Headers(secured.headers);
  const duration = Math.max(0, performance.now() - startedAt);
  headers.set("Server-Timing", "app;dur=" + duration.toFixed(1));
  return new Response(secured.body, {
    status: secured.status,
    statusText: secured.statusText,
    headers
  });
}
__name(secureResponse, "secureResponse");
var HttpError = class extends Error {
  static {
    __name(this, "HttpError");
  }
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}
__name(json, "json");
function assertOrigin(request, url, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== url.origin && !allowedOrigins(env).has(origin)) {
    throw new HttpError(403, "origin_rejected", "Request origin is not allowed");
  }
}
__name(assertOrigin, "assertOrigin");
function assertSameOrigin(request, url, env = {}) {
  assertOrigin(request, url, env);
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) throw new HttpError(415, "json_required", "Content-Type application/json is required");
}
__name(assertSameOrigin, "assertSameOrigin");
async function readJson(request) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new HttpError(413, "payload_too_large", "Request body is too large");
    }
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json", "Request body must be a valid JSON object");
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {
        });
        throw new HttpError(413, "payload_too_large", "Request body is too large");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "invalid_json", "Request body could not be read");
  } finally {
    reader.releaseLock?.();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text2 = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const value = JSON.parse(text2);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("JSON body must be an object");
    }
    return value;
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be a valid JSON object");
  }
}
__name(readJson, "readJson");
function nowFrom(clock) {
  const value = clock ? clock() : /* @__PURE__ */ new Date();
  return value instanceof Date ? value : new Date(value);
}
__name(nowFrom, "nowFrom");
function requireAuthPepper(env) {
  const pepper = env?.AUTH_PEPPER;
  if (typeof pepper !== "string" || pepper.length < 32) {
    throw new HttpError(503, "auth_secret_unavailable", "El servicio de autenticaci\xF3n no est\xE1 configurado.");
  }
  return pepper;
}
__name(requireAuthPepper, "requireAuthPepper");
function requireDatabase(env) {
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    throw new HttpError(503, "database_unavailable", "Neon PostgreSQL connection is not configured");
  }
  return env.DB;
}
__name(requireDatabase, "requireDatabase");
async function setupOwner(request, database, now, env = {}) {
  const url = new URL(request.url);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  const displayName = String(body.displayName ?? "").trim();
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = body.password;
  if (displayName.length < 2 || displayName.length > 100) throw new HttpError(400, "invalid_display_name", "El nombre debe tener entre 2 y 100 caracteres.");
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_username", "El usuario debe tener entre 3 y 32 caracteres v\xE1lidos.");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new HttpError(400, "weak_password", "La contrase\xF1a debe tener entre 8 y 128 caracteres.");
  if (password !== body.passwordConfirmation) throw new HttpError(400, "password_mismatch", "Las contrase\xF1as no coinciden.");
  const passwordHash = await hashPassword(password, requireAuthPepper(env));
  const id = crypto.randomUUID();
  const timestamp = now.toISOString();
  const result2 = await database.prepare(`
    INSERT INTO admin_users
      (id, username, email, display_name, password_hash, is_owner, is_active, created_at, updated_at)
    SELECT ?, ?, NULL, ?, ?, 1, 1, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE is_owner = 1)
    ON CONFLICT DO NOTHING
  `).bind(id, username, displayName, passwordHash, timestamp, timestamp).run();
  if (Number(result2?.meta?.changes ?? 0) !== 1) throw new HttpError(409, "owner_already_initialized", "El propietario ya fue registrado.");
  const session = await createAdminSession(database, id, now);
  return json({ success: true, owner: { id, username, displayName }, sessionToken: session.token }, 201, { "Set-Cookie": sessionCookie(session.token) });
}
__name(setupOwner, "setupOwner");
async function getSetupStatus(database) {
  const row = await database.prepare("SELECT COUNT(*) AS owner_count FROM admin_users WHERE is_owner = 1").first();
  return json({ success: true, setupRequired: Number(row?.owner_count ?? 0) === 0 });
}
__name(getSetupStatus, "getSetupStatus");
async function recordLoginFailure(database, username, now) {
  const previous = await database.prepare(
    "SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?"
  ).bind(username).first();
  const activeLock = previous?.locked_until && previous.locked_until > now.toISOString();
  if (activeLock) return;
  const failures = previous?.locked_until && previous.locked_until <= now.toISOString() ? 1 : (previous?.failed_attempts ?? 0) + 1;
  const lockedUntil = failures >= LOGIN_MAX_FAILURES ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 6e4).toISOString() : null;
  await database.prepare(`
    INSERT INTO auth_login_attempts (username, failed_attempts, locked_until, last_attempt_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(username) DO UPDATE SET
      failed_attempts = excluded.failed_attempts,
      locked_until = excluded.locked_until,
      last_attempt_at = excluded.last_attempt_at
  `).bind(username, failures, lockedUntil, now.toISOString()).run();
}
__name(recordLoginFailure, "recordLoginFailure");
async function login(request, database, now, env = {}) {
  assertSameOrigin(request, new URL(request.url), env);
  const body = await readJson(request);
  if (body.rememberMe !== void 0 && typeof body.rememberMe !== "boolean") {
    throw new HttpError(400, "invalid_remember_me", "La opci\xF3n Recordarme debe ser verdadera o falsa.");
  }
  const rememberMe = body.rememberMe === true;
  const username = String(body.username ?? "").trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_credentials", "Usuario o contrase\xF1a incorrectos.");
  const attempt = await database.prepare("SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?").bind(username).first();
  if (attempt?.locked_until && attempt.locked_until > now.toISOString()) throw new HttpError(429, "login_temporarily_locked", "Demasiados intentos. Prob\xE1 de nuevo m\xE1s tarde.");
  const user = await database.prepare("SELECT id, username, email, display_name, password_hash, is_active FROM admin_users WHERE username = ? LIMIT 1").bind(username).first();
  const password = typeof body.password === "string" ? body.password : "";
  const passwordMatches = await verifyPassword(password, user?.password_hash || DUMMY_PASSWORD_HASH, requireAuthPepper(env));
  if (!user || !passwordMatches || Number(user.is_active) !== 1) {
    await recordLoginFailure(database, username, now);
    throw new HttpError(401, "invalid_credentials", "Usuario o contrase\xF1a incorrectos.");
  }
  await database.prepare("DELETE FROM auth_login_attempts WHERE username = ?").bind(username).run();
  const session = await createAdminSession(database, user.id, now, { rememberMe });
  return json({ success: true, user: { id: user.id, username: user.username, displayName: user.display_name }, sessionToken: session.token, rememberMe: session.rememberMe }, 200, { "Set-Cookie": sessionCookie(session.token, session.ttlSeconds) });
}
__name(login, "login");
async function requireAdmin(request, database, now) {
  const session = await resolveAdminSession(database, request, now);
  if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
  return session;
}
__name(requireAdmin, "requireAdmin");
async function handlePublicCatalog(url, application) {
  const result2 = await application.getPublicCatalog({
    filters: {
      q: url.searchParams.get("q") || "",
      category: url.searchParams.get("category") || "",
      segment: url.searchParams.get("segment") || "",
      page: url.searchParams.get("page") || "1"
    },
    locale: url.searchParams.get("locale") === "en" ? "en" : "es",
    pageSize: 12
  });
  return json({ success: true, ...result2 });
}
__name(handlePublicCatalog, "handlePublicCatalog");
async function handleAdmin(request, url, application, database, now, env) {
  const session = await requireAdmin(request, database, now);
  const pathname = url.pathname;
  const productMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/u);
  const categoryStatusMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)\/status$/u);
  const contactMatch = pathname.match(/^\/api\/admin\/contacts\/([^/]+)$/u);
  const customerMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)$/u);
  const customerStatusMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)\/status$/u);
  const supplierMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)$/u);
  const supplierStatusMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)\/status$/u);
  const supplierProfileMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)\/profile$/u);
  const purchasePaymentMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/payments$/u);
  const purchaseReceiveMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/receive$/u);
  const operatingExpenseMatch = pathname.match(/^\/api\/admin\/operating-expenses\/([^/]+)$/u);
  if (pathname === "/api/admin/catalog-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const settings = await application.updateCatalogSettings(await readJson(request));
      return json({ success: true, settings });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new HttpError(400, "invalid_catalog_settings", error.message);
      }
      throw error;
    }
  }
  if (pathname === "/api/admin/currency-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const settings = await application.updateCurrencySettings(await readJson(request));
      return json({ success: true, settings });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_currency_settings", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/storefront-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    let settings;
    try {
      settings = normalizeStorefrontSettings(body);
    } catch (error) {
      if (error instanceof TypeError) {
        throw new HttpError(400, "invalid_storefront_settings", error.message);
      }
      throw error;
    }
    return json({ success: true, settings: await application.updateStorefrontSettings(settings) });
  }
  if (pathname === "/api/admin/contacts" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const contact = await application.saveBusinessContact(await readJson(request));
    return json({ success: true, contact }, 201);
  }
  if (contactMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const contact = await application.saveBusinessContact({ ...await readJson(request), id: decodeURIComponent(contactMatch[1]) });
    return json({ success: true, contact });
  }
  if (contactMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteBusinessContact(decodeURIComponent(contactMatch[1]));
    if (!deleted) throw new HttpError(404, "contact_not_found", "Business contact was not found");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/customers" && request.method === "GET") {
    return json({ success: true, customers: await application.listCustomers() });
  }
  if (pathname === "/api/admin/customers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, customer: await application.saveCustomer(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_customer", error.message);
      throw error;
    }
  }
  if (customerMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const customer = await application.saveCustomer({ ...await readJson(request), id: decodeURIComponent(customerMatch[1]) });
      return json({ success: true, customer });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_customer", error.message);
      throw error;
    }
  }
  if (customerStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "invalid_customer_status", "isActive debe ser verdadero o falso");
    }
    const customer = await application.setCustomerActive(decodeURIComponent(customerStatusMatch[1]), body.isActive);
    if (!customer) throw new HttpError(404, "customer_not_found", "El cliente no existe");
    return json({ success: true, customer });
  }
  if (pathname === "/api/admin/suppliers" && request.method === "GET") {
    return json({ success: true, suppliers: await application.listSuppliers() });
  }
  if (pathname === "/api/admin/suppliers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, supplier: await application.saveSupplier(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_supplier", error.message);
      throw error;
    }
  }
  if (supplierMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const supplier = await application.saveSupplier({ ...await readJson(request), id: decodeURIComponent(supplierMatch[1]) });
      return json({ success: true, supplier });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_supplier", error.message);
      throw error;
    }
  }
  if (supplierStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") throw new HttpError(400, "invalid_supplier_status", "isActive debe ser verdadero o falso");
    const supplier = await application.setSupplierActive(decodeURIComponent(supplierStatusMatch[1]), body.isActive);
    if (!supplier) throw new HttpError(404, "supplier_not_found", "El proveedor no existe");
    return json({ success: true, supplier });
  }
  if (supplierProfileMatch && request.method === "GET") {
    const profile = await application.getSupplierProfile(decodeURIComponent(supplierProfileMatch[1]));
    if (!profile) throw new HttpError(404, "supplier_not_found", "El proveedor no existe");
    return json({ success: true, profile });
  }
  if (pathname === "/api/admin/purchases" && request.method === "GET") {
    const supplierId = url.searchParams.get("supplierId") || null;
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 100 : Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
      throw new HttpError(400, "invalid_purchase_limit", "El l\xEDmite debe estar entre 1 y 200 registros.");
    }
    return json({ success: true, purchases: await application.listPurchases({ supplierId, limit }) });
  }
  if (pathname === "/api/admin/purchases" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, purchase: await application.createPurchaseOrder(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase", error.message);
      throw error;
    }
  }
  if (purchaseReceiveMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const purchase = await application.receivePurchaseOrder(
        decodeURIComponent(purchaseReceiveMatch[1]),
        await readJson(request)
      );
      if (!purchase) throw new HttpError(404, "purchase_not_found", "La compra no existe");
      return json({ success: true, purchase });
    } catch (error) {
      if (error instanceof PurchaseStateConflictError) {
        throw new HttpError(409, "purchase_already_received", error.message);
      }
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase_receipt", error.message);
      throw error;
    }
  }
  if (purchasePaymentMatch && request.method === "GET") {
    return json({ success: true, payments: await application.listPurchasePayments(decodeURIComponent(purchasePaymentMatch[1])) });
  }
  if (purchasePaymentMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const result2 = await application.registerPurchasePayment(decodeURIComponent(purchasePaymentMatch[1]), await readJson(request));
      return json({ success: true, ...result2 }, 201);
    } catch (error) {
      if (error instanceof PurchasePaymentConflictError) {
        throw new HttpError(409, "purchase_payment_conflict", error.message);
      }
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase_payment", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/inventory/intelligence" && request.method === "GET") {
    return json({ success: true, products: await application.getInventoryIntelligence() });
  }
  if (pathname === "/api/admin/inventory/rotation" && request.method === "GET") {
    const rawDays = url.searchParams.get("days");
    const days = rawDays === null ? 30 : Number(rawDays);
    if (![30, 60, 90].includes(days)) throw new HttpError(400, "invalid_inventory_rotation_period", "El per\xEDodo debe ser de 30, 60 o 90 d\xEDas");
    return json({ success: true, rotation: await application.getInventoryRotation({ days }) });
  }
  if (pathname === "/api/admin/photos" && request.method === "POST") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.put !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no est\xE1 configurado.");
    const photo = await inspectProductPhotoUpload(request);
    const key = "products/" + crypto.randomUUID() + "." + photo.extension;
    await env.PHOTOS.put(key, photo.bytes, { httpMetadata: { contentType: photo.contentType, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { originalName: photo.originalName } });
    return json({ success: true, image: { key, path: "/media/" + key, alt: photo.originalName, contentType: photo.contentType, size: photo.size } }, 201);
  }
  const photoDeleteMatch = pathname.match(/^\/api\/admin\/photos\/(.+)$/u);
  if (photoDeleteMatch && request.method === "DELETE") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.delete !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no est\xE1 configurado.");
    const key = decodeURIComponent(photoDeleteMatch[1]);
    if (!key.startsWith("products/") || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es v\xE1lida.");
    await env.PHOTOS.delete(key);
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/sales/credit-summary" && request.method === "GET") {
    return json({ success: true, summary: await application.getCreditSummary() });
  }
  if (pathname === "/api/admin/sales/orders" && request.method === "GET") {
    const paymentType = url.searchParams.get("paymentType") || null;
    const customerId = url.searchParams.get("customerId") || null;
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 100 : Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new HttpError(400, "invalid_order_limit", "El l\xEDmite debe estar entre 1 y 500 registros.");
    }
    return json({ success: true, orders: await application.listSaleOrders({ paymentType, customerId, limit }) });
  }
  if (pathname === "/api/admin/sales/orders" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, order: await application.createSaleOrder(await readJson(request)) }, 201);
    } catch (error) {
      throw new HttpError(400, "invalid_sale_order", error.message);
    }
  }
  const creditPaymentsMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/payments$/u);
  if (creditPaymentsMatch && request.method === "GET") {
    try {
      return json({ success: true, payments: await application.listSaleOrderPayments(decodeURIComponent(creditPaymentsMatch[1])) });
    } catch (error) {
      throw new HttpError(404, "credit_payment_history_not_found", error.message);
    }
  }
  if (creditPaymentsMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const order = await application.registerCreditPayment(
        decodeURIComponent(creditPaymentsMatch[1]),
        await readJson(request)
      );
      return json({ success: true, order }, 201);
    } catch (error) {
      throw new HttpError(400, "invalid_credit_payment", error.message);
    }
  }
  if (pathname === "/api/admin/sales" && request.method === "GET") {
    return json({ success: true, sales: await application.listSales() });
  }
  if (pathname === "/api/admin/stock-movements" && request.method === "GET") {
    return json({ success: true, movements: await application.listStockMovements() });
  }
  if (pathname === "/api/admin/operating-expenses" && request.method === "GET") {
    const from = url.searchParams.get("from") || null;
    const to2 = url.searchParams.get("to") || null;
    for (const value of [from, to2]) {
      const parsed = value ? /* @__PURE__ */ new Date(value + "T12:00:00Z") : null;
      if (value && (!/^\d{4}-\d{2}-\d{2}$/u.test(value) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value)) {
        throw new HttpError(400, "invalid_expense_date_range", "El rango de fechas no es v\xE1lido");
      }
    }
    if (from && to2 && from > to2) throw new HttpError(400, "invalid_expense_date_range", "La fecha inicial no puede superar la fecha final");
    return json({ success: true, expenses: await application.listOperatingExpenses({ from, to: to2 }) });
  }
  if (pathname === "/api/admin/operating-expenses" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, expense: await application.createOperatingExpense(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_operating_expense", error.message);
      throw error;
    }
  }
  if (operatingExpenseMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteOperatingExpense(decodeURIComponent(operatingExpenseMatch[1]));
    if (!deleted) throw new HttpError(404, "operating_expense_not_found", "El gasto no existe");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/cash-register/session" && request.method === "GET") {
    return json({ success: true, ...await application.getCashRegisterState() });
  }
  if (pathname === "/api/admin/cash-register/open" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.openCashRegisterSession(await readJson(request));
      return json({ success: true, ...state }, 201);
    } catch (error) {
      if (error instanceof TypeError) {
        const conflict = /Ya existe una caja abierta/u.test(error.message);
        throw new HttpError(conflict ? 409 : 400, conflict ? "cash_register_already_open" : "invalid_cash_register_opening", error.message);
      }
      throw error;
    }
  }
  if (pathname === "/api/admin/cash-register/close" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.closeCashRegisterSession(await readJson(request));
      return json({ success: true, ...state });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_cash_register_closing", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/cash-register/movements" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.recordCashRegisterMovement(await readJson(request));
      return json({ success: true, ...state }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_cash_register_movement", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/sales/summary" && request.method === "GET") {
    const period = url.searchParams.get("period") || "all";
    if (!["all", "30d", "month"].includes(period)) throw new HttpError(400, "invalid_period", "El per\xEDodo solicitado no es v\xE1lido");
    let from = null, to2 = null;
    if (period === "30d") from = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
    if (period === "month") {
      const month = url.searchParams.get("month") || now.toISOString().slice(0, 7);
      const match = month.match(/^(\d{4})-(0[1-9]|1[0-2])$/u);
      if (!match) throw new HttpError(400, "invalid_month", "El mes solicitado no es v\xE1lido");
      from = month + "-01";
      to2 = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).toISOString().slice(0, 10);
    }
    return json({ success: true, summary: await application.getSalesSummary({ from, to: to2 }) });
  }
  if (pathname === "/api/admin/finance/reconciliation" && request.method === "GET") {
    const period = url.searchParams.get("period") || "all";
    if (!["all", "30d", "month"].includes(period)) throw new HttpError(400, "invalid_period", "El per\xEDodo solicitado no es v\xE1lido");
    let from = null, to2 = null;
    if (period === "30d") from = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
    if (period === "month") {
      const month = url.searchParams.get("month") || now.toISOString().slice(0, 7);
      const match = month.match(/^(\d{4})-(0[1-9]|1[0-2])$/u);
      if (!match) throw new HttpError(400, "invalid_month", "El mes solicitado no es v\xE1lido");
      from = month + "-01";
      to2 = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).toISOString().slice(0, 10);
    }
    try {
      return json({ success: true, reconciliation: await application.getFinancialReconciliation({ from, to: to2 }) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_finance_range", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/sales" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, sale: await application.createSale(await readJson(request)) }, 201);
    } catch (error) {
      throw new HttpError(400, "invalid_sale", error.message);
    }
  }
  const saleMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)$/u);
  if (saleMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteSale(decodeURIComponent(saleMatch[1]));
    if (!deleted) throw new HttpError(404, "sale_not_found", "La venta no existe");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/bootstrap-data" && request.method === "GET") {
    return json({ success: true, ...await application.getAdminBootstrapData() });
  }
  if (pathname === "/api/admin/products" && request.method === "GET") {
    return json({ success: true, products: await application.listAdminProducts() });
  }
  if (pathname === "/api/admin/products" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const product = await application.createProduct(await readJson(request));
    return json({ success: true, product }, 201);
  }
  if (productMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const productId = decodeURIComponent(productMatch[1]);
    const product = await application.updateProduct(productId, await readJson(request));
    return json({ success: true, product });
  }
  if (productMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const productId = decodeURIComponent(productMatch[1]);
    const deleted = await application.deleteProduct(productId);
    if (!deleted) throw new HttpError(404, "product_not_found", "Product was not found");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/categories" && request.method === "GET") {
    return json({ success: true, categories: await application.listCategories() });
  }
  if (pathname === "/api/admin/categories" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const category = await application.createCategory(await readJson(request));
    return json({ success: true, category }, 201);
  }
  if (categoryStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const categoryId = decodeURIComponent(categoryStatusMatch[1]);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "invalid_category_status", "isActive must be a boolean");
    }
    const category = await application.setCategoryActive(categoryId, body.isActive);
    return json({ success: true, category });
  }
  throw new HttpError(404, "admin_route_not_found", "Admin API route was not found");
}
__name(handleAdmin, "handleAdmin");
async function handleRequest(request, env, { clock } = {}) {
  const url = new URL(request.url);
  const now = nowFrom(clock);
  if (url.pathname === "/api/auth/setup-status" && request.method === "GET") return getSetupStatus(requireDatabase(env));
  if (url.pathname === "/api/auth/setup" && request.method === "POST") return setupOwner(request, requireDatabase(env), now, env);
  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const database = requireDatabase(env);
    return login(request, database, now, env);
  }
  if (url.pathname === "/api/auth/remember" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.rememberMe !== "boolean") {
      throw new HttpError(400, "invalid_remember_me", "La opci\xF3n Recordarme debe ser verdadera o falsa.");
    }
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const updated = await updateAdminSessionPersistence(database, current.tokenHash, body.rememberMe, now);
    if (!updated) throw new HttpError(401, "authentication_required", "La sesi\xF3n de administrador ya no est\xE1 activa.");
    const token = readSessionCookie(request);
    return json({ success: true, rememberMe: body.rememberMe }, 200, {
      "Set-Cookie": sessionCookie(token, body.rememberMe ? null : SESSION_TTL_SECONDS)
    });
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    await revokeAdminSession(database, request);
    return json({ success: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const database = requireDatabase(env);
    const session = await resolveAdminSession(database, request, now);
    if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
    return json({ success: true, user: session.user });
  }
  if (url.pathname.startsWith("/media/") && request.method === "GET") {
    if (!env?.PHOTOS || typeof env.PHOTOS.get !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no est\xE1 configurado.");
    const key = decodeURIComponent(url.pathname.slice("/media/".length));
    if (!key.startsWith("products/") || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es v\xE1lida.");
    const object = await env.PHOTOS.get(key);
    if (!object) throw new HttpError(404, "photo_not_found", "La imagen no existe.");
    const headers = new Headers();
    if (typeof object.writeHttpMetadata === "function") object.writeHttpMetadata(headers);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    if (object.httpEtag) headers.set("ETag", object.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(object.body, { headers });
  }
  if (url.pathname === "/api/health" && request.method === "GET") {
    const database = requireDatabase(env);
    const result2 = await database.prepare("SELECT 1 AS ok").first();
    return json({ success: true, database: result2?.ok === 1 ? "connected" : "unavailable" });
  }
  if (url.pathname === "/api/advisor/fragrance" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    const advice = await application.adviseFragrance(body);
    return json({ success: true, ...advice });
  }
  if (url.pathname === "/api/catalog" && request.method === "GET") {
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    return handlePublicCatalog(url, application);
  }
  if (url.pathname.startsWith("/api/catalog/") && request.method === "GET") {
    const database = requireDatabase(env);
    const slug = decodeURIComponent(url.pathname.slice("/api/catalog/".length));
    if (!slug || slug.includes("/")) throw new HttpError(400, "invalid_product_slug", "A valid product slug is required");
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    const product = await application.getPublicProduct(slug, {
      locale: url.searchParams.get("locale") === "en" ? "en" : "es"
    });
    if (!product) throw new HttpError(404, "product_not_found", "Published product was not found");
    return json({ success: true, product });
  }
  if (url.pathname.startsWith("/api/admin/")) {
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    return handleAdmin(request, url, application, database, now, env);
  }
  throw new HttpError(404, "api_route_not_found", "API route was not found");
}
__name(handleRequest, "handleRequest");
var index_default = {
  async fetch(request, env) {
    const requestStartedAt = performance.now();
    const url = new URL(request.url);
    let client = null;
    try {
      if (url.pathname.startsWith("/api/") && request.method === "OPTIONS") {
        if (!isAllowedOrigin(request, env)) {
          return secureResponse(json({ success: false, error: "origin_rejected", message: "Request origin is not allowed" }, 403), request, env || {}, requestStartedAt);
        }
        return secureResponse(new Response(null, { status: 204 }), request, env, requestStartedAt);
      }
      if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/media/")) {
        if (env?.ASSETS?.fetch) return secureResponse(await env.ASSETS.fetch(request), request, env, requestStartedAt);
        return secureResponse(json({ success: false, error: "static_assets_not_configured" }, 404), request, env || {}, requestStartedAt);
      }
      if (request.method === "POST" && (url.pathname === "/api/auth/login" || url.pathname === "/api/auth/setup")) {
        const rateLimitResponse = await checkOwnerAuthRateLimit(request, env || {}, url.pathname);
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }
      if (request.method === "GET" && (url.pathname === "/api/catalog" || url.pathname.startsWith("/api/catalog/"))) {
        const rateLimitResponse = await checkPublicCatalogRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }
      if (request.method === "POST" && url.pathname === "/api/advisor/fragrance") {
        const rateLimitResponse = await checkPublicAdvisorRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }
      if (request.method === "GET" && url.pathname.startsWith("/media/")) {
        const rateLimitResponse = await checkPublicMediaRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }
      let requestEnv = env || {};
      if (!requestEnv.DB && requestEnv.DATABASE_URL) {
        const { Client } = await Promise.resolve().then(() => (init_serverless(), serverless_exports));
        client = new Client(requestEnv.DATABASE_URL);
        await client.connect();
        requestEnv = { ...requestEnv, DB: new NeonDatabase(client) };
      }
      return secureResponse(await handleRequest(request, requestEnv), request, requestEnv, requestStartedAt);
    } catch (error) {
      let response;
      if (error instanceof HttpError) response = json({ success: false, error: error.code, message: error.message }, error.status);
      else if (error instanceof PhotoUploadError) response = json({ success: false, error: error.code, message: error.message }, error.status);
      else if (error instanceof TypeError) response = json({ success: false, error: "validation_failed", message: error.message }, 400);
      else {
        console.error(JSON.stringify({ level: "error", event: "perfumeria_api_error", message: error instanceof Error ? error.message : "Unknown error", path: url.pathname, method: request.method }));
        response = json({ success: false, error: "internal_error", message: "The request could not be completed" }, 500);
      }
      return secureResponse(response, request, env || {}, requestStartedAt);
    } finally {
      if (client) {
        try {
          await client.end();
        } catch {
        }
      }
    }
  }
};
export {
  index_default as default,
  handleRequest
};
/*! Bundled license information:

@neondatabase/serverless/index.mjs:
  (*! Bundled license information:
  
  ieee754/index.js:
    (*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> *)
  
  buffer/index.js:
    (*!
     * The buffer module from node.js, for the browser.
     *
     * @author   Feross Aboukhadijeh <https://feross.org>
     * @license  MIT
     *)
  *)
*/
//# sourceMappingURL=index.js.map
