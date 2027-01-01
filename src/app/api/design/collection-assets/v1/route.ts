import {collectionArtworkResponse} from '@/lib/design-contract/collection-artwork.mjs';
import catalog from '@/lib/design-contract/fixtures/approved-collection-artwork-v3.json';
export const dynamic='force-dynamic';
// Independent opt-in. This review does not enable the approved artwork endpoint.
export function GET(){return collectionArtworkResponse(catalog,{enabled:process.env.ANITHIX_COLLECTION_ARTWORK_CLOUD==='1'})}
