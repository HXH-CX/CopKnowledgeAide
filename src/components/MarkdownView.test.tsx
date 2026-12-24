// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MarkdownView } from './MarkdownView';

afterEach(() => {
  cleanup();
});

describe('MarkdownView', () => {
  it('渲染 KaTeX 行内公式与 Markdown 列表', () => {
    const { container } = render(
      <MarkdownView>{'公式 $a^2 + b^2 = c^2$\n\n- 第一项\n- 第二项'}</MarkdownView>,
    );
    expect(container.querySelector('.katex')).not.toBeNull();
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  it('清理原始 HTML 中的脚本标签', () => {
    const { container } = render(
      <MarkdownView>{'安全文本\n\n<script>window.__xss = 1</script>'}</MarkdownView>,
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('安全文本');
  });
});
