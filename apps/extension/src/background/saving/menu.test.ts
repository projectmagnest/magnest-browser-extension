import { describe, expect, it } from 'vitest';
import { createSaveMenu, SAVE_MENU_ID, type MenuApi } from './menu';

describe('EXT-IMG-1: the right-click menu', () => {
  it('EXT-IMG-1: has "Save to Magnest" for images only, once after every installation or update', async () => {
    const calls: string[] = [];
    const created: unknown[] = [];
    const menus: MenuApi = {
      removeAll: () => {
        calls.push('removeAll');
        return Promise.resolve();
      },
      create: (properties) => {
        calls.push('create');
        created.push(properties);
        return 1;
      },
    };

    await createSaveMenu(menus, 'Save to Magnest');

    expect(calls).toEqual(['removeAll', 'create']);
    expect(created).toEqual([{ id: SAVE_MENU_ID, title: 'Save to Magnest', contexts: ['image'] }]);
  });
});
