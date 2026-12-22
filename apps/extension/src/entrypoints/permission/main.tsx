import { mountPage } from '../../app/mount';
import { PermissionWindow } from '../../features/saving-images';

// EXT-IMG-5: the window behind "Get the original" (opened by the background with the save's id).
const saveId = new URLSearchParams(location.search).get('save') ?? undefined;

mountPage(<PermissionWindow saveId={saveId} />);
