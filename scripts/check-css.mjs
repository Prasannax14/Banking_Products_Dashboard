import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const tokensPath = path.join(root, 'src', 'styles', 'tokens.css');
const stylesDir = path.join(root, 'src');

const tokensCss = fs.readFileSync(tokensPath, 'utf8');

// Extract defined CSS custom properties from :root and [data-theme='dark']
const definedVars = new Set();
const varDefRe = /(--[a-zA-Z0-9-_]+)\s*:/g;
let match;
while ((match = varDefRe.exec(tokensCss)) !== null) {
  if (match[1]) definedVars.add(match[1]);
}

function collectCssFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCssFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.css')) {
      results.push(full);
    }
  }
  return results;
}

const cssFiles = collectCssFiles(stylesDir);
const errors = [];

for (const file of cssFiles) {
  const rel = path.relative(root, file);
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    // Strip CSS comments on the line
    const clean = line.replace(/\/\*.*?\*\//g, '');

    // Check var(--...) references
    const varUseRe = /var\(\s*(--[a-zA-Z0-9-_]+)/g;
    let useMatch;
    while ((useMatch = varUseRe.exec(clean)) !== null) {
      const varName = useMatch[1];
      if (varName && !definedVars.has(varName)) {
        errors.push(`${rel}:${lineNum}: Undefined CSS variable ${varName}`);
      }
    }

    // Outside tokens.css, forbid hard-coded hex, rgb(), rgba(), hsl(), hsla() colours
    if (path.resolve(file) !== path.resolve(tokensPath)) {
      if (/#[0-9a-fA-F]{3,8}\b/.test(clean)) {
        errors.push(`${rel}:${lineNum}: Hard-coded hex colour found (${clean.trim()})`);
      }
      if (/\b(?:rgb|rgba|hsl|hsla)\s*\(/i.test(clean)) {
        errors.push(`${rel}:${lineNum}: Hard-coded rgb/hsl colour found (${clean.trim()})`);
      }
    }
  });
}

if (errors.length > 0) {
  console.error('CSS check failed:');
  for (const err of errors) {
    console.error('  ' + err);
  }
  process.exit(1);
}

console.log(`check:css passed (${cssFiles.length} CSS files checked, ${definedVars.size} tokens verified).`);
