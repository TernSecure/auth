import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import postcss, { type AcceptedPlugin, type Root, type Rule } from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

const CSS_FILE = fileURLToPath(new URL('../index.css', import.meta.url));
const CONFIG_FILE = new URL('../../postcss.config.js', import.meta.url).href;

const isTopLevelRule = (rule: Rule) => {
  for (let parent = rule.parent as postcss.Node | undefined; parent; parent = parent.parent) {
    if (parent.type === 'rule') return false;
    if (parent.type === 'atrule' && /keyframes$/.test((parent as postcss.AtRule).name)) return false;
  }
  return true;
};

describe('package stylesheet', () => {
  let root: Root;
  let css: string;

  beforeAll(async () => {
    const config = (await import(/* @vite-ignore */ CONFIG_FILE)) as {
      default: { plugins: AcceptedPlugin[] };
    };
    const result = await postcss(config.default.plugins).process(readFileSync(CSS_FILE, 'utf8'), {
      from: CSS_FILE,
    });
    root = result.root as Root;
    css = result.css;
  }, 30_000);

  it('has no cascade layers, which any app rule would win over', () => {
    expect(css).not.toContain('@layer');
  });

  it('only matches elements inside .tern', () => {
    const unscoped: string[] = [];
    root.walkRules(rule => {
      if (isTopLevelRule(rule)) {
        unscoped.push(...rule.selectors.filter(selector => !/^\.tern(?![\w\\-])/.test(selector)));
      }
    });
    expect(unscoped).toEqual([]);
  });

  it('gives global names a tern prefix', () => {
    const names: string[] = [];
    root.walkAtRules(/^(keyframes|property)$/, rule => {
      names.push(rule.params);
    });
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter(name => !/^(--)?tern-/.test(name))).toEqual([]);
    expect(css).not.toMatch(/(?<!-)--tw-/);
  });

  it('undoes app styles before it adds its own', () => {
    expect(css.indexOf('all: revert')).toBeGreaterThan(-1);
    expect(css.indexOf('all: revert')).toBeLessThan(css.indexOf('box-sizing: border-box'));
  });

  it('sets the dark tokens for each way of choosing the dark theme', () => {
    const selectors: string[] = [];
    root.walkDecls('--tern-background', decl => {
      const path: string[] = [];
      for (let node = decl.parent as postcss.Node | undefined; node; node = node.parent) {
        if (node.type === 'rule') path.unshift((node as Rule).selector);
        if (node.type === 'atrule') path.unshift(`@${(node as postcss.AtRule).name}`);
      }
      selectors.push(path.join(' '));
    });

    expect(selectors[0]).toBe('.tern');
    expect(selectors.some(path => path.includes("[data-tern-theme='dark']"))).toBe(true);
    expect(selectors.some(path => path.includes('.dark *:not([data-tern-theme])'))).toBe(true);
    // `auto` is only dark when the system is.
    const auto = selectors.filter(path => path.includes("[data-tern-theme='auto']"));
    expect(auto.length).toBeGreaterThan(0);
    expect(auto.every(path => path.includes('@media'))).toBe(true);
  });
});
