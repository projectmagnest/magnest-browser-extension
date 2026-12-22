import { mountPage } from '../../app/mount';
import { realServices } from '../../app/real-services';
import { closeFrame, SaveFrame } from '../../features/saving-images';

// EXT-IMG-1 (in-page UI, apps/extension/docs/in-page-ui.md): shown in a frame on the web page (content script save-frame); web-accessible with a dynamic URL.
const saveId = new URLSearchParams(location.search).get('save') ?? undefined;

mountPage(<SaveFrame saveId={saveId} />, { services: { ...realServices, closePopup: closeFrame }, frame: true });
