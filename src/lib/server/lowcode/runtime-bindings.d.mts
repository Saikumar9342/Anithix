export function bindPrivateReview(env?:Record<string,string|undefined>,fetcher?:typeof fetch):(request:Request)=>Promise<Response>;
export function bindServiceRead(env?:Record<string,string|undefined>,fetcher?:typeof fetch):(request:Request)=>Promise<Response>;
