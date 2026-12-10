import { Matrix4 } from 'three';

// Maps reader CSS pixels to canvas CSS pixels, including perspective division.
export function tabletReaderTransform(mvp:Matrix4, width:number, height:number, viewportWidth:number, viewportHeight:number) {
  const normalize=new Matrix4().makeScale(9.65/width,-6.65/height,1)
    .multiply(new Matrix4().makeTranslation(-width/2,-height/2,0));
  const viewport=new Matrix4().makeTranslation(viewportWidth/2,viewportHeight/2,0)
    .multiply(new Matrix4().makeScale(viewportWidth/2,-viewportHeight/2,1));
  return viewport.multiply(mvp).multiply(normalize);
}
