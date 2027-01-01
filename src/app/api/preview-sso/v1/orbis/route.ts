import {bindStudioPreviewBroker} from '@/lib/server/preview-sso/bindings.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
// Disabled until separate keys and Orbis durable authority are provisioned.
export const POST=bindStudioPreviewBroker();
