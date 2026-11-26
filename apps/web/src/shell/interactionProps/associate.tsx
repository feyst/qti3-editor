import type { InteractionPropsContext } from '.';
import { PairsProperties } from './match';

export const AssociateProperties = ({ ctx }: { ctx: InteractionPropsContext }) => (
  <PairsProperties ctx={ctx} kind="associate" />
);
