const ROOT = '.tern';
// Doubled so that app rules such as `button:hover` or `input[type='email']` do not win.
const SCOPE = '.tern.tern';

/** Returns the scoped versions of a top-level selector. */
function scopeSelector(selector) {
  // Design tokens keep the plain class. The rest covers `:root[data-tern-theme='dark']`.
  if (selector.startsWith(':root')) return [ROOT + selector.slice(':root'.length)];
  if (selector === ':host') return [];
  if (selector === 'html' || selector === 'body') return [SCOPE];
  if (selector === '*') return [SCOPE, `${SCOPE} *`];
  // Classes and pseudo selectors can also match the root element itself.
  if (/^[.:]/.test(selector)) return [`${SCOPE} ${selector}`, `${SCOPE}${selector}`];
  return [`${SCOPE} ${selector}`];
}

const hasAncestor = (node, matches) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (matches(parent)) return true;
  }
  return false;
};

const isKeyframes = node => node.type === 'atrule' && /keyframes$/i.test(node.name);

/**
 * Keeps the package stylesheet and the app's CSS apart. Runs after Tailwind.
 *
 * - Every rule is limited to elements inside `.tern`.
 * - `@layer` is removed, because any app rule outside a layer wins over a layered one.
 * - Keyframes and Tailwind's internal `--tw-*` properties are global, so they get their own names.
 */
export default function isolate() {
  return {
    postcssPlugin: 'tern-isolate',
    Once(root) {
      root.walkAtRules('layer', layer => {
        if (layer.nodes) {
          layer.replaceWith(layer.nodes);
        } else {
          layer.remove();
        }
      });

      const keyframes = new Set();
      root.walkAtRules(/keyframes$/i, rule => {
        keyframes.add(rule.params);
        rule.params = `tern-${rule.params}`;
      });
      const keyframeNames = new RegExp(`(?<![\\w-])(${[...keyframes].join('|')})(?![\\w-])`, 'g');

      root.walkAtRules('property', rule => {
        rule.params = rule.params.replace(/^--tw-/, '--tern-tw-');
      });

      root.walkDecls(decl => {
        if (keyframes.size && /^(-webkit-)?animation(-name)?$|^--.*animate/.test(decl.prop)) {
          decl.value = decl.value.replace(keyframeNames, 'tern-$1');
        }
        decl.prop = decl.prop.replace(/^--tw-/, '--tern-tw-');
        decl.value = decl.value.replaceAll('--tw-', '--tern-tw-');
      });

      root.walkRules(rule => {
        // Nested rules are already limited by their parent.
        if (hasAncestor(rule, node => node.type === 'rule' || isKeyframes(node))) return;
        const selectors = rule.selectors.flatMap(scopeSelector);
        if (selectors.length) {
          rule.selectors = selectors;
        } else {
          rule.remove();
        }
      });
    },
  };
}
isolate.postcss = true;
