import { a as e, c as t, i as n, o as r, s as i } from "./index-D-5en6Tc.js";
import { t as a } from "./createLucideIcon-DEAcbxPR.js";
function o(e) {
  if (Array.isArray(e)) return e.flatMap((e) => o(e));
  if (typeof e != `string`) return [];
  let t = [],
    n = 0,
    r,
    i,
    a,
    s,
    c,
    l = () => {
      for (; n < e.length && /\s/.test(e.charAt(n));) n += 1;
      return n < e.length;
    },
    u = () => ((i = e.charAt(n)), i !== `=` && i !== `;` && i !== `,`);
  for (; n < e.length;) {
    for (r = n, c = !1; l();)
      if (((i = e.charAt(n)), i === `,`)) {
        for (a = n, n += 1, l(), s = n; n < e.length && u();) n += 1;
        n < e.length && e.charAt(n) === `=`
          ? ((c = !0), (n = s), t.push(e.slice(r, a)), (r = n))
          : (n = a + 1);
      } else n += 1;
    (!c || n >= e.length) && t.push(e.slice(r));
  }
  return t;
}
function s(e) {
  return e instanceof Headers
    ? e
    : Array.isArray(e) || typeof e == `object`
      ? new Headers(e)
      : null;
}
function c(...e) {
  return e.reduce((e, t) => {
    let n = s(t);
    if (!n) return e;
    for (let [t, r] of n.entries())
      t === `set-cookie` ? o(r).forEach((t) => e.append(`set-cookie`, t)) : e.set(t, r);
    return e;
  }, new Headers());
}
function l(e) {
  return e !== `__proto__` && e !== `constructor` && e !== `prototype`;
}
function u(e, t) {
  let n = Object.create(null);
  if (e) for (let t of Object.keys(e)) l(t) && (n[t] = e[t]);
  if (t && typeof t == `object`) for (let e of Object.keys(t)) l(e) && (n[e] = t[e]);
  return n;
}
function d(e) {
  if (!e) return Object.create(null);
  let t = Object.create(null);
  for (let n of Object.keys(e)) l(n) && (t[n] = e[n]);
  return t;
}
var f = () => {
    throw Error(`createServerOnlyFn() functions can only be called on the server!`);
  },
  p = (e, n) => {
    let i = n || e || {};
    i.method === void 0 && (i.method = `GET`);
    let a = (e) => p(void 0, { ...i, validator: e, inputValidator: e });
    return Object.assign((e) => p(void 0, { ...i, ...e }), {
      options: i,
      middleware: (e) => {
        let n = [...(i.middleware || [])];
        e.forEach((e) => {
          t in e ? e.options.middleware && n.push(...e.options.middleware) : n.push(e);
        });
        let r = p(void 0, { ...i, middleware: n });
        return ((r[t] = !0), r);
      },
      validator: a,
      inputValidator: a,
      handler: (...e) => {
        let [t, n] = e,
          a = { ...i, extractedFn: t, serverFn: n },
          o = [...(a.middleware || []), _(a)];
        return (
          (t.method = i.method),
          Object.assign(
            async (e) => {
              let n = await m(o, `client`, {
                  ...t,
                  ...a,
                  data: e?.data,
                  headers: e?.headers,
                  signal: e?.signal,
                  fetch: e?.fetch,
                  context: d(),
                }),
                i = r(n.error);
              if (i) throw i;
              if (n.error) throw n.error;
              return n.result;
            },
            {
              ...t,
              method: i.method,
              __executeServer: async (e) => {
                let n = f(),
                  r = n.contextAfterGlobalMiddlewares;
                return await m(o, `server`, {
                  ...t,
                  data: e.data,
                  method: e.method ?? i.method,
                  serverFnMeta: t.serverFnMeta,
                  context: u(e.context, r),
                  request: n.request,
                }).then((e) => ({ result: e.result, error: e.error, context: e.sendContext }));
              },
            },
          )
        );
      },
    });
  };
async function m(t, n, r) {
  let a = h([...(i()?.functionMiddleware || []), ...t]);
  if (n === `server`) {
    let e = f({ throwIfNotFound: !1 });
    e?.executedRequestMiddlewares && (a = a.filter((t) => !e.executedRequestMiddlewares.has(t)));
  }
  let o = async (t) => {
    let r = a.shift();
    if (!r) return t;
    try {
      let i = `validator` in r.options ? r.options.validator : void 0;
      (!i && `inputValidator` in r.options && (i = r.options.inputValidator),
        i && n === `server` && (t.data = await g(i, t.data)));
      let a;
      if (
        (n === `client`
          ? `client` in r.options && (a = r.options.client)
          : `server` in r.options && (a = r.options.server),
        a)
      ) {
        let n = async (e = {}) => {
            let n = await o({
              ...t,
              ...e,
              context: u(t.context, e.context),
              sendContext: u(t.sendContext, e.sendContext),
              headers: c(t.headers, e.headers),
              _callSiteFetch: t._callSiteFetch,
              fetch: t._callSiteFetch ?? e.fetch ?? t.fetch,
              result: e.result === void 0 ? (e instanceof Response ? e : t.result) : e.result,
              error: e.error ?? t.error,
            });
            if (n.error) throw n.error;
            return n;
          },
          r = await a({ ...t, next: n });
        if (e(r)) return { ...t, error: r };
        if (r instanceof Response) return { ...t, result: r };
        if (!r)
          throw Error(
            `User middleware returned undefined. You must call next() or return a result in your middlewares.`,
          );
        return r;
      }
      return o(t);
    } catch (e) {
      return { ...t, error: e };
    }
  };
  return o({
    ...r,
    headers: r.headers || {},
    sendContext: r.sendContext || {},
    context: r.context || d(),
    _callSiteFetch: r.fetch,
  });
}
function h(e, t = 100) {
  let n = new Set(),
    r = [],
    i = (e, a) => {
      if (a > t)
        throw Error(
          `Middleware nesting depth exceeded maximum of ${t}. Check for circular references.`,
        );
      e.forEach((e) => {
        (e.options.middleware && i(e.options.middleware, a + 1), n.has(e) || (n.add(e), r.push(e)));
      });
    };
  return (i(e, 0), r);
}
async function g(e, t) {
  if (e == null) return {};
  if (`~standard` in e) {
    let n = await e[`~standard`].validate(t);
    if (n.issues) throw Error(JSON.stringify(n.issues, void 0, 2));
    return n.value;
  }
  if (`parse` in e) return e.parse(t);
  if (typeof e == `function`) return e(t);
  throw Error(`Invalid validator type!`);
}
function _(e) {
  return {
    "~types": void 0,
    options: {
      inputValidator: e.validator ?? e.inputValidator,
      client: async ({ next: t, sendContext: n, fetch: r, ...i }) => {
        let a = { ...i, context: n, fetch: r };
        return t(await e.extractedFn?.(a));
      },
      server: async ({ next: t, ...n }) => {
        let r = await e.serverFn?.(n);
        return t({ ...n, result: r });
      },
    },
  };
}
var v = a(`circle-check`, [
    [`circle`, { cx: `12`, cy: `12`, r: `10`, key: `1mglay` }],
    [`path`, { d: `m9 12 2 2 4-4`, key: `dzmm74` }],
  ]),
  y = p({ method: `POST` }).handler(
    n(`8afd95a32e11b167ca8a1462cca5b42fe4d7348370428942da45d53ba7ec5d96`),
  ),
  b = p({ method: `POST` }).handler(
    n(`c09614e9b214fcebbd7027a60e8bd29c88a34fbb22929925f36bf0c2f7364f63`),
  );
export { y as n, v as r, b as t };
