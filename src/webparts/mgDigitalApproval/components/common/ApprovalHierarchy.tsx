import * as React from 'react';
import { IPerson } from '../utils/constants';

export interface IApprovalHierarchyProps {
  subtitle: string;
  steps: { name: string; status?: string; detail?: string; current?: boolean, user?: IPerson; }[];
  /** true = show the status of every step (request details). */
  showStatus?: boolean;
  flush?: boolean;
  /** Shown above the flow (the selectors on the Masters page). */
  children?: React.ReactNode;
}

const getFlowNodeStatusClass = (step: IApprovalHierarchyProps['steps'][number]): string => {
  const status = (step.status || '').trim().toLowerCase();
  switch (status) {
    case 'approved':
      return 'flow-node--approved';

    case 'rejected':
      return 'flow-node--rejected';

    case 'rework':
      return 'flow-node--rework';

    case 'draft':
      return 'flow-node--draft';

    case 'pending':
      return step.current
        ? 'flow-node--current'
        : 'flow-node--pending';

    default:
      return step.current
        ? 'flow-node--current'
        : 'flow-node--pending';
  }
};
/** Draws an approval route as a row of boxes. */
export const ApprovalHierarchy: React.FC<IApprovalHierarchyProps> = (props) => (
  <div className={'hierarchy-panel' + (props.flush ? ' hierarchy-panel--flush' : '')}>
    {props.children}
    <div className="horizontal-flow">
      {props.steps.map((s, i) => (
        <div
          className={'flow-node' + (props.showStatus ? ' flow-node--status' : '') + ' ' + getFlowNodeStatusClass(s)}
          key={s.name + i}
          title={s.current ? 'Waiting for this step' : undefined}
        >
          {s.name}
          {props.showStatus && s.detail ? <span className="small">{s.detail}</span> : null}
          {props.showStatus ? <span className="small">{s.status}</span> : null}
        </div>
      ))}
    </div>
  </div>
);
