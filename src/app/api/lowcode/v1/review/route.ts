import {createSupabaseReview} from '@/lib/server/lowcode/supabase-review.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const POST=createSupabaseReview();
