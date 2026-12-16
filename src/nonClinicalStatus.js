import {label, statuses} from './data';
import {claimErrorCode} from './gridModel';

// Temporary reasons for transitions outside the four managed tables.
const sampleReasons = {
  'NC-Pending': [
    ['PN01', 'Reopen for review'],
    ['PN02', 'New information received'],
  ],
  'NC-Findings': [
    ['FN01', 'Duplicate billing identified'],
    ['FN02', 'Contract discrepancy identified'],
  ],
  'NC-Hold': [
    ['HD01', 'Awaiting provider response'],
    ['HD02', 'Awaiting internal review'],
  ],
  'NC-No Findings': [
    ['NF01', 'Payment verified'],
    ['NF02', 'Distinct services confirmed'],
  ],
  'QA Pending': [
    ['QP01', 'Request quality review'],
    ['QP02', 'Resubmit after correction'],
  ],
  'QA Approved': [
    ['QA01', 'Review validated'],
    ['QA02', 'Correction accepted'],
  ],
};

export const destinations = [...new Set(['NC-Closed', 'Interim Refund', 'Refund', 'Research', ...statuses])];

export function reasonsFor(stage, tables) {
  if (tables?.[stage]) {
    return tables[stage].filter(row=>row.active).map(({code,description})=>({code,description}));
  }
  return (sampleReasons[stage] ?? []).map(([code, description]) => ({code, description}));
}

// Stage queues span all source categories. Open queues use their own claim predicate.
export function queueClaims(claims, stage, node) {
  return claims.filter(c => c.stage === stage &&
    (stage !== 'NC-Pending' || !node?.matches || node.matches(c)));
}

export function withQueueCounts(nodes, claims) {
  return nodes.map(node => {
    const result = {...node};
    if (node.stage || node.matches) {
      result.count = queueClaims(claims, node.stage ?? 'NC-Pending', node).length;
    }
    if (node.items) result.items = withQueueCounts(node.items, claims);
    return result;
  });
}

export function applyDisposition(state, targets, stage, reason, notes, activePath, reviewer) {
  const at = new Date().toISOString();
  const text = notes.trim();
  const ids = new Set(targets.map(c => c.id));
  const claims = state.claims.map(c => {
    if (!ids.has(c.id) || c.stage === stage) return c;
    const event = {
      at, previousStage:c.stage, stage, reviewer, notes:text,
      reasonCode:reason.code, reasonDescription:reason.description,
      message:label(c.stage) + ' → ' + label(stage),
    };
    return {
      ...c, stage, errorCode:claimErrorCode(stage, reason.code),
      statusReason:{code:reason.code,description:reason.description},
      notes:text ? [...c.notes,{text,at:new Date(at).toLocaleString(),reviewer}] : c.notes,
      history:[event,...c.history],
    };
  });
  return {
    ...state, claims, selected:[], page:1,
    ...(state.module === 'Generated' ? {} : {stage, activePath}),
  };
}
