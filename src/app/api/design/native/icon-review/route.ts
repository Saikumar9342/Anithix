import {createNativeIconReviewRoute} from '@/lib/server/native-icon-review.mjs';
export const dynamic='force-dynamic';
// No trusted owner verifier or semantic-review service provisioned. Fail closed.
export const POST=createNativeIconReviewRoute();
