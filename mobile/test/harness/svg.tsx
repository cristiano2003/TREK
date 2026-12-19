/** react-native-svg as plain SVG elements, props kept, so a test can read what is drawn. */
import * as React from 'react';

const element =
  (tag: string) =>
  ({ children, ...props }: Record<string, any>) =>
    React.createElement(tag, props, children);

export default element('svg');
export const Svg = element('svg');
export const Path = element('path');
export const G = element('g');
export const Rect = element('rect');
export const Circle = element('circle');
export const Ellipse = element('ellipse');
export const Defs = element('defs');
export const LinearGradient = element('linearGradient');
export const Stop = element('stop');
