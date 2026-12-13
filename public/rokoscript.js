/* RokoScript - the safe, Lua-style scripting language of Rokori Studio.
   Shared by public/studio.html (syntax check) and public/game3d.html (runs the scripts).
   Scripts never touch the page, the network or the account: they only see what the host gives them. */
(function (root) {
'use strict';
var hasOwn = Object.prototype.hasOwnProperty;
var KW = {}; 'and break do else elseif end false for function if local nil not or return then true while'.split(' ').forEach(function (k) { KW[k] = 1; });
var EV = { onTouched: 'touched', onTouch: 'touched', onTouchEnded: 'touchEnded', onStart: 'start' };
var BRK = { b: 1 }, RET = { r: 1 };

function err(line, msg) { var e = new Error(msg); e.line = line; e.rs = 1; return e; }

/* ---------------- lexer ---------------- */
function lex(src) {
  var t = [], i = 0, l = 1, n = src.length, c, m, rest;
  function push(k, v) { t.push({ k: k, v: v, l: l }); }
  while (i < n) {
    c = src[i];
    if (c === '\n') { l++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '-' && src[i + 1] === '-') {
      if (src[i + 2] === '[' && src[i + 3] === '[') {
        var e = src.indexOf(']]', i + 4); if (e < 0) e = n;
        for (var j = i; j < e; j++) if (src[j] === '\n') l++;
        i = e + 2;
      } else { while (i < n && src[i] !== '\n') i++; }
      continue;
    }
    rest = src.slice(i, i + 40);
    if ((m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest))) { push('num', parseFloat(m[0])); i += m[0].length; continue; }
    if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) { push(hasOwn.call(KW, m[0]) ? 'kw' : 'id', m[0]); i += m[0].length; continue; }
    if (c === '"' || c === "'") {
      var s = '', q = c; i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\n') throw err(l, 'this text is missing its closing quote');
        if (src[i] === '\\') { i++; var x = src[i]; s += x === 'n' ? '\n' : x === 't' ? '\t' : x; } else s += src[i];
        i++;
      }
      if (i >= n) throw err(l, 'this text is missing its closing quote');
      i++; push('str', s); continue;
    }
    var two = src.substr(i, 2);
    if (['..', '==', '~=', '<=', '>=', '+=', '-=', '*=', '/='].indexOf(two) >= 0) { push('op', two); i += 2; continue; }
    if ('+-*/%^<>=(),.:'.indexOf(c) >= 0) { push('op', c); i++; continue; }
    throw err(l, "unknown symbol '" + c + "'");
  }
  push('eof', '');
  return t;
}

/* ---------------- parser ---------------- */
function parse(src) {
  var tk = lex(String(src)), p = 0, funcs = [], events = { touched: [], touchEnded: [], start: [] };
  function pk() { return tk[p]; }
  function nx() { return tk[p++]; }
  function isK(v) { var x = tk[p]; return x.k === 'kw' && x.v === v; }
  function isO(v) { var x = tk[p]; return x.k === 'op' && x.v === v; }
  function fail(m) { var x = tk[p]; throw err(x.l, m + (x.k === 'eof' ? ' (the script ended too early)' : " near '" + x.v + "'")); }
  function needK(v) { if (!isK(v)) fail("expected '" + v + "'"); p++; }
  function needO(v) { if (!isO(v)) fail("expected '" + v + "'"); p++; }
  function ident() { var x = pk(); if (x.k !== 'id') fail('expected a name'); p++; return x.v; }
  function C(v, l) { return { k: 'c', v: v, l: l }; }

  function block() {
    var b = [];
    for (;;) {
      var x = pk();
      if (x.k === 'eof' || (x.k === 'kw' && (x.v === 'end' || x.v === 'else' || x.v === 'elseif'))) return b;
      var s = stmt(false); if (s) b.push(s);
    }
  }
  function stmt(top) {
    var x = pk(), l = x.l, a, b, c, n;
    if (x.k === 'kw') {
      switch (x.v) {
        case 'local': nx(); n = ident(); a = null; if (isO('=')) { nx(); a = expr(); } return { k: 'local', n: n, e: a, l: l };
        case 'if':
          nx(); var cl = [], els = null; c = expr(); needK('then'); cl.push([c, block()]);
          for (;;) {
            if (isK('elseif')) { nx(); c = expr(); needK('then'); cl.push([c, block()]); }
            else if (isK('else')) { nx(); els = block(); }
            else break;
          }
          needK('end'); return { k: 'if', cl: cl, els: els, l: l };
        case 'while': nx(); c = expr(); needK('do'); b = block(); needK('end'); return { k: 'while', c: c, b: b, l: l };
        case 'for':
          nx(); n = ident(); needO('='); a = expr(); needO(','); var z = expr(), st = null;
          if (isO(',')) { nx(); st = expr(); }
          needK('do'); b = block(); needK('end'); return { k: 'for', n: n, a: a, z: z, s: st, b: b, l: l };
        case 'function':
          if (!top) fail('functions must be written at the top of the script, not inside something else');
          nx(); n = ident(); needO('('); var ps = [];
          while (!isO(')')) { ps.push(ident()); if (isO(',')) nx(); else break; }
          needO(')'); b = block(); needK('end'); funcs.push({ n: n, ps: ps, b: b, l: l }); return null;
        case 'break': nx(); return { k: 'break', l: l };
        case 'return': nx(); return { k: 'return', l: l };
        default: fail('this word cannot start a line');
      }
    }
    if (x.k === 'id' && hasOwn.call(EV, x.v)) {
      if (!top) fail(x.v + ' must be at the top of the script, not inside something else');
      nx(); b = block(); needK('end'); events[EV[x.v]].push(b); return null;
    }
    var e = post(), o = pk();
    if (o.k === 'op' && (o.v === '=' || o.v === '+=' || o.v === '-=' || o.v === '*=' || o.v === '/=')) {
      if (e.k !== 'id' && e.k !== 'mem') fail('you can only set a variable or a property');
      nx(); return { k: 'set', t: e, op: o.v, e: expr(), l: l };
    }
    if (e.k !== 'call' && e.k !== 'mcall') fail('this line does nothing. Use = to set a value, or call a function like say("hi")');
    return { k: 'cs', e: e, l: l };
  }
  function expr() { return orE(); }
  function orE() { var a = andE(); while (isK('or')) { var l = nx().l; a = { k: 'or', a: a, b: andE(), l: l }; } return a; }
  function andE() { var a = cmp(); while (isK('and')) { var l = nx().l; a = { k: 'and', a: a, b: cmp(), l: l }; } return a; }
  function bin(sub, ops) {
    return function () {
      var a = sub();
      for (;;) { var o = pk(); if (o.k === 'op' && ops.indexOf(o.v) >= 0) { nx(); a = { k: 'bin', o: o.v, a: a, b: sub(), l: o.l }; } else return a; }
    };
  }
  function un() {
    if (isK('not')) { var l = nx().l; return { k: 'not', a: un(), l: l }; }
    if (isO('-')) { var l2 = nx().l; return { k: 'neg', a: un(), l: l2 }; }
    var a = post();
    if (isO('^')) { var l3 = nx().l; return { k: 'bin', o: '^', a: a, b: un(), l: l3 }; }
    return a;
  }
  var mul = bin(un, ['*', '/', '%']), add = bin(mul, ['+', '-']), cat = bin(add, ['..']), cmp = bin(cat, ['<', '>', '<=', '>=', '==', '~=']);
  function args() { var a = []; while (!isO(')')) { a.push(expr()); if (isO(',')) nx(); else break; } needO(')'); return a; }
  function post() {
    var a = prim();
    for (;;) {
      var o = pk();
      if (o.k !== 'op') return a;
      if (o.v === '.') { nx(); a = { k: 'mem', o: a, n: ident(), l: o.l }; }
      else if (o.v === ':') { nx(); var n = ident(); needO('('); a = { k: 'mcall', o: a, n: n, a: args(), l: o.l }; }
      else if (o.v === '(') { nx(); a = { k: 'call', f: a, a: args(), l: o.l }; }
      else return a;
    }
  }
  function prim() {
    var x = pk();
    if (x.k === 'num' || x.k === 'str') { nx(); return C(x.v, x.l); }
    if (x.k === 'kw' && (x.v === 'true' || x.v === 'false' || x.v === 'nil')) { nx(); return C(x.v === 'true' ? true : x.v === 'false' ? false : null, x.l); }
    if (x.k === 'id') { nx(); return { k: 'id', n: x.v, l: x.l }; }
    if (x.k === 'op' && x.v === '(') { nx(); var e = expr(); needO(')'); return e; }
    fail('unexpected symbol');
  }
  var body = [];
  while (pk().k !== 'eof') {
    if (isK('end') || isK('else') || isK('elseif')) fail("unexpected '" + pk().v + "' (there is an extra end)");
    var s = stmt(true); if (s) body.push(s);
  }
  return { body: body, funcs: funcs, events: events };
}

/* ---------------- runtime ---------------- */
function tn(v) { return v === null || v === undefined ? 'nothing (nil)' : typeof v === 'object' ? 'an object' : 'a ' + typeof v; }
function truthy(v) { return v !== false && v !== null && v !== undefined; }
function tostr(v) {
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (typeof v === 'function') return 'function';
  if (typeof v === 'object') return v.$name ? String(v.$name) : 'object';
  return String(v);
}
function isGen(r) { return r && typeof r === 'object' && typeof r.next === 'function' && typeof r[Symbol.iterator] === 'function'; }
function num(v, l) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.trim() !== '' && isFinite(+v)) return +v;
  throw err(l, 'cannot use ' + tn(v) + ' as a number');
}

function createRuntime(host) {
  host = host || {};
  var R = { now: 0, steps: 0, limit: 4000, cos: [], globals: Object.create(null) };
  var MATH = Object.create(null);
  MATH.pi = Math.PI;
  ['floor', 'ceil', 'abs', 'sqrt', 'sin', 'cos', 'min', 'max', 'round'].forEach(function (k) {
    MATH[k] = function () { var a = [].map.call(arguments, function (v) { return num(v, 0); }); return Math[k].apply(Math, a); };
  });
  MATH.random = function (a, b) {
    if (a === undefined) return Math.random();
    if (b === undefined) { b = num(a, 0); a = 1; } else { a = num(a, 0); b = num(b, 0); }
    return Math.floor(a + Math.random() * (b - a + 1));
  };
  var G = R.globals;
  G.math = { $name: 'math', $g: function (k) { if (!(k in MATH)) throw new Error('math has no ' + k); return MATH[k]; } };
  G.random = MATH.random;
  G.tostring = function (v) { return tostr(v); };
  G.tonumber = function (v) { var n = parseFloat(v); return isFinite(n) ? n : null; };
  G.wait = function* (n) { n = n === undefined ? 0.03 : num(n, 0); yield Math.min(Math.max(n, 0.03), 600); };

  function setVar(sc, name, v, S) {
    var s = sc;
    while (s && s !== S.glob) { if (hasOwn.call(s, name)) { s[name] = v; return; } s = Object.getPrototypeOf(s); }
    S.top[name] = v;
  }
  function getm(o, k, l) {
    if (o && typeof o.$g === 'function') { try { return o.$g(k); } catch (e) { if (e && e.rs) throw e; throw err(l, e.message); } }
    throw err(l, "cannot read '" + k + "' of " + tn(o) + (o === null || o === undefined ? ' (is the name right?)' : ''));
  }
  function setm(o, k, v, l) {
    if (o && typeof o.$s === 'function') { try { o.$s(k, v); return; } catch (e) { if (e && e.rs) throw e; throw err(l, e.message); } }
    throw err(l, "cannot set '" + k + "' on " + tn(o) + (o === null || o === undefined ? ' (is the name right?)' : ''));
  }
  function arith(o, a, b, l) {
    if (o === '..') return (tostr(a) + tostr(b)).slice(0, 300);
    a = num(a, l); b = num(b, l);
    var r = o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : o === '/' ? a / b : o === '%' ? a - Math.floor(a / b) * b : Math.pow(a, b);
    if (!isFinite(r)) throw err(l, 'that math does not give a number (divided by zero?)');
    return r;
  }
  function ev(n, sc, S) {
    switch (n.k) {
      case 'c': return n.v;
      case 'id': { var v = sc[n.n]; return v === undefined ? null : v; }
      case 'mem': return getm(ev(n.o, sc, S), n.n, n.l);
      case 'call': case 'mcall': {
        var r = callx(n, sc, S);
        if (isGen(r)) throw err(n.l, 'waits and moves (wait, move, turn...) must be on their own line, not inside a calculation');
        return r === undefined ? null : r;
      }
      case 'not': return !truthy(ev(n.a, sc, S));
      case 'neg': return -num(ev(n.a, sc, S), n.l);
      case 'and': { var a = ev(n.a, sc, S); return truthy(a) ? ev(n.b, sc, S) : a; }
      case 'or': { var a2 = ev(n.a, sc, S); return truthy(a2) ? a2 : ev(n.b, sc, S); }
      case 'bin': {
        var x = ev(n.a, sc, S), y = ev(n.b, sc, S), o = n.o;
        if (o === '==') return x === y;
        if (o === '~=') return x !== y;
        if (o === '<' || o === '>' || o === '<=' || o === '>=') {
          if (!((typeof x === 'number' && typeof y === 'number') || (typeof x === 'string' && typeof y === 'string'))) throw err(n.l, 'cannot compare ' + tn(x) + ' with ' + tn(y));
          return o === '<' ? x < y : o === '>' ? x > y : o === '<=' ? x <= y : x >= y;
        }
        return arith(o, x, y, n.l);
      }
    }
    throw err(n.l, 'bad expression');
  }
  /* a call: returns a value, or a generator when the function waits */
  function callx(n, sc, S) {
    var args = n.a.map(function (a) { return ev(a, sc, S); }), f, o;
    try {
      if (n.k === 'mcall') {
        o = ev(n.o, sc, S);
        if (!o || typeof o.$m !== 'function') throw err(n.l, "cannot use ':" + n.n + "' on " + tn(o) + (o === null || o === undefined ? ' (is the name right?)' : ''));
        return o.$m(n.n, args);
      }
      f = ev(n.f, sc, S);
      if (typeof f === 'function') return f.apply(null, args);
      if (f && f.$fn) return userCall(f, args, sc, n);
    } catch (e) { if (e && e.rs) throw e; throw err(n.l, e.message); }
    throw err(n.l, (n.f.k === 'id' ? "'" + n.f.n + "'" : 'this') + ' is not a function' + (f === null || f === undefined ? ' (is the name right?)' : ''));
  }
  function* userCall(f, args, sc, n) {
    var d = (sc['\u0001d'] || 0) + 1;
    if (d > 25) throw err(n.l, 'functions call each other too deep');
    var s2 = Object.create(f.sc); s2['\u0001d'] = d;
    f.$fn.ps.forEach(function (p, i) { s2[p] = args[i] === undefined ? null : args[i]; });
    yield* exb(f.$fn.b, s2, f.S);
  }
  function* exb(b, sc, S) {
    for (var i = 0; i < b.length; i++) { var r = yield* ex(b[i], sc, S); if (r) return r; }
  }
  function* ex(n, sc, S) {
    if (++R.steps > R.limit) yield 0;
    var r, v;
    switch (n.k) {
      case 'local': sc[n.n] = n.e ? ev(n.e, sc, S) : null; return;
      case 'set':
        v = ev(n.e, sc, S);
        if (n.op !== '=') v = arith(n.op[0], ev(n.t, sc, S), v, n.l);
        if (n.t.k === 'id') setVar(sc, n.t.n, v, S); else setm(ev(n.t.o, sc, S), n.t.n, v, n.l);
        return;
      case 'cs':
        r = callx(n.e, sc, S);
        if (isGen(r)) { try { yield* r; } catch (e) { if (e && e.rs) throw e; throw err(n.l, e.message); } }
        return;
      case 'if':
        for (var i = 0; i < n.cl.length; i++) if (truthy(ev(n.cl[i][0], sc, S))) return yield* exb(n.cl[i][1], Object.create(sc), S);
        if (n.els) return yield* exb(n.els, Object.create(sc), S);
        return;
      case 'while':
        while (truthy(ev(n.c, sc, S))) {
          r = yield* exb(n.b, Object.create(sc), S);
          if (r === BRK) break; if (r === RET) return r;
          if (++R.steps > R.limit) yield 0;
        }
        return;
      case 'for': {
        var a = num(ev(n.a, sc, S), n.l), z = num(ev(n.z, sc, S), n.l), st = n.s ? num(ev(n.s, sc, S), n.l) : 1;
        if (st === 0) throw err(n.l, 'the for step cannot be 0');
        for (var k = a; st > 0 ? k <= z : k >= z; k += st) {
          var s2 = Object.create(sc); s2[n.n] = k;
          r = yield* exb(n.b, s2, S);
          if (r === BRK) break; if (r === RET) return r;
          if (++R.steps > R.limit) yield 0;
        }
        return;
      }
      case 'break': return BRK;
      case 'return': return RET;
    }
  }

  function report(e, S) {
    var m = e && e.rs ? { line: e.line, msg: e.message } : { line: 0, msg: 'script stopped: ' + (e && e.message) };
    m.script = S && S.name; if (host.onError) host.onError(m);
  }
  function spawn(S, ev, gen) {
    if (R.cos.length >= 100) return false;
    R.cos.push({ g: gen, wake: R.now, S: S, ev: ev }); if (ev !== 'main') S.running[ev] = true; return true;
  }
  /* load a script (source text) for a part (or null = global script). Throws {line,message} when it has a syntax error. */
  R.load = function (src, opts) {
    opts = opts || {};
    var prog = parse(src);
    var S = { prog: prog, glob: G, top: Object.create(G), running: {}, name: opts.name || 'Script' };
    S.top.part = opts.part || null;
    prog.funcs.forEach(function (f) { S.top[f.n] = { $fn: f, sc: S.top, S: S }; });
    spawn(S, 'main', (function* () { yield* exb(prog.body, S.top, S); })());
    R.fire(S, 'start');
    return S;
  };
  R.fire = function (S, evn) {
    var bl = S.prog.events[evn];
    if (!bl || !bl.length || S.running[evn]) return;
    spawn(S, evn, (function* () { for (var i = 0; i < bl.length; i++) yield* exb(bl[i], Object.create(S.top), S); })());
  };
  R.update = function (dt) {
    R.now += dt; R.steps = 0;
    var list = R.cos.slice();
    for (var i = 0; i < list.length; i++) {
      var co = list[i]; if (co.dead || co.wake > R.now) continue;
      try {
        var r = co.g.next();
        if (r.done) { co.dead = true; if (co.ev !== 'main') co.S.running[co.ev] = false; }
        else co.wake = R.now + (+r.value || 0);
      } catch (e) { co.dead = true; if (co.ev !== 'main') co.S.running[co.ev] = false; report(e, co.S); }
    }
    R.cos = R.cos.filter(function (c) { return !c.dead; });
  };
  R.stopAll = function () { R.cos.forEach(function (c) { c.dead = true; }); R.cos = []; };
  return R;
}

var api = {
  parse: parse,
  check: function (src) { try { parse(src); return null; } catch (e) { return { line: e.line || 0, msg: e.message }; } },
  createRuntime: createRuntime
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RokoScript = api;
})(typeof window !== 'undefined' ? window : this);
