"use client";

import { useState, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import type { ToolComponentProps } from "../tool-registry";

// =============================================================================
// Expression Evaluator (no eval/Function - step-by-step parsing)
// =============================================================================

type Token = { type: "number"; value: number } | { type: "op"; value: string };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    if (expr[i] === " ") {
      i++;
      continue;
    }
    // Handle negative numbers at start or after operator/open-paren
    if (
      (expr[i] === "-" || expr[i] === "+") &&
      (tokens.length === 0 ||
        (tokens[tokens.length - 1].type === "op" &&
          tokens[tokens.length - 1].value === "("))
    ) {
      let num = expr[i] === "-" ? "-" : "";
      i++;
      while (i < expr.length && (/\d/.test(expr[i]) || expr[i] === ".")) {
        num += expr[i];
        i++;
      }
      if (num === "-" || num === "") {
        // just a sign with no number following
        tokens.push({ type: "op", value: expr[i - 1] });
      } else {
        tokens.push({ type: "number", value: parseFloat(num) });
      }
      continue;
    }
    if (/\d/.test(expr[i]) || expr[i] === ".") {
      let num = "";
      while (i < expr.length && (/\d/.test(expr[i]) || expr[i] === ".")) {
        num += expr[i];
        i++;
      }
      tokens.push({ type: "number", value: parseFloat(num) });
      continue;
    }
    if ("+-*/()^%".includes(expr[i])) {
      tokens.push({ type: "op", value: expr[i] });
      i++;
      continue;
    }
    // skip unknown chars
    i++;
  }
  return tokens;
}

// Recursive descent parser: expr -> term ((+|-) term)*
// term -> power ((*|/|%) power)*
// power -> unary (^ unary)*
// unary -> (-) unary | atom
// atom -> number | (expr)

function parseExpr(tokens: Token[], pos: { i: number }): number {
  let left = parseTerm(tokens, pos);
  while (
    pos.i < tokens.length &&
    tokens[pos.i].type === "op" &&
    (tokens[pos.i].value === "+" || tokens[pos.i].value === "-")
  ) {
    const op = tokens[pos.i].value;
    pos.i++;
    const right = parseTerm(tokens, pos);
    left = op === "+" ? left + right : left - right;
  }
  return left;
}

function parseTerm(tokens: Token[], pos: { i: number }): number {
  let left = parsePower(tokens, pos);
  while (
    pos.i < tokens.length &&
    tokens[pos.i].type === "op" &&
    (tokens[pos.i].value === "*" ||
      tokens[pos.i].value === "/" ||
      tokens[pos.i].value === "%")
  ) {
    const op = tokens[pos.i].value;
    pos.i++;
    const right = parsePower(tokens, pos);
    if (op === "*") left = left * right;
    else if (op === "/") left = left / right;
    else left = left % right;
  }
  return left;
}

function parsePower(tokens: Token[], pos: { i: number }): number {
  const base = parseUnary(tokens, pos);
  if (
    pos.i < tokens.length &&
    tokens[pos.i].type === "op" &&
    tokens[pos.i].value === "^"
  ) {
    pos.i++;
    const exp = parsePower(tokens, pos); // right-associative
    return Math.pow(base, exp);
  }
  return base;
}

function parseUnary(tokens: Token[], pos: { i: number }): number {
  if (
    pos.i < tokens.length &&
    tokens[pos.i].type === "op" &&
    tokens[pos.i].value === "-"
  ) {
    pos.i++;
    return -parseUnary(tokens, pos);
  }
  return parseAtom(tokens, pos);
}

function parseAtom(tokens: Token[], pos: { i: number }): number {
  if (pos.i >= tokens.length) return 0;
  const t = tokens[pos.i];
  if (t.type === "number") {
    pos.i++;
    return t.value;
  }
  if (t.type === "op" && t.value === "(") {
    pos.i++;
    const val = parseExpr(tokens, pos);
    if (
      pos.i < tokens.length &&
      tokens[pos.i].type === "op" &&
      tokens[pos.i].value === ")"
    ) {
      pos.i++;
    }
    return val;
  }
  // fallback
  pos.i++;
  return 0;
}

function safeEvaluate(expression: string): number | null {
  try {
    const tokens = tokenize(expression);
    if (tokens.length === 0) return null;
    const pos = { i: 0 };
    const result = parseExpr(tokens, pos);
    if (!isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function formatNumber(n: number): string {
  if (Number.isInteger(n) && Math.abs(n) < 1e15) {
    return n.toString();
  }
  // Avoid floating point weirdness
  const fixed = parseFloat(n.toPrecision(12));
  const s = fixed.toString();
  if (s.length > 16) {
    return n.toExponential(6);
  }
  return s;
}

// =============================================================================
// Types
// =============================================================================

interface HistoryEntry {
  expression: string;
  result: string;
}

type ButtonDef = {
  label: string;
  action: () => void;
  variant: "number" | "operator" | "equals" | "clear" | "scientific" | "memory";
  span?: number;
};

// =============================================================================
// Calculator Component
// =============================================================================

export default function Calculator({ instanceId }: ToolComponentProps) {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");
  const [isResult, setIsResult] = useState(false);
  const [scientific, setScientific] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [memory, setMemory] = useState(0);
  const [hasMemory, setHasMemory] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);

  // ---- Actions ----

  const appendDigit = useCallback(
    (digit: string) => {
      if (isResult) {
        setDisplay(digit);
        setExpression("");
        setIsResult(false);
      } else {
        setDisplay((prev) => (prev === "0" ? digit : prev + digit));
      }
    },
    [isResult]
  );

  const appendDecimal = useCallback(() => {
    if (isResult) {
      setDisplay("0.");
      setExpression("");
      setIsResult(false);
      return;
    }
    // Only add decimal if current number segment doesn't have one
    const parts = display.split(/[\+\-\*\/\(\)\^%]/);
    const lastPart = parts[parts.length - 1];
    if (!lastPart.includes(".")) {
      setDisplay((prev) => prev + ".");
    }
  }, [display, isResult]);

  const appendOperator = useCallback(
    (op: string) => {
      setIsResult(false);
      const lastChar = display.slice(-1);
      // Replace trailing operator
      if ("+-*/^%".includes(lastChar)) {
        setDisplay((prev) => prev.slice(0, -1) + op);
      } else {
        setDisplay((prev) => prev + op);
      }
    },
    [display]
  );

  const calculate = useCallback(() => {
    const result = safeEvaluate(display);
    if (result !== null) {
      const formatted = formatNumber(result);
      setHistory((prev) => {
        const next = [
          { expression: display, result: formatted },
          ...prev,
        ].slice(0, 5);
        return next;
      });
      setExpression(display + " =");
      setDisplay(formatted);
      setIsResult(true);
    }
  }, [display]);

  const clear = useCallback(() => {
    setDisplay("0");
    setExpression("");
    setIsResult(false);
  }, []);

  const toggleSign = useCallback(() => {
    if (display === "0") return;
    if (isResult) {
      const val = parseFloat(display);
      const neg = formatNumber(-val);
      setDisplay(neg);
      setIsResult(true);
      return;
    }
    // Toggle sign of last number in expression
    setDisplay((prev) => {
      if (prev.startsWith("-")) return prev.slice(1);
      return "-" + prev;
    });
  }, [display, isResult]);

  const percent = useCallback(() => {
    const val = safeEvaluate(display);
    if (val !== null) {
      const result = val / 100;
      setDisplay(formatNumber(result));
      setIsResult(true);
    }
  }, [display]);

  const backspace = useCallback(() => {
    if (isResult) return;
    setDisplay((prev) => {
      if (prev.length <= 1) return "0";
      return prev.slice(0, -1);
    });
  }, [isResult]);

  // Scientific functions
  const applySciFn = useCallback(
    (fn: (n: number) => number | null, label: string) => {
      const val = safeEvaluate(display);
      if (val === null) return;
      const result = fn(val);
      if (result === null || !isFinite(result)) return;
      const formatted = formatNumber(result);
      setExpression(`${label}(${display})`);
      setDisplay(formatted);
      setIsResult(true);
    },
    [display]
  );

  const insertConstant = useCallback(
    (value: number) => {
      const formatted = formatNumber(value);
      if (isResult || display === "0") {
        setDisplay(formatted);
      } else {
        setDisplay((prev) => prev + formatted);
      }
      setIsResult(false);
    },
    [display, isResult]
  );

  // Memory
  const memoryAdd = useCallback(() => {
    const val = safeEvaluate(display);
    if (val !== null) {
      setMemory((prev) => prev + val);
      setHasMemory(true);
    }
  }, [display]);

  const memorySub = useCallback(() => {
    const val = safeEvaluate(display);
    if (val !== null) {
      setMemory((prev) => prev - val);
      setHasMemory(true);
    }
  }, [display]);

  const memoryRecall = useCallback(() => {
    if (hasMemory) {
      setDisplay(formatNumber(memory));
      setIsResult(true);
    }
  }, [memory, hasMemory]);

  const memoryClear = useCallback(() => {
    setMemory(0);
    setHasMemory(false);
  }, []);

  // ---- Keyboard handler ----

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const key = e.key;
      if (/^[0-9]$/.test(key)) {
        e.preventDefault();
        appendDigit(key);
      } else if (key === ".") {
        e.preventDefault();
        appendDecimal();
      } else if (key === "+" || key === "-" || key === "*" || key === "/") {
        e.preventDefault();
        appendOperator(key);
      } else if (key === "Enter" || key === "=") {
        e.preventDefault();
        calculate();
      } else if (key === "Escape") {
        e.preventDefault();
        clear();
      } else if (key === "Backspace") {
        e.preventDefault();
        backspace();
      }
    },
    [appendDigit, appendDecimal, appendOperator, calculate, clear, backspace]
  );

  // ---- Button definitions ----

  const memoryButtons: ButtonDef[] = [
    { label: "MC", action: memoryClear, variant: "memory" },
    { label: "MR", action: memoryRecall, variant: "memory" },
    { label: "M+", action: memoryAdd, variant: "memory" },
    { label: "M−", action: memorySub, variant: "memory" },
  ];

  const scientificButtons: ButtonDef[] = [
    {
      label: "sin",
      action: () => applySciFn(Math.sin, "sin"),
      variant: "scientific",
    },
    {
      label: "cos",
      action: () => applySciFn(Math.cos, "cos"),
      variant: "scientific",
    },
    {
      label: "tan",
      action: () => applySciFn(Math.tan, "tan"),
      variant: "scientific",
    },
    {
      label: "log",
      action: () => applySciFn(Math.log10, "log"),
      variant: "scientific",
    },
    {
      label: "ln",
      action: () => applySciFn(Math.log, "ln"),
      variant: "scientific",
    },
    {
      label: "√",
      action: () =>
        applySciFn((n) => (n >= 0 ? Math.sqrt(n) : null), "√"),
      variant: "scientific",
    },
    {
      label: "xʸ",
      action: () => appendOperator("^"),
      variant: "scientific",
    },
    {
      label: "π",
      action: () => insertConstant(Math.PI),
      variant: "scientific",
    },
    {
      label: "e",
      action: () => insertConstant(Math.E),
      variant: "scientific",
    },
    {
      label: "(",
      action: () =>
        setDisplay((prev) => (prev === "0" ? "(" : prev + "(")),
      variant: "scientific",
    },
    {
      label: ")",
      action: () => setDisplay((prev) => prev + ")"),
      variant: "scientific",
    },
  ];

  const mainButtons: ButtonDef[] = [
    { label: "C", action: clear, variant: "clear" },
    { label: "±", action: toggleSign, variant: "clear" },
    { label: "%", action: percent, variant: "clear" },
    { label: "÷", action: () => appendOperator("/"), variant: "operator" },
    { label: "7", action: () => appendDigit("7"), variant: "number" },
    { label: "8", action: () => appendDigit("8"), variant: "number" },
    { label: "9", action: () => appendDigit("9"), variant: "number" },
    { label: "×", action: () => appendOperator("*"), variant: "operator" },
    { label: "4", action: () => appendDigit("4"), variant: "number" },
    { label: "5", action: () => appendDigit("5"), variant: "number" },
    { label: "6", action: () => appendDigit("6"), variant: "number" },
    { label: "−", action: () => appendOperator("-"), variant: "operator" },
    { label: "1", action: () => appendDigit("1"), variant: "number" },
    { label: "2", action: () => appendDigit("2"), variant: "number" },
    { label: "3", action: () => appendDigit("3"), variant: "number" },
    { label: "+", action: () => appendOperator("+"), variant: "operator" },
    { label: "0", action: () => appendDigit("0"), variant: "number", span: 2 },
    { label: ".", action: appendDecimal, variant: "number" },
    { label: "=", action: calculate, variant: "equals" },
  ];

  // ---- Variant styles ----

  function buttonClasses(variant: ButtonDef["variant"]) {
    const base =
      "flex items-center justify-center rounded-xl text-sm font-medium transition-all duration-150 active:scale-95 select-none backdrop-blur-sm";
    switch (variant) {
      case "number":
        return cn(
          base,
          "bg-surface/60 hover:bg-surface/80 border border-border/30 text-foreground"
        );
      case "operator":
        return cn(
          base,
          "bg-accent-teal/20 hover:bg-accent-teal/30 text-accent-teal border border-accent-teal/20"
        );
      case "equals":
        return cn(base, "bg-accent-teal text-black font-bold hover:brightness-110");
      case "clear":
        return cn(
          base,
          "bg-accent-pink/20 hover:bg-accent-pink/30 text-accent-pink border border-accent-pink/20"
        );
      case "scientific":
        return cn(
          base,
          "bg-accent-blue/20 hover:bg-accent-blue/30 text-accent-blue border border-accent-blue/20 text-xs"
        );
      case "memory":
        return cn(
          base,
          "bg-surface/40 hover:bg-surface/60 text-muted border border-border/20 text-xs"
        );
    }
  }

  // ---- Render ----

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn(
        "w-full min-w-[280px] max-w-sm mx-auto outline-none",
        "flex flex-col gap-2 p-3"
      )}
      data-instance-id={instanceId}
    >
      {/* Display */}
      <div
        className={cn(
          "rounded-2xl p-4 mb-1",
          "bg-surface/50 border border-border/30 backdrop-blur-sm"
        )}
      >
        {/* Expression line */}
        <div className="h-5 text-right text-xs text-muted truncate">
          {expression || "\u00A0"}
        </div>
        {/* Main display */}
        <div
          className={cn(
            "text-right font-mono text-foreground truncate",
            display.length > 14
              ? "text-xl"
              : display.length > 10
                ? "text-2xl"
                : "text-3xl"
          )}
        >
          {display}
        </div>
        {/* Memory indicator */}
        {hasMemory && (
          <div className="text-right text-[10px] text-accent-teal mt-0.5">
            M: {formatNumber(memory)}
          </div>
        )}
      </div>

      {/* Mode toggle + Memory row */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setScientific((v) => !v)}
          className={cn(
            "px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150",
            scientific
              ? "bg-accent-blue/20 text-accent-blue border border-accent-blue/30"
              : "bg-surface/40 text-muted border border-border/20 hover:bg-surface/60"
          )}
        >
          {scientific ? "SCI" : "STD"}
        </button>
        <div className="flex-1" />
        {memoryButtons.map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={btn.action}
            className={cn(buttonClasses(btn.variant), "h-7 px-2")}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Scientific buttons */}
      {scientific && (
        <div className="grid grid-cols-4 gap-1.5">
          {scientificButtons.map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.action}
              className={cn(buttonClasses(btn.variant), "h-9")}
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}

      {/* Main button grid */}
      <div className="grid grid-cols-4 gap-1.5">
        {mainButtons.map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={btn.action}
            className={cn(
              buttonClasses(btn.variant),
              "h-12",
              btn.span === 2 && "col-span-2"
            )}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="mt-1">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className={cn(
              "w-full flex items-center justify-between px-3 py-1.5 rounded-lg",
              "text-xs text-muted hover:text-foreground transition-colors",
              "bg-surface/30 border border-border/20"
            )}
          >
            <span>History ({history.length})</span>
            <span
              className={cn(
                "transition-transform duration-200",
                historyOpen && "rotate-180"
              )}
            >
              &#9660;
            </span>
          </button>
          {historyOpen && (
            <div className="mt-1.5 flex flex-col gap-1">
              {history.map((entry, i) => (
                <button
                  key={`${instanceId}-hist-${i}`}
                  type="button"
                  onClick={() => {
                    setDisplay(entry.result);
                    setExpression(entry.expression + " =");
                    setIsResult(true);
                  }}
                  className={cn(
                    "flex items-center justify-between px-3 py-1.5 rounded-lg text-xs",
                    "bg-surface/20 border border-border/10 hover:bg-surface/40 transition-colors",
                    "text-left"
                  )}
                >
                  <span className="text-muted truncate mr-2">
                    {entry.expression}
                  </span>
                  <span className="text-foreground font-mono whitespace-nowrap">
                    = {entry.result}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
