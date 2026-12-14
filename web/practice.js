// Practice run for lesson 3: a tiny interpreter for the subset of Gno a
// split function needs, with Go integer semantics (truncating division,
// remainder takes the dividend's sign, division by zero panics).
// The chain stays the only real grader; this just saves a wasted deploy.

const KEYWORDS = new Set(["func", "return", "if", "else", "for", "var", "int", "bool", "true", "false"]);

function tokenize(src) {
  const toks = [];
  const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|("(?:[^"\\\n]|\\.)*"|`[^`]*`)|(\d+)|([A-Za-z_]\w*)|(:=|\+=|-=|\*=|\/=|%=|\+\+|--|==|!=|<=|>=|&&|\|\||[-+*/%<>=!(){},;.])/y;
  let m;
  let line = 1;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex;
    if (!(m = re.exec(src))) throw new SyntaxError(`line ${line}: unexpected "${src[at]}"`);
    line += (m[0].match(/\n/g) || []).length;
    // Go inserts semicolons at line ends after these tokens.
    if (/\n/.test(m[0]) && toks.length) {
      const p = toks[toks.length - 1];
      if (p.t === "num" || p.t === "id" || p.t === "str" || (p.t === "op" && [")", "}", "++", "--"].includes(p.v)) || (p.t === "kw" && ["return", "true", "false", "int", "bool"].includes(p.v))) {
        toks.push({ t: "op", v: ";", line });
      }
    }
    if (m[1]) toks.push({ t: "str", v: m[1], line });
    else if (m[2]) toks.push({ t: "num", v: m[2], line });
    else if (m[3]) toks.push({ t: KEYWORDS.has(m[3]) ? "kw" : "id", v: m[3], line });
    else if (m[4]) toks.push({ t: "op", v: m[4], line });
  }
  toks.push({ t: "eof", v: "", line });
  return toks;
}

class Parser {
  constructor(toks) { this.toks = toks; this.i = 0; }
  peek(k = 0) { return this.toks[this.i + k]; }
  next() { return this.toks[this.i++]; }
  is(v) { const p = this.peek(); return (p.t === "op" || p.t === "kw") && p.v === v; }
  eat(v) {
    const p = this.next();
    if (p.v !== v) throw new SyntaxError(`line ${p.line}: expected "${v}" but found "${p.v || "end of file"}"`);
    return p;
  }
  skipSemis() { while (this.is(";")) this.next(); }

  // func split(a, b int) int { ... }
  func(name) {
    while (!(this.peek().t === "kw" && this.peek().v === "func" && this.peek(1).v === name)) {
      if (this.peek().t === "eof") throw new SyntaxError(`could not find func ${name}`);
      this.next();
    }
    this.eat("func"); this.next(); this.eat("(");
    const params = [];
    while (!this.is(")")) {
      const p = this.next();
      if (p.t === "id") params.push(p.v);
      else if (!(p.v === "," || p.v === "int")) throw new SyntaxError(`line ${p.line}: unexpected "${p.v}" in parameters`);
    }
    this.eat(")");
    if (this.is("int")) this.next();
    return { params, body: this.block() };
  }

  block() {
    this.eat("{");
    const out = [];
    this.skipSemis();
    while (!this.is("}")) {
      out.push(this.stmt());
      this.skipSemis();
    }
    this.eat("}");
    return out;
  }

  stmt() {
    const p = this.peek();
    if (p.v === "return" && p.t === "kw") { this.next(); return { k: "return", e: this.expr(), line: p.line }; }
    if (p.v === "if" && p.t === "kw") return this.ifStmt();
    if (p.v === "for" && p.t === "kw") return this.forStmt();
    if (p.v === "var" && p.t === "kw") {
      this.next();
      const name = this.next().v;
      if (this.is("int") || this.is("bool")) this.next();
      let e = { k: "num", v: 0 };
      if (this.is("=")) { this.next(); e = this.expr(); }
      return { k: "define", name, e, line: p.line };
    }
    if (p.v === "{") return { k: "block", body: this.block() };
    return this.simple();
  }

  simple() {
    const p = this.peek();
    if (p.t !== "id") throw new SyntaxError(`line ${p.line}: unexpected "${p.v}"`);
    const name = this.next().v;
    const op = this.next();
    if (op.v === ":=") return { k: "define", name, e: this.expr(), line: p.line };
    if (op.v === "=") return { k: "assign", name, e: this.expr(), line: p.line };
    if (["+=", "-=", "*=", "/=", "%="].includes(op.v)) return { k: "assign", name, e: { k: "bin", op: op.v[0], a: { k: "id", v: name, line: p.line }, b: this.expr(), line: p.line }, line: p.line };
    if (op.v === "++" || op.v === "--") return { k: "assign", name, e: { k: "bin", op: op.v[0], a: { k: "id", v: name, line: p.line }, b: { k: "num", v: 1 }, line: p.line }, line: p.line };
    throw new SyntaxError(`line ${op.line}: unexpected "${op.v}"`);
  }

  ifStmt() {
    this.eat("if");
    const cond = this.expr();
    const then = this.block();
    let els = null;
    if (this.is("else")) {
      this.next();
      els = this.is("if") ? [this.ifStmt()] : this.block();
    }
    return { k: "if", cond, then, els };
  }

  forStmt() {
    this.eat("for");
    let init = null, cond = null, post = null;
    if (!this.is("{")) {
      // for cond { } or for init; cond; post { }
      const save = this.i;
      let three = false;
      for (let j = this.i; this.toks[j].v !== "{" && this.toks[j].t !== "eof"; j++) if (this.toks[j].v === ";") { three = true; break; }
      this.i = save;
      if (three) {
        if (!this.is(";")) init = this.simple();
        this.eat(";");
        if (!this.is(";")) cond = this.expr();
        this.eat(";");
        if (!this.is("{")) post = this.simple();
      } else cond = this.expr();
    }
    return { k: "for", init, cond, post, body: this.block() };
  }

  // precedence climbing, Go's levels
  expr(level = 0) {
    const LEVELS = [["||"], ["&&"], ["==", "!=", "<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
    if (level === LEVELS.length) return this.unary();
    let a = this.expr(level + 1);
    while (this.peek().t === "op" && LEVELS[level].includes(this.peek().v)) {
      const op = this.next();
      a = { k: "bin", op: op.v, a, b: this.expr(level + 1), line: op.line };
    }
    return a;
  }

  unary() {
    const p = this.peek();
    if (p.t === "op" && (p.v === "-" || p.v === "+" || p.v === "!")) { this.next(); return { k: "un", op: p.v, e: this.unary(), line: p.line }; }
    return this.primary();
  }

  primary() {
    const p = this.next();
    if (p.t === "num") return { k: "num", v: Number(p.v) };
    if (p.t === "kw" && (p.v === "true" || p.v === "false")) return { k: "bool", v: p.v === "true" };
    if (p.t === "id") {
      if (this.is("(")) throw new SyntaxError(`line ${p.line}: the practice run can't call other functions (${p.v}). Deploy to let the chain grade it.`);
      return { k: "id", v: p.v, line: p.line };
    }
    if (p.v === "(") { const e = this.expr(); this.eat(")"); return e; }
    throw new SyntaxError(`line ${p.line}: unexpected "${p.v || "end of file"}"`);
  }
}

class Return { constructor(v) { this.v = v; } }
class GoPanic extends Error {}

function run(fn, args) {
  let steps = 0;
  const scopes = [Object.fromEntries(fn.params.map((p, i) => [p, args[i]]))];
  const lookup = (name, line) => {
    for (let i = scopes.length - 1; i >= 0; i--) if (name in scopes[i]) return scopes[i];
    throw new SyntaxError(`line ${line}: undefined: ${name}`);
  };
  const ev = (e) => {
    switch (e.k) {
      case "num": case "bool": return e.v;
      case "id": return lookup(e.v, e.line)[e.v];
      case "un": { const v = ev(e.e); return e.op === "-" ? -v : e.op === "!" ? !v : v; }
      case "bin": {
        if (e.op === "&&") return ev(e.a) && ev(e.b);
        if (e.op === "||") return ev(e.a) || ev(e.b);
        const a = ev(e.a), b = ev(e.b);
        switch (e.op) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": if (b === 0) throw new GoPanic("runtime error: integer divide by zero"); return Math.trunc(a / b);
          case "%": if (b === 0) throw new GoPanic("runtime error: integer divide by zero"); return a % b;
          case "==": return a === b;
          case "!=": return a !== b;
          case "<": return a < b;
          case "<=": return a <= b;
          case ">": return a > b;
          case ">=": return a >= b;
        }
      }
    }
    throw new Error("cannot evaluate");
  };
  const tick = () => { if (++steps > 3000000) throw new GoPanic("too many steps: is there an endless loop?"); };
  const one = (s) => {
    tick();
    switch (s.k) {
      case "return": throw new Return(ev(s.e));
      case "define": scopes[scopes.length - 1][s.name] = ev(s.e); break;
      case "assign": lookup(s.name, s.line)[s.name] = ev(s.e); break;
      case "block": exec(s.body); break;
      case "if": if (ev(s.cond)) exec(s.then); else if (s.els) exec(s.els); break;
      case "for":
        scopes.push({});
        try {
          if (s.init) one(s.init);
          while (!s.cond || ev(s.cond)) { tick(); exec(s.body); if (s.post) one(s.post); }
        } finally { scopes.pop(); }
        break;
    }
  };
  const exec = (list) => {
    scopes.push({});
    try { for (const s of list) one(s); } finally { scopes.pop(); }
  };
  try { exec(fn.body); } catch (r) { if (r instanceof Return) return r.v; throw r; }
  throw new GoPanic("missing return");
}

export const FIXED = [[100, 4], [101, 4], [0, 3], [7, 7], [1, 3], [99999, 1]];

export function practice(source) {
  let fn;
  try { fn = new Parser(tokenize(source)).func("split"); }
  catch (e) { return { error: e.message }; }
  const cases = FIXED.map((c) => ({ c, random: false }));
  for (let i = 0; i < 6; i++) cases.push({ c: [Math.floor(Math.random() * 100000), Math.floor(Math.random() * 12) + 1], random: true });
  const results = [];
  for (const { c, random } of cases) {
    const want = Math.ceil(c[0] / c[1]);
    try {
      const got = run(fn, c);
      results.push({ t: c[0], g: c[1], want, got, random, ok: got === want });
    } catch (e) {
      if (e instanceof SyntaxError) return { error: e.message };
      results.push({ t: c[0], g: c[1], want, got: null, random, ok: false, panic: e.message });
    }
  }
  return { results, ok: results.every((r) => r.ok) };
}
