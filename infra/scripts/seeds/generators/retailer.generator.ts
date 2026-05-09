/** Retailer deterministic keys for enterprise generator graphs (Composable Factory helpers). */

import { slugId } from '../deterministic';

export function retailerSlugSynth(index: number): string {
  return `synth-${index}`;
}

export function retailerIdSynthetic(index: number): string {
  return slugId('retailer', retailerSlugSynth(index));
}
