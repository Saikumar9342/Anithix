import {createOwnerReviewRoute} from '@/lib/server/lowcode/review-route.mjs';
export const dynamic='force-dynamic';
// No production trusted verifier/store has been provisioned; endpoint remains fail-closed.
export const POST=createOwnerReviewRoute({enabled:()=>process.env.ANITHIX_LOWCODE_CLOUD==='1'});
