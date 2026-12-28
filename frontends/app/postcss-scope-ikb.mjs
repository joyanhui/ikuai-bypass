function scopeSelector(selector) {
  const sel = selector.trim();
  if (!sel) return sel;
  if (sel.startsWith('.ikb-root')) return sel;
  if (sel === '*') return '.ikb-root, .ikb-root *';
  if (sel.startsWith('::')) return `.ikb-root${sel}, .ikb-root ${sel}`;
  if (sel === ':root' || sel === 'html' || sel === 'body') return '.ikb-root';
  if (/^(html|body)(?=[.#[:\s>+~])/.test(sel)) {
    return sel.replace(/^(html|body)/, '.ikb-root');
  }
  if (sel.startsWith('.dark ') || sel.startsWith('.dark.') || sel.startsWith('.dark:')) {
    return `.ikb-root${sel}`;
  }
  if (sel === '.dark') return '.ikb-root.dark';
  return `.ikb-root ${sel}`;
}

export default function scopeIkb() {
  return {
    postcssPlugin: 'postcss-scope-ikb',
    Rule(rule) {
      let parent = rule.parent;
      while (parent) {
        if (parent.type === 'atrule' && /keyframes/i.test(parent.name)) return;
        parent = parent.parent;
      }
      rule.selectors = rule.selectors.map(scopeSelector);
    },
  };
}

scopeIkb.postcss = true;
