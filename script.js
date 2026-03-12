/* ============================================================
   DOM REFERENCES
   ============================================================ */
const displayEl  = document.getElementById('display');
const historyEl  = document.getElementById('history');
const calcEl     = document.getElementById('calculator');
const clearBtn   = document.getElementById('btn-clear');

/* ============================================================
   STATE
   ============================================================ */
let currentInput  = '0';   // what's shown on screen
let previousInput = '';    // left-hand operand
let operator      = null;  // pending operator (+, -, *, /)
let shouldReset   = false; // next digit press clears display
let justEvaluated = false; // whether = was just pressed

/* ============================================================
   DISPLAY HELPERS
   ============================================================ */

/** Update the main display, format large numbers */
function updateDisplay(value, amber = false, error = false) {
  displayEl.classList.remove('amber', 'error', 'flash');

  // Trigger reflow to restart animation
  void displayEl.offsetWidth;

  displayEl.classList.add('flash');
  if (amber) displayEl.classList.add('amber');
  if (error) displayEl.classList.add('error');

  displayEl.textContent = value;
}

/** Format a number for display — max 9 significant digits */
function formatNumber(numStr) {
  const n = parseFloat(numStr);
  if (isNaN(n)) return numStr;
  if (Math.abs(n) >= 1e10 || (Math.abs(n) < 1e-6 && n !== 0)) {
    return parseFloat(n.toPrecision(6)).toExponential();
  }
  // Limit decimal places to avoid floating-point noise
  const str = parseFloat(n.toPrecision(10)).toString();
  return str;
}

/** Show the expression history line above display */
function setHistory(text) {
  historyEl.textContent = text || '\u00a0';
}

/** Flash the calculator shell red-ish on error */
function triggerError() {
  calcEl.classList.remove('shake');
  void calcEl.offsetWidth;
  calcEl.classList.add('shake');
  setTimeout(() => calcEl.classList.remove('shake'), 400);
}

/** Highlight the active operator button */
function highlightOp(op) {
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));
  if (op) {
    document.querySelectorAll('.btn-op').forEach(b => {
      if (b.dataset.val === op) b.classList.add('active-op');
    });
  }
  // Update AC/C label
  clearBtn.textContent = currentInput !== '0' ? 'C' : 'AC';
}

/* ============================================================
   CORE CALCULATOR LOGIC
   ============================================================ */

/** Append a digit */
function inputDigit(digit) {
  if (shouldReset) {
    currentInput = digit;
    shouldReset  = false;
  } else {
    // Max 12 digits
    if (currentInput.replace('-', '').replace('.', '').length >= 12) return;
    currentInput = currentInput === '0' ? digit : currentInput + digit;
  }
  justEvaluated = false;
  updateDisplay(currentInput);
  clearBtn.textContent = 'C';
}

/** Handle decimal point */
function inputDot() {
  if (shouldReset) {
    currentInput = '0.';
    shouldReset  = false;
  } else if (!currentInput.includes('.')) {
    currentInput += '.';
  }
  justEvaluated = false;
  updateDisplay(currentInput);
}

/** Toggle positive/negative */
function toggleSign() {
  if (currentInput === '0') return;
  currentInput = currentInput.startsWith('-')
    ? currentInput.slice(1)
    : '-' + currentInput;
  updateDisplay(currentInput);
}

/** Apply percentage */
function applyPercent() {
  const n = parseFloat(currentInput);
  if (isNaN(n)) return;
  currentInput = formatNumber(String(n / 100));
  updateDisplay(currentInput);
}

/** Handle operator press */
function inputOperator(op) {
  // If we already have a pending op and user typed a number, evaluate first
  if (operator && !shouldReset) {
    evaluate(false);
  }
  previousInput = currentInput;
  operator      = op;
  shouldReset   = true;
  justEvaluated = false;

  const symbols = { '/': '÷', '*': '×', '-': '−', '+': '+' };
  setHistory(`${previousInput} ${symbols[op]}`);
  highlightOp(op);

  // Show operator in display briefly as amber
  updateDisplay(currentInput, true);
}

/** Perform the calculation */
function evaluate(final = true) {
  if (!operator || previousInput === '') return;

  const prev = parseFloat(previousInput);
  const curr = parseFloat(currentInput);
  const symbols = { '/': '÷', '*': '×', '-': '−', '+': '+' };

  if (isNaN(prev) || isNaN(curr)) return;

  // Division by zero check
  if (operator === '/' && curr === 0) {
    setHistory(`${previousInput} ${symbols[operator]} ${currentInput} =`);
    updateDisplay('UNDEFINED', false, true);
    triggerError();
    reset(false);
    return;
  }

  let result;
  switch (operator) {
    case '+': result = prev + curr; break;
    case '-': result = prev - curr; break;
    case '*': result = prev * curr; break;
    case '/': result = prev / curr; break;
  }

  const formatted = formatNumber(String(result));

  if (final) {
    setHistory(`${previousInput} ${symbols[operator]} ${currentInput} =`);
    highlightOp(null);
    operator      = null;
    previousInput = '';
    shouldReset   = true;
    justEvaluated = true;
  }

  currentInput = formatted;
  updateDisplay(formatted);
}

/** Clear current entry (C) or full reset (AC) */
function clearEntry() {
  if (currentInput !== '0') {
    currentInput = '0';
    updateDisplay('0');
    clearBtn.textContent = 'AC';
  } else {
    reset(true);
  }
}

/** Full reset */
function reset(clearHistory = true) {
  currentInput  = '0';
  previousInput = '';
  operator      = null;
  shouldReset   = false;
  justEvaluated = false;
  if (clearHistory) setHistory('');
  updateDisplay('0');
  highlightOp(null);
  clearBtn.textContent = 'AC';
}

/* ============================================================
   BUTTON EVENT DELEGATION
   ============================================================ */
document.querySelector('.buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  // Ripple position
  const rect = btn.getBoundingClientRect();
  const rx = ((e.clientX - rect.left) / rect.width * 100).toFixed(1) + '%';
  const ry = ((e.clientY - rect.top)  / rect.height * 100).toFixed(1) + '%';
  btn.style.setProperty('--rx', rx);
  btn.style.setProperty('--ry', ry);

  const action = btn.dataset.action;

  switch (action) {
    case 'num':     inputDigit(btn.dataset.val);   break;
    case 'dot':     inputDot();                    break;
    case 'op':      inputOperator(btn.dataset.val); break;
    case 'equals':  evaluate(true);                break;
    case 'clear':   clearEntry();                  break;
    case 'sign':    toggleSign();                  break;
    case 'percent': applyPercent();                break;
  }
});

/* ============================================================
   KEYBOARD SUPPORT
   ============================================================ */
document.addEventListener('keydown', (e) => {
  if (e.key >= '0' && e.key <= '9') inputDigit(e.key);
  else if (e.key === '.')           inputDot();
  else if (e.key === '+')           inputOperator('+');
  else if (e.key === '-')           inputOperator('-');
  else if (e.key === '*')           inputOperator('*');
  else if (e.key === '/')           { e.preventDefault(); inputOperator('/'); }
  else if (e.key === 'Enter' || e.key === '=') evaluate(true);
  else if (e.key === 'Backspace')   {
    if (currentInput.length > 1) {
      currentInput = currentInput.slice(0, -1);
      if (currentInput === '-') currentInput = '0';
      updateDisplay(currentInput);
    } else {
      currentInput = '0';
      updateDisplay('0');
    }
  }
  else if (e.key === 'Escape')      reset(true);
  else if (e.key === '%')           applyPercent();

  // Visual feedback for keyboard
  const keyMap = {
    '/': '[data-val="/"]',  '*': '[data-val="*"]',
    '-': '[data-val="-"]',  '+': '[data-val="+"]',
    '=': '[data-action="equals"]', 'Enter': '[data-action="equals"]',
    'Escape': '[data-action="clear"]',
  };
  const selector = keyMap[e.key] || (e.key >= '0' && e.key <= '9' ? `[data-val="${e.key}"]` : null);
  if (selector) {
    const el = document.querySelector(`.btn${selector}`);
    if (el) {
      el.classList.add('key-press');
      setTimeout(() => el.classList.remove('key-press'), 120);
    }
  }
});

/* ============================================================
   INIT
   ============================================================ */
updateDisplay('0');
setHistory('');