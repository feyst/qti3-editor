import { slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { PairsProperties } from './match';

export const AssociateProperties = ({ ctx }: { ctx: InteractionPropsContext }) => (
  <PairsProperties ctx={ctx} kind="associate" />
);

/** Associate in the fixed sections (as Match, without the Look of a table). */
export const associateSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(AssociateProperties, { ctx }, ['answer', 'more']);
