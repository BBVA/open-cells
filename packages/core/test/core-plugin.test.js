import { expect, it, vi } from 'vitest';
import { $bridge } from '@open-cells/core';
import { PageMixin } from '../../page-mixin/src/PageMixin.js';

vi.mock('@open-cells/core', () => ({
  $bridge: { goBack: vi.fn() },
  enqueueCommand: vi.fn(),
}));

it('lets a PageMixin page go back and receive the executed navigation', () => {
  const navigation = {
    from: { page: 'category', params: { name: 'food' } },
    to: { page: 'home', params: {} },
  };
  $bridge.goBack.mockReturnValueOnce(navigation);
  const Page = PageMixin(class {});
  const page = new Page();

  expect(page.goBack()).toBe(navigation);
  expect($bridge.goBack).toHaveBeenCalledWith();
});

it('propagates back-navigation errors to the PageMixin page', () => {
  $bridge.goBack.mockImplementationOnce(() => {
    throw new Error('No page to go back to');
  });
  const Page = PageMixin(class {});
  const page = new Page();

  expect(() => page.goBack()).toThrow('No page to go back to');
});
