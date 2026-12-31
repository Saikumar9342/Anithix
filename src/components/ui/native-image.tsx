import type {ComponentProps} from "react";
/** Compact local icons and generated data URLs already have bounded browser assets.
 * Keep the original sizing and error callback without routing them through the image optimizer.
 * Do not use this component for large remote content images.
 */
export function NativeImage({alt,...props}:ComponentProps<"img">&{alt:string}){
 // eslint-disable-next-line @next/next/no-img-element -- Local icon flavors and generated data URLs are already bounded.
 return <img alt={alt} {...props}/>;
}
