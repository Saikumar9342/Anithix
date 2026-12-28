import {BrandHeader,BrandFooter} from '@/components/brand/BrandChrome';import {ProductAtlas} from '@/components/brand/ProductAtlas';
export const metadata={title:'Products'};
export default function ProductsPage(){return <div className="brand-page"><BrandHeader/><main className="brand-main products-index"><ProductAtlas/></main><BrandFooter/></div>}
