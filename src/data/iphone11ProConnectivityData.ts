import { CIRCUIT_CATEGORIES } from '../lib/boardviewConnectivity';
import type { ConnectivitySeedPayload } from './a15ConnectivityData';
import board from './iphone11ProBoard.json';

/**
 * Board document for the iPhone 11 Pro (A2215), built from the real XZZPCB file.
 *
 * What is real here: 1,705 parts, 8,442 pins, 827 nets and their true coordinates
 * from `iPhone_11_Pro_AP_BB_Boardview_XZZPCB.pcb`, scaled to the viewer canvas.
 * What the file does not contain, and therefore what this board does not show:
 * copper trace geometry, real designators (the file numbers parts N1..N1705),
 * semantic net names, part rotation or mounting side. The viewer draws net
 * connectivity hints, not traces.
 */
export function buildIphone11ProConnectivityPayload(): ConnectivitySeedPayload {
  const payload = board as unknown as ConnectivitySeedPayload;
  return {
    circuits: CIRCUIT_CATEGORIES,
    sections: payload.sections,
    nets: payload.nets,
    components: payload.components,
    shieldCans: [],
  };
}
