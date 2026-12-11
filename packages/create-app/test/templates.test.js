import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderText, render } from '../src/lib/templates.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

describe('renderText', () => {
  it('replaces a placeholder with the matching data value', () => {
    expect(renderText('Hello {{ name }}!', { name: 'world' })).toBe('Hello world!');
  });

  it('replaces multiple occurrences of the same key', () => {
    expect(renderText('{{ a }}-{{ a }}', { a: 'x' })).toBe('x-x');
  });

  it('handles whitespace inside placeholders', () => {
    expect(renderText('{{  name  }}', { name: 'test' })).toBe('test');
  });

  it('leaves placeholders intact when the key is not in data', () => {
    expect(renderText('{{ unknown }}', {})).toBe('{{ unknown }}');
  });

  it('replaces multiple different keys', () => {
    expect(renderText('{{ a }} and {{ b }}', { a: 'foo', b: 'bar' })).toBe('foo and bar');
  });
});

describe('render — blank scaffold', () => {
  let tmpDir;
  const templateDir = join(__dirname, '..', 'src', 'templates', 'blank');

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'create-app-test-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects a template replaced by a symbolic link before opening', () => {
    const sourceDir = join(tmpDir, 'templates');
    const sourcePath = join(sourceDir, 'message.txt.tpl');
    const outputDir = join(tmpDir, 'output');
    const targetPath = join(tmpDir, 'private.txt');
    fs.mkdirSync(sourceDir);
    fs.writeFileSync(sourcePath, 'Hello');
    fs.writeFileSync(targetPath, 'Private content');
    const openSync = fs.openSync;
    vi.spyOn(fs, 'openSync').mockImplementationOnce((filePath, flags) => {
      fs.unlinkSync(sourcePath);
      fs.symlinkSync(targetPath, sourcePath);
      return openSync(filePath, flags);
    });

    expect(() => render(sourceDir, {}, outputDir)).toThrow();
    expect(existsSync(join(outputDir, 'message.txt'))).toBe(false);
  });

  it('rejects a template replaced by another regular file before opening', () => {
    const sourceDir = join(tmpDir, 'templates');
    const sourcePath = join(sourceDir, 'message.txt.tpl');
    const outputDir = join(tmpDir, 'output');
    fs.mkdirSync(sourceDir);
    fs.writeFileSync(sourcePath, 'Hello');
    const openSync = fs.openSync;
    const open = vi.spyOn(fs, 'openSync').mockImplementationOnce((filePath, flags) => {
      fs.renameSync(sourcePath, join(sourceDir, 'original.tpl'));
      fs.writeFileSync(sourcePath, 'Replaced content');
      return openSync(filePath, flags);
    });
    const close = vi.spyOn(fs, 'closeSync');

    expect(() => render(sourceDir, {}, outputDir)).toThrow('Template changed before opening');
    expect(existsSync(join(outputDir, 'message.txt'))).toBe(false);
    expect(close).toHaveBeenCalledWith(open.mock.results[0].value);
  });

  it('reads the checked descriptor even if the template path is replaced', () => {
    const sourceDir = join(tmpDir, 'templates');
    const sourcePath = join(sourceDir, 'message.txt.tpl');
    const outputDir = join(tmpDir, 'output');
    fs.mkdirSync(sourceDir);
    fs.writeFileSync(sourcePath, 'Hello {{ name }}!');
    const fstatSync = fs.fstatSync;
    const check = vi.spyOn(fs, 'fstatSync').mockImplementationOnce((descriptor) => {
      const stats = fstatSync(descriptor);
      fs.renameSync(sourcePath, join(sourceDir, 'original.tpl'));
      fs.writeFileSync(sourcePath, 'Replaced content');
      return stats;
    });
    const close = vi.spyOn(fs, 'closeSync');

    render(sourceDir, { name: 'world' }, outputDir);

    expect(readFileSync(join(outputDir, 'message.txt'), 'utf-8')).toBe('Hello world!');
    expect(close).toHaveBeenCalledWith(check.mock.calls[0][0]);
  });

  it('closes the template descriptor when reading fails', () => {
    const sourceDir = join(tmpDir, 'templates');
    fs.mkdirSync(sourceDir);
    fs.writeFileSync(join(sourceDir, 'message.txt.tpl'), 'Hello');
    const failure = new Error('Unable to read template');
    const read = vi.spyOn(fs, 'readFileSync').mockImplementationOnce(() => {
      throw failure;
    });
    const close = vi.spyOn(fs, 'closeSync');

    expect(() => render(sourceDir, {}, join(tmpDir, 'output'))).toThrow(failure);
    expect(typeof read.mock.calls[0][0]).toBe('number');
    expect(close).toHaveBeenCalledWith(read.mock.calls[0][0]);
  });

  it('creates the output directory when it does not exist', () => {
    const outputDir = join(tmpDir, 'new-dir');
    render(templateDir, { name: 'my-app', _gitignore: '.gitignore' }, outputDir);
    expect(existsSync(outputDir)).toBe(true);
  });

  it('renders package.json with the app name substituted', () => {
    const outputDir = join(tmpDir, 'my-app');
    render(templateDir, { name: 'my-app', _gitignore: '.gitignore' }, outputDir);

    const pkg = JSON.parse(readFileSync(join(outputDir, 'package.json'), 'utf-8'));
    expect(pkg.name).toBe('my-app');
  });

  it('renders index.html with the app name in the title', () => {
    const outputDir = join(tmpDir, 'my-app');
    render(templateDir, { name: 'my-app', _gitignore: '.gitignore' }, outputDir);

    const html = readFileSync(join(outputDir, 'index.html'), 'utf-8');
    expect(html).toContain('<title>my-app</title>');
  });

  it('writes .gitignore (not {{_gitignore}})', () => {
    const outputDir = join(tmpDir, 'my-app');
    render(templateDir, { name: 'my-app', _gitignore: '.gitignore' }, outputDir);

    expect(existsSync(join(outputDir, '.gitignore'))).toBe(true);
    expect(existsSync(join(outputDir, '{{_gitignore}}'))).toBe(false);
  });

  it('copies static files unchanged', () => {
    const outputDir = join(tmpDir, 'my-app');
    render(templateDir, { name: 'my-app', _gitignore: '.gitignore' }, outputDir);

    expect(existsSync(join(outputDir, 'tsconfig.json'))).toBe(true);
    expect(existsSync(join(outputDir, 'images', 'favicon.svg'))).toBe(true);
  });
});

describe('render — example scaffold', () => {
  let tmpDir;
  const templateDir = join(__dirname, '..', 'src', 'templates', 'example');

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'create-app-test-'));
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('renders package.json with the app name and required dependencies', () => {
    const outputDir = join(tmpDir, 'my-example');
    render(templateDir, { name: 'my-example', _gitignore: '.gitignore' }, outputDir);

    const pkg = JSON.parse(readFileSync(join(outputDir, 'package.json'), 'utf-8'));
    expect(pkg.name).toBe('my-example');
    expect(pkg.dependencies).toHaveProperty('@open-cells/page-controller');
    expect(pkg.dependencies).toHaveProperty('@material/web');
    expect(pkg.dependencies).toHaveProperty('@open-cells/page-transitions');
  });

  it('includes all page components', () => {
    const outputDir = join(tmpDir, 'my-example');
    render(templateDir, { name: 'my-example', _gitignore: '.gitignore' }, outputDir);

    expect(existsSync(join(outputDir, 'src', 'pages', 'home', 'home-page.ts'))).toBe(true);
    expect(existsSync(join(outputDir, 'src', 'pages', 'category', 'category-page.ts'))).toBe(true);
    expect(existsSync(join(outputDir, 'src', 'pages', 'recipe', 'recipe-page.ts'))).toBe(true);
    expect(
      existsSync(join(outputDir, 'src', 'pages', 'favorite-recipes', 'favorite-recipes-page.ts')),
    ).toBe(true);
    expect(existsSync(join(outputDir, 'src', 'pages', 'not-found', 'not-found-page.ts'))).toBe(
      true,
    );
  });

  it('includes the meals service and config', () => {
    const outputDir = join(tmpDir, 'my-example');
    render(templateDir, { name: 'my-example', _gitignore: '.gitignore' }, outputDir);

    expect(existsSync(join(outputDir, 'src', 'components', 'meals.ts'))).toBe(true);
    expect(existsSync(join(outputDir, 'src', 'components', 'page-layout.ts'))).toBe(true);
    expect(existsSync(join(outputDir, 'src', 'config', 'app.config.js'))).toBe(true);
  });
});
