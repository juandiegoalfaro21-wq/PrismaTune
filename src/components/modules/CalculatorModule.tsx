import React, { useEffect, useState } from 'react';
import { Delete, History, Trash2 } from 'lucide-react';
import { storage } from '../../services/storage';
import { CalcHistoryItem } from '../../types/prismatune';

interface CalculatorModuleProps {
  liquidGlass: boolean;
}

/**
 * Evaluador matemático seguro sin eval(): tokenizador + shunting-yard + RPN.
 */
function evaluateMathExpression(raw: string, useDegrees: boolean): number {
  const expr = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, `(${Math.PI})`)
    .replace(/\be\b/g, `(${Math.E})`)
    .replace(/\s+/g, '');

  if (!expr) return 0;

  type Token =
    | { type: 'num'; val: number }
    | { type: 'op'; val: string }
    | { type: 'fn'; val: string }
    | { type: 'paren'; val: '(' | ')' };

  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const parsed = Number(numStr);
      if (Number.isNaN(parsed)) throw new Error('Número inválido');
      tokens.push({ type: 'num', val: parsed });
      continue;
    }
    if (/[a-z]/i.test(ch)) {
      let fnName = '';
      while (i < expr.length && /[a-z]/i.test(expr[i])) {
        fnName += expr[i++];
      }
      tokens.push({ type: 'fn', val: fnName.toLowerCase() });
      continue;
    }
    if (ch === '(' || ch === ')') {
      const prev = tokens[tokens.length - 1];
      if (ch === '(' && prev && (prev.type === 'num' || (prev.type === 'paren' && prev.val === ')'))) {
        tokens.push({ type: 'op', val: '*' });
      }
      tokens.push({ type: 'paren', val: ch });
      i++;
      continue;
    }
    if (['+', '-', '*', '/', '^', '%'].includes(ch)) {
      const prev = tokens[tokens.length - 1];
      if (ch === '%' && prev && (prev.type === 'num' || (prev.type === 'paren' && prev.val === ')'))) {
        const nextChar = expr[i + 1];
        if (!nextChar || ['+', '-', '*', '/', ')', '%'].includes(nextChar)) {
          tokens.push({ type: 'op', val: '/' });
          tokens.push({ type: 'num', val: 100 });
          i++;
          continue;
        }
      }
      const isUnaryMinus =
        ch === '-' && (!prev || prev.type === 'op' || (prev.type === 'paren' && prev.val === '('));
      if (isUnaryMinus) {
        tokens.push({ type: 'num', val: 0 });
      }
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    throw new Error('Token inválido');
  }

  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };
  const output: Token[] = [];
  const stack: Token[] = [];

  for (const t of tokens) {
    if (t.type === 'num') {
      output.push(t);
    } else if (t.type === 'fn') {
      stack.push(t);
    } else if (t.type === 'op') {
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (
          top.type === 'op' &&
          ((t.val !== '^' && prec[top.val] >= prec[t.val]) ||
            (t.val === '^' && prec[top.val] > prec[t.val]))
        ) {
          output.push(stack.pop()!);
        } else if (top.type === 'fn') {
          output.push(stack.pop()!);
        } else {
          break;
        }
      }
      stack.push(t);
    } else if (t.type === 'paren' && t.val === '(') {
      stack.push(t);
    } else if (t.type === 'paren' && t.val === ')') {
      while (stack.length > 0 && !(stack[stack.length - 1].type === 'paren' && stack[stack.length - 1].val === '(')) {
        output.push(stack.pop()!);
      }
      if (stack.length === 0) throw new Error('Paréntesis desbalanceado');
      stack.pop();
      if (stack.length > 0 && stack[stack.length - 1].type === 'fn') {
        output.push(stack.pop()!);
      }
    }
  }

  while (stack.length > 0) {
    const top = stack.pop()!;
    if (top.type === 'paren') throw new Error('Paréntesis desbalanceado');
    output.push(top);
  }

  const rpn: number[] = [];
  const toRad = (v: number) => (useDegrees ? (v * Math.PI) / 180 : v);

  for (const t of output) {
    if (t.type === 'num') {
      rpn.push(t.val);
    } else if (t.type === 'op') {
      const b = rpn.pop();
      const a = rpn.pop();
      if (a === undefined || b === undefined) throw new Error('Expresión incompleta');
      if (t.val === '+') rpn.push(a + b);
      else if (t.val === '-') rpn.push(a - b);
      else if (t.val === '*') rpn.push(a * b);
      else if (t.val === '/') {
        if (b === 0) throw new Error('División entre cero');
        rpn.push(a / b);
      } else if (t.val === '%') rpn.push((a * b) / 100);
      else if (t.val === '^') rpn.push(Math.pow(a, b));
    } else if (t.type === 'fn') {
      const a = rpn.pop();
      if (a === undefined) throw new Error('Argumento faltante');
      if (t.val === 'sin') rpn.push(Math.sin(toRad(a)));
      else if (t.val === 'cos') rpn.push(Math.cos(toRad(a)));
      else if (t.val === 'tan') rpn.push(Math.tan(toRad(a)));
      else if (t.val === 'sqrt') {
        if (a < 0) throw new Error('Raíz negativa');
        rpn.push(Math.sqrt(a));
      } else if (t.val === 'log') rpn.push(Math.log10(a));
      else if (t.val === 'ln') rpn.push(Math.log(a));
      else throw new Error('Función desconocida');
    }
  }

  if (rpn.length !== 1 || !Number.isFinite(rpn[0])) throw new Error('Error');
  return Math.round(rpn[0] * 1e10) / 1e10;
}

export const CalculatorModule: React.FC<CalculatorModuleProps> = ({ liquidGlass }) => {
  const [expression, setExpression] = useState('0');
  const [resultPreview, setResultPreview] = useState('');
  const [scientific, setScientific] = useState(true);
  const [useDegrees, setUseDegrees] = useState(true);
  const [memory, setMemory] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>(() => storage.getCalcHistory());

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const btnBase = liquidGlass ? 'glass-button-3d' : 'flat-button';

  const append = (token: string) => {
    setResultPreview('');
    setExpression((prev) => {
      if (prev === '0' && /^[0-9]$/.test(token)) return token;
      if (prev === 'Error') return token;
      return prev + token;
    });
  };

  const clearAll = () => {
    setExpression('0');
    setResultPreview('');
  };

  const backspace = () => {
    setResultPreview('');
    setExpression((prev) => (prev.length <= 1 || prev === 'Error' ? '0' : prev.slice(0, -1)));
  };

  const calculate = () => {
    try {
      const value = evaluateMathExpression(expression, useDegrees);
      const formatted = String(value);
      setResultPreview(expression);
      setExpression(formatted);
      const nextHist: CalcHistoryItem[] = [
        {
          id: `calc-${Date.now()}`,
          expression,
          result: formatted,
          timestamp: Date.now(),
        },
        ...history,
      ].slice(0, 25);
      setHistory(nextHist);
      storage.saveCalcHistory(nextHist);
    } catch {
      setResultPreview(expression);
      setExpression('Error');
    }
  };

  const toggleSign = () => {
    if (expression === '0' || expression === 'Error') return;
    if (expression.startsWith('-')) setExpression(expression.slice(1));
    else setExpression(`-${expression}`);
  };

  const handleMemory = (op: 'MC' | 'MR' | 'M+' | 'M-') => {
    if (op === 'MC') setMemory(0);
    else if (op === 'MR') append(String(memory));
    else {
      try {
        const current = evaluateMathExpression(expression, useDegrees);
        setMemory((m) => (op === 'M+' ? m + current : m - current));
      } catch {
        // ignore invalid expression
      }
    }
  };

  // Physical keyboard support
  const keyHandlerRef = React.useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (/^[0-9.()+\-*/%]$/.test(e.key)) {
      e.preventDefault();
      append(e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key);
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      calculate();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
    } else if (e.key === 'Escape') {
      clearAll();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const standardKeys = [
    { label: 'C', action: clearAll, tone: 'text-rose-300' },
    { label: '(', action: () => append('('), tone: 'text-slate-300' },
    { label: ')', action: () => append(')'), tone: 'text-slate-300' },
    { label: '÷', action: () => append('÷'), tone: 'text-rose-300 text-lg' },
    { label: '7', action: () => append('7'), tone: 'text-white' },
    { label: '8', action: () => append('8'), tone: 'text-white' },
    { label: '9', action: () => append('9'), tone: 'text-white' },
    { label: '×', action: () => append('×'), tone: 'text-rose-300 text-lg' },
    { label: '4', action: () => append('4'), tone: 'text-white' },
    { label: '5', action: () => append('5'), tone: 'text-white' },
    { label: '6', action: () => append('6'), tone: 'text-white' },
    { label: '−', action: () => append('−'), tone: 'text-rose-300 text-lg' },
    { label: '1', action: () => append('1'), tone: 'text-white' },
    { label: '2', action: () => append('2'), tone: 'text-white' },
    { label: '3', action: () => append('3'), tone: 'text-white' },
    { label: '+', action: () => append('+'), tone: 'text-rose-300 text-lg' },
    { label: '+/-', action: toggleSign, tone: 'text-slate-300' },
    { label: '0', action: () => append('0'), tone: 'text-white' },
    { label: '.', action: () => append('.'), tone: 'text-white' },
    { label: '=', action: calculate, tone: 'bg-rose-600 text-white border-rose-400/50' },
  ];

  const sciKeys = [
    { label: 'sin', action: () => append('sin(') },
    { label: 'cos', action: () => append('cos(') },
    { label: 'tan', action: () => append('tan(') },
    { label: '√', action: () => append('sqrt(') },
    { label: 'x²', action: () => append('^2') },
    { label: 'log', action: () => append('log(') },
    { label: 'ln', action: () => append('ln(') },
    { label: 'π', action: () => append('π') },
    { label: '%', action: () => append('%') },
    { label: '^', action: () => append('^') },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Calculadora</h2>
          <p className="text-xs text-slate-400">
            {scientific ? 'Modo Científico' : 'Modo Estándar'} · Memoria:{' '}
            <span className="font-mono-tabular">{memory}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScientific((s) => !s)}
            className={`min-h-[36px] rounded-xl px-2.5 text-xs font-semibold text-slate-200 ${surface}`}
          >
            {scientific ? 'Básica' : 'Científica'}
          </button>
          <button
            type="button"
            onClick={() => setUseDegrees((d) => !d)}
            className={`min-h-[36px] rounded-xl px-2.5 font-mono-tabular text-xs font-semibold text-rose-300 ${surface}`}
          >
            {useDegrees ? 'DEG' : 'RAD'}
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            aria-label="Historial de cálculos"
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              showHistory ? 'bg-rose-600 text-white' : `${surface} text-slate-200`
            }`}
          >
            <History className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Display */}
      <div
        className={`flex flex-col items-end justify-end rounded-3xl p-4 min-h-[104px] ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        }`}
      >
        <div className="min-h-[20px] w-full truncate text-right font-mono-tabular text-xs text-slate-400">
          {resultPreview}
        </div>
        <div className="mt-1 flex w-full items-center justify-between gap-2">
          <button
            type="button"
            onClick={backspace}
            aria-label="Borrar último dígito"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <Delete className="h-5 w-5" />
          </button>
          <div className="truncate text-right font-mono-tabular text-3xl font-semibold tracking-tight text-white">
            {expression}
          </div>
        </div>
      </div>

      {/* History Drawer or Keypad */}
      {showHistory ? (
        <div className={`flex flex-1 flex-col gap-2 rounded-3xl p-3.5 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Historial reciente</span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  storage.saveCalcHistory([]);
                }}
                className="flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Aún no hay operaciones guardadas.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setExpression(item.result);
                    setShowHistory(false);
                  }}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="truncate font-mono-tabular text-xs text-slate-400">
                    {item.expression}
                  </span>
                  <span className="ml-2 font-mono-tabular text-sm font-semibold text-white">
                    = {item.result}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {/* Memory Row */}
          <div className="grid grid-cols-4 gap-2">
            {(['MC', 'MR', 'M+', 'M-'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMemory(m)}
                className={`min-h-[36px] rounded-xl font-mono-tabular text-xs font-semibold text-slate-300 ${surface}`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Scientific Functions */}
          {scientific && (
            <div className="grid grid-cols-5 gap-1.5">
              {sciKeys.map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={k.action}
                  className={`min-h-[40px] rounded-xl font-mono-tabular text-xs font-medium text-sky-200 ${surface} hover:bg-white/15`}
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}

          {/* Main Standard Keypad */}
          <div className="grid grid-cols-4 gap-2">
            {standardKeys.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={k.action}
                className={`flex min-h-[52px] items-center justify-center rounded-2xl font-display text-base font-semibold ${
                  k.label === '='
                    ? 'bg-rose-600 text-white hover:bg-rose-500 active:scale-95'
                    : `${btnBase} ${k.tone}`
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
