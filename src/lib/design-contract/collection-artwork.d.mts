export type CollectionArtworkId='atom'|'orbis'|'graviton'|'lumen'|'forge'|'univault'|'pulse';
export type CollectionSystemArtworkId='loginHero'|'emptyHero'|'workspaceHero'|'workspaceProjects'|'workspaceContent'|'workspaceResume'|'workspaceAppearance'|'workspaceInquiries'|'contentHero'|'contentAbout'|'contentExpertise'|'contentSkills'|'contentProjects'|'profileIdentity'|'profileDomain'|'profilePremium';
export type CollectionArtworkAsset=Readonly<{path:string;sha256:string;width:number;height:number;bytes:number}>;
export type CollectionArtworkCatalog=Readonly<{schemaVersion:1;revision:number;products:Readonly<Partial<Record<CollectionArtworkId,CollectionArtworkAsset>>>;system?:Readonly<Partial<Record<CollectionSystemArtworkId,CollectionArtworkAsset>>>}>;
export const COLLECTION_SYSTEM_ARTWORK_IDS:readonly CollectionSystemArtworkId[];
export const COLLECTION_ARTWORK_IDS:readonly CollectionArtworkId[];
export function validateCollectionArtwork(value:unknown):CollectionArtworkCatalog;
export function collectionArtworkResponse(value:unknown,options?:{enabled?:boolean}):Response;
