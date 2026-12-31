'use client';
import {StageGate} from './SupabaseStageGate';
import {VisualBuilder} from './VisualBuilder';
export function SupabaseStudioStage(){
 return <StageGate role="studio" origin={process.env.NEXT_PUBLIC_ANITHIX_STAGE_ORIGIN} url={process.env.NEXT_PUBLIC_ANITHIX_SUPABASE_STAGE_URL} publishable={process.env.NEXT_PUBLIC_ANITHIX_SUPABASE_STAGE_PUBLISHABLE_KEY}>{({token,sessionKey,onDenied})=><VisualBuilder key={sessionKey} product="orbis" stageToken={token} onStageDenied={onDenied}/>}</StageGate>
}
