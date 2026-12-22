export const SAVE_MENU_ID = 'magnest-save-image';

/** The part of `browser.contextMenus` the menu needs (a parameter, so tests pass a fake). */
export interface MenuApi {
  removeAll(): Promise<void>;
  create(properties: { id: string; title: string; contexts: ['image'] }): unknown;
}

/**
 * EXT-IMG-1: "Save to Magnest" in the right-click menu of images only. Menus outlive the service worker, so they are
 * created once per installation or update; the title comes from public/_locales (the browser shows it).
 */
export async function createSaveMenu(menus: MenuApi, title: string): Promise<void> {
  await menus.removeAll();
  menus.create({ id: SAVE_MENU_ID, title, contexts: ['image'] });
}
